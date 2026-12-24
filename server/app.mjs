// HTTP API for the online game. The server is the source of truth: it loads a player's save, runs the
// same engine the browser uses, and stores the result. The browser only shows state and sends actions.
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto'
import { sendMail } from './mail.mjs'
import { ensureWorld, syncIntoState, loadFast, saveFast, applyWorld, warNeedsSettling, syncWarScore, attackShared, fortifyShared, defendShared, hqTargets, raidPlayerHq, familyList, declareRealWar } from './world.mjs'
import { PVP_SCHEMA, fightTargets, fightPlayer, placeBounty, makeBoard } from './pvp.mjs'
import { requestJoin, answerRequest, removeMember, leaveFamily, contribute, startFamilyBoss, hitFamilyBoss, claimFamilyBoss } from './families.mjs'
import { defendOn, shootoutOn } from '../src/game/invasion.js'
import * as Clan from '../src/game/clan.js'
import * as E from '../src/game/engine.js'
import { ACTIONS, DEV_ACTIONS, cleanArgs } from '../src/game/actions.js'
import { FACTIONS } from '../src/data/factions.js'
import { giftQuote, applyGiftOut, applyGiftIn } from '../src/game/gifts.js'

const NAME_RE = /^[A-Za-z0-9_]{3,20}$/
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/
const sha = (t) => createHash('sha256').update(t).digest('hex')
const SITE_RE = /^https:\/\/[a-z0-9-]+\.(github\.io|onrender\.com)(\/[A-Za-z0-9_./-]*)?$|^http:\/\/localhost:\d+(\/[A-Za-z0-9_./-]*)?$/
const hash = (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`
const verify = (pw, stored) => {
  const [salt, h] = stored.split(':')
  const a = Buffer.from(h, 'hex'), b = scryptSync(pw, salt, 32)
  return a.length === b.length && timingSafeEqual(a, b)
}
const strip = (s) => { const { toast: _t, ...rest } = s; return rest }

export function makeApp(db, { dev = process.env.DEV_TOOLS === '1', origins = (process.env.CORS_ORIGINS || '*').split(',') } = {}) {
  // Log-in tokens seen recently are remembered for a few minutes, so most taps skip one database trip.
  const tokenCache = new Map() // token -> { id, until }
  const forgetAccount = (id) => { for (const [k, v] of tokenCache) if (v.id === id) tokenCache.delete(k) }
  async function auth(req) {
    const m = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')
    if (!m) return null
    const hit = tokenCache.get(m[1])
    if (hit && hit.until > Date.now()) return hit.id
    const r = await db.query('SELECT account_id FROM sessions WHERE token = $1', [m[1]])
    const id = r.rows[0]?.account_id ?? null
    if (id) {
      if (tokenCache.size > 5000) tokenCache.clear()
      tokenCache.set(m[1], { id, until: Date.now() + 5 * 60 * 1000 })
    }
    return id
  }
  async function session(accountId) {
    const token = randomBytes(32).toString('hex')
    await db.query('INSERT INTO sessions (token, account_id) VALUES ($1, $2)', [token, accountId])
    return token
  }
  /** Load, tick and lock a player's save inside a transaction; fn returns the new state to store. */
  async function withPlayer(accountId, fn, tries = 3) {
    try { return await lockedPlayer(accountId, fn) } catch (e) {
      // Two players acting on each other at the same instant: the database cancels one, so run it again
      if (e.code === '40P01' && tries > 1) return withPlayer(accountId, fn, tries - 1)
      throw e
    }
  }
  function lockedPlayer(accountId, fn) {
    return db.tx(async (t) => {
      const r = await t.query('SELECT state FROM players WHERE account_id = $1 FOR UPDATE', [accountId])
      if (!r.rows[0]) return { status: 404, body: { error: 'No boss yet.' } }
      let s = r.rows[0].state
      s = E.migrate(s)
      s = E.tick(s)
      await syncIntoState(t, accountId, s)
      const out = await fn(s, t)
      if (out.status) return out
      const next = out.state
      await syncWarScore(t, accountId, next)
      await t.query('UPDATE players SET state = $2, level = $3, rev = rev + 1, updated_at = now() WHERE account_id = $1', [accountId, strip(next), next.level])
      return { status: 200, body: { state: next } }
    })
  }

  /**
   * Everyday path (jobs, shop, fights, refreshing the screen): two database round trips instead of ~10.
   * Loads everything in one query, runs the action, then saves only if the save wasn't changed meanwhile
   * (a gift or raid landing at the same moment); if it was, it simply tries again.
   */
  async function quickPlayer(accountId, fn) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const row = await loadFast(db, accountId)
      if (!row) return { status: 404, body: { error: 'No boss yet.' } }
      if (warNeedsSettling(row.war, row.fam, accountId)) break // rare: a war just ended and must be paid out inside a transaction
      let s = E.tick(E.migrate(row.state))
      applyWorld(s, accountId, row.zones, row.war, row.fam, row.invasion)
      const next = board.stamp(accountId, fn(s))
      if (await saveFast(db, accountId, next, row.rev)) return { status: 200, body: { state: next } }
    }
    return withPlayer(accountId, (s) => ({ state: fn(s) }))
  }

  /** After a shared-world action: bank any war points, then copy the updated world back into the save. */
  async function refreshed(t, user, s) {
    await syncWarScore(t, user, s)
    await syncIntoState(t, user, s)
    return { state: s }
  }

  const board = makeBoard(db)
  // Actions that only make sense while you lead your own Family
  const leaderOnly = new Set(Object.keys(ACTIONS).filter((k) => k !== 'foundClan' && Object.values(Clan).includes(ACTIONS[k])))
  /** A route that changes the player's save together with something shared. */
  const shared = (fn) => async ({ user, body }) => withPlayer(user, async (s, t) => {
    const r = await fn(t, user, s, body || {})
    return r.error ? { status: 400, body: { error: r.error } } : refreshed(t, user, s)
  })

  const routes = {
    'POST /api/signup': async ({ body }) => {
      const { username, password } = body || {}
      const email = String(body?.email || '').trim()
      if (!EMAIL_RE.test(email)) return { status: 400, body: { error: 'Enter a valid email address.' } }
      if (!NAME_RE.test(username || '')) return { status: 400, body: { error: 'Public name: 3–20 letters, numbers or _.' } }
      if (typeof password !== 'string' || password.length < 6 || password.length > 200) return { status: 400, body: { error: 'Password needs at least 6 characters.' } }
      if ((await db.query('SELECT 1 FROM accounts WHERE lower(email) = lower($1)', [email])).rows.length) return { status: 409, body: { error: 'An account with that email already exists. Log in instead.' } }
      if ((await db.query('SELECT 1 FROM accounts WHERE username_lower = $1', [username.toLowerCase()])).rows.length) return { status: 409, body: { error: 'That public name is taken.' } }
      const r = await db.query('INSERT INTO accounts (username, username_lower, pass_hash, email) VALUES ($1, $2, $3, $4) RETURNING id', [username, username.toLowerCase(), hash(password), email])
      return { status: 200, body: { token: await session(r.rows[0].id), username, needsEmail: false } }
    },
    'POST /api/login': async ({ body }) => {
      const { password } = body || {}
      const id = String(body?.email || body?.username || '').trim().toLowerCase()
      const r = await db.query('SELECT id, username, pass_hash, email FROM accounts WHERE lower(email) = $1 OR username_lower = $1 ORDER BY (lower(email) = $1) DESC NULLS LAST LIMIT 1', [id])
      const a = r.rows[0]
      if (!a || typeof password !== 'string' || !verify(password, a.pass_hash)) return { status: 401, body: { error: 'Wrong email or password.' } }
      return { status: 200, body: { token: await session(a.id), username: a.username, needsEmail: !a.email } }
    },
    'POST /api/email': async ({ user, body }) => {
      const email = String(body?.email || '').trim()
      if (!EMAIL_RE.test(email)) return { status: 400, body: { error: 'Enter a valid email address.' } }
      const taken = await db.query('SELECT id FROM accounts WHERE lower(email) = lower($1) AND id <> $2', [email, user])
      if (taken.rows.length) return { status: 409, body: { error: 'That email is already used by another account.' } }
      await db.query('UPDATE accounts SET email = $2 WHERE id = $1', [user, email])
      return { status: 200, body: { ok: true } }
    },
    'POST /api/forgot': async ({ body }) => {
      const email = String(body?.email || '').trim()
      const site = String(body?.site || '')
      const done = { status: 200, body: { ok: true } } // same answer either way, so nobody can probe which emails exist
      if (!EMAIL_RE.test(email) || !SITE_RE.test(site)) return done
      const a = (await db.query('SELECT id, username, email FROM accounts WHERE lower(email) = lower($1)', [email])).rows[0]
      if (!a) return done
      const recent = await db.query("SELECT count(*)::int AS n FROM password_resets WHERE account_id = $1 AND created_at > now() - interval '1 hour'", [a.id])
      if (recent.rows[0].n >= 3) return done
      const token = randomBytes(32).toString('hex')
      await db.query("INSERT INTO password_resets (token_hash, account_id, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [sha(token), a.id])
      const link = `${site.split('?')[0]}?reset=${token}`
      await sendMail({
        to: a.email,
        subject: 'Reset your Syndicate City password',
        text: `Hi ${a.username},\n\nSomeone asked to reset your Syndicate City password. If it was you, open this link within 1 hour:\n${link}\n\nIf it wasn't you, ignore this email; your password stays the same.`,
        html: `<p>Hi ${a.username},</p><p>Someone asked to reset your Syndicate City password. If it was you, open this link within 1 hour:</p><p><a href="${link}">Reset my password</a></p><p>If it wasn't you, ignore this email; your password stays the same.</p>`,
      })
      return dev ? { status: 200, body: { ok: true, devLink: link } } : done
    },
    'POST /api/reset': async ({ body }) => {
      const { token, password } = body || {}
      if (!/^[a-f0-9]{64}$/.test(token || '')) return { status: 400, body: { error: 'This reset link is not valid.' } }
      if (typeof password !== 'string' || password.length < 6 || password.length > 200) return { status: 400, body: { error: 'Password needs at least 6 characters.' } }
      const r = (await db.query('SELECT account_id FROM password_resets WHERE token_hash = $1 AND NOT used AND expires_at > now()', [sha(token)])).rows[0]
      if (!r) return { status: 400, body: { error: 'This reset link has expired or was already used. Ask for a new one.' } }
      await db.query('UPDATE password_resets SET used = true WHERE token_hash = $1', [sha(token)])
      await db.query('UPDATE accounts SET pass_hash = $2 WHERE id = $1', [r.account_id, hash(password)])
      await db.query('DELETE FROM sessions WHERE account_id = $1', [r.account_id])
      forgetAccount(r.account_id)
      const a = (await db.query('SELECT username FROM accounts WHERE id = $1', [r.account_id])).rows[0]
      return { status: 200, body: { token: await session(r.account_id), username: a.username, needsEmail: false } }
    },
    'POST /api/logout': async ({ req }) => {
      const m = /^Bearer (\w+)$/.exec(req.headers.authorization || '')
      if (m) { tokenCache.delete(m[1]); await db.query('DELETE FROM sessions WHERE token = $1', [m[1]]) }
      return { status: 200, body: { ok: true } }
    },
    'GET /api/state': async ({ user }) => quickPlayer(user, (s) => s),
    'POST /api/new': async ({ user, body }) => {
      const { name, factionId } = body || {}
      if (!FACTIONS.some((f) => f.id === factionId)) return { status: 400, body: { error: 'Pick a faction.' } }
      const boss = String(name || '').replace(/[^\p{L}\p{N} '._-]/gu, '').trim().slice(0, 24)
      if (boss.length < 2) return { status: 400, body: { error: 'Give your boss a name.' } }
      const has = await db.query('SELECT 1 FROM players WHERE account_id = $1', [user])
      if (has.rows.length) return { status: 409, body: { error: 'You already have a boss.' } }
      const s = E.newGame(boss, factionId)
      await db.query('INSERT INTO players (account_id, state, boss_name, faction, level) VALUES ($1, $2, $3, $4, 1)', [user, strip(s), boss, factionId])
      return { status: 200, body: { state: s } }
    },
    'POST /api/act': async ({ user, body }) => {
      const { action } = body || {}
      const fn = ACTIONS[action] || (dev && DEV_ACTIONS[action])
      const args = cleanArgs(body?.args ?? [])
      if (!fn) return { status: 400, body: { error: 'Unknown action.' } }
      if (!args) return { status: 400, body: { error: 'Bad action arguments.' } }
      // Turf actions use the shared online map instead of the single-player rules
      const onMap = { attackZone: (s, t) => attackShared(t, user, s, 'city', args[0]), pushTurf: (s, t) => attackShared(t, user, s, 'family', args[0]), fortifyZone: (s, t) => fortifyShared(t, user, s, args[0]),
        defendFront: (s, t) => defendShared(t, user, s, defendOn, args[0]), endShootout: (s, t) => defendShared(t, user, s, shootoutOn, args[0], args[1]) }[action]
      if (onMap) return withPlayer(user, async (s, t) => { const r = await onMap(s, t); return r.error ? { status: 400, body: { error: r.error } } : refreshed(t, user, s) })
      return quickPlayer(user, (s) => {
        if (leaderOnly.has(action) && !s.clan) { E.toast(s, 'Only the head of a Family can do that.', 'error'); return s }
        return fn(s, ...args)
      })
    },
    'GET /api/players': async ({ user, url }) => {
      const q = String(url.searchParams.get('q') || '').trim().toLowerCase().slice(0, 24)
      const r = await db.query(
        `SELECT a.username, p.boss_name, p.faction, p.level FROM players p JOIN accounts a ON a.id = p.account_id
         WHERE p.account_id <> $1 AND ($2 = '' OR a.username_lower LIKE $3 OR lower(p.boss_name) LIKE $3)
         ORDER BY p.level DESC LIMIT 20`, [user, q, `%${q.replace(/[%_]/g, '')}%`])
      return { status: 200, body: { players: r.rows } }
    },
    'POST /api/gift': async ({ user, body }) => {
      const to = String(body?.to || '').toLowerCase()
      const target = (await db.query('SELECT a.id, a.username FROM accounts a JOIN players p ON p.account_id = a.id WHERE a.username_lower = $1', [to])).rows[0]
      if (!target) return { status: 404, body: { error: 'No player with that username.' } }
      if (target.id === user) return { status: 400, body: { error: 'You can\'t send a gift to yourself.' } }
      return db.tx(async (t) => {
        // Lock both players in a fixed order so two gifts can't deadlock
        const ids = [user, target.id].sort((a, b) => a - b)
        const rows = (await t.query('SELECT account_id, state FROM players WHERE account_id = ANY($1) ORDER BY account_id FOR UPDATE', [ids])).rows
        const me = rows.find((r) => r.account_id === user), them = rows.find((r) => r.account_id === target.id)
        const sender = E.tick(E.migrate(me.state)), receiver = E.tick(E.migrate(them.state))
        const quote = giftQuote(sender, { kind: body?.kind, amount: body?.amount, itemId: body?.itemId, qty: body?.qty })
        if (quote.error) return { status: 400, body: { error: quote.error } }
        const fromName = (await t.query('SELECT username FROM accounts WHERE id = $1', [user])).rows[0].username
        const s1 = applyGiftOut(sender, quote, target.username)
        const s2 = applyGiftIn(receiver, quote, `${sender.bossName} (${fromName})`)
        await t.query('UPDATE players SET state = $2, level = $3, rev = rev + 1, updated_at = now() WHERE account_id = $1', [user, strip(s1), s1.level])
        await t.query('UPDATE players SET state = $2, level = $3, rev = rev + 1, updated_at = now() WHERE account_id = $1', [target.id, strip(s2), s2.level])
        await t.query('INSERT INTO ledger (account_id, kind, detail) VALUES ($1, $2, $3)', [user, 'gift', { to: target.id, ...quote }])
        return { status: 200, body: { state: s1 } }
      })
    },
    'GET /api/hq/targets': async ({ user }) => {
      const me = (await db.query('SELECT state FROM players WHERE account_id = $1', [user])).rows[0]
      if (!me) return { status: 404, body: { error: 'No boss yet.' } }
      return { status: 200, body: { targets: await hqTargets(db, user, E.migrate(me.state)) } }
    },
    'POST /api/hq/raid': async ({ user, body }) => withPlayer(user, async (s, t) => {
      const r = await raidPlayerHq(t, user, s, body?.username)
      return r.error ? { status: 400, body: { error: r.error } } : refreshed(t, user, s)
    }),
    'GET /api/families': async ({ user }) => ({ status: 200, body: { families: await familyList(db, user) } }),
    'POST /api/family/war': async ({ user, body }) => withPlayer(user, async (s, t) => {
      const r = await declareRealWar(t, user, s, body?.username)
      return r.error ? { status: 400, body: { error: r.error } } : refreshed(t, user, s)
    }),
    'GET /api/fight/targets': async ({ user }) => {
      const me = (await db.query('SELECT state FROM players WHERE account_id = $1', [user])).rows[0]
      if (!me) return { status: 404, body: { error: 'No boss yet.' } }
      return { status: 200, body: { targets: await fightTargets(db, user, E.migrate(me.state)) } }
    },
    'GET /api/leaderboard': async ({ user }) => {
      const me = (await db.query('SELECT state FROM players WHERE account_id = $1', [user])).rows[0]
      if (!me) return { status: 404, body: { error: 'No boss yet.' } }
      return { status: 200, body: await board.top(user, me.state) }
    },
    'POST /api/fight': shared((t, me, s, b) => fightPlayer(t, me, s, b.username)),
    'POST /api/bounty': shared((t, me, s, b) => placeBounty(t, me, s, b.username, b.amount)),
    'POST /api/family/join': shared((t, me, s, b) => requestJoin(t, me, s, b.username)),
    'POST /api/family/answer': shared((t, me, s, b) => answerRequest(t, me, s, b.username, b.accept === true)),
    'POST /api/family/remove': shared((t, me, s, b) => removeMember(t, me, s, b.username)),
    'POST /api/family/leave': shared((t, me, s) => leaveFamily(t, me, s)),
    'POST /api/family/contribute': shared((t, me, s, b) => contribute(t, me, s, b.amount)),
    'POST /api/family/boss/start': shared((t, me, s, b) => startFamilyBoss(t, me, s, b.boss)),
    'POST /api/family/boss/hit': shared((t, me, s) => hitFamilyBoss(t, me, s)),
    'POST /api/family/boss/claim': shared((t, me, s) => claimFamilyBoss(t, me, s)),
    'GET /api/health': async () => ({ status: 200, body: { ok: true, dev } }),
  }

  const ready = ensureWorld(db).then(async () => { for (const q of PVP_SCHEMA) await db.query(q) })
  return async function handle(req, res) {
    await ready
    const origin = req.headers.origin
    const allow = origins.includes('*') ? '*' : origins.includes(origin) ? origin : null
    if (allow) {
      res.setHeader('Access-Control-Allow-Origin', allow)
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      res.setHeader('Access-Control-Max-Age', '86400') // browsers skip the extra "may I?" request for a while
    }
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end() }
    const url = new URL(req.url, 'http://x')
    const route = routes[`${req.method} ${url.pathname}`]
    const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
    if (!route) return send(404, { error: 'Not found.' })
    try {
      let body = null
      if (req.method === 'POST') {
        let raw = ''
        for await (const chunk of req) { raw += chunk; if (raw.length > 20000) return send(413, { error: 'Too large.' }) }
        try { body = raw ? JSON.parse(raw) : {} } catch { return send(400, { error: 'Bad JSON.' }) }
      }
      const open = ['POST /api/signup', 'POST /api/login', 'GET /api/health', 'POST /api/logout', 'POST /api/forgot', 'POST /api/reset'].includes(`${req.method} ${url.pathname}`)
      const user = open ? null : await auth(req)
      if (!open && !user) return send(401, { error: 'Please log in.' })
      const out = await route({ req, body, user, url })
      send(out.status, out.body)
    } catch (e) {
      console.error(e)
      send(500, { error: 'Server error.' })
    }
  }
}
