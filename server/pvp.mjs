// Real players against each other in the Fight Club: fights, bounties and the real leaderboard.
import * as E from '../src/game/engine.js'
import { PVP, BOUNTY } from '../src/data/pvp.js'
import { rankIndexForLevel } from '../src/data/factions.js'
import { clanEvent } from '../src/game/clan.js'
import { scoreEvent } from '../src/game/events.js'
import { auraOf } from '../src/game/sets.js'
import { loadOther, saveOther, sameFamily, findPlayer } from './world.mjs'

export const PVP_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS fights (id SERIAL PRIMARY KEY, attacker INT NOT NULL, defender INT NOT NULL, won BOOLEAN NOT NULL, stolen BIGINT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  `CREATE INDEX IF NOT EXISTS fights_pair ON fights (attacker, defender, created_at)`,
  `CREATE INDEX IF NOT EXISTS fights_defender ON fights (defender, created_at)`,
  `CREATE TABLE IF NOT EXISTS bounties (id SERIAL PRIMARY KEY, target INT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, placer INT NOT NULL,
    amount BIGINT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), claimed_by INT, claimed_at TIMESTAMPTZ)`,
  `CREATE INDEX IF NOT EXISTS bounties_open ON bounties (target) WHERE claimed_by IS NULL`,
]

const DAY = `created_at > now() - interval '1 day'`
const foughtToday = async (q, me, them) => (await q.query(`SELECT count(*)::int AS n FROM fights WHERE attacker = $1 AND defender = $2 AND ${DAY}`, [me, them])).rows[0].n
/** True if `them` beat `me` in the last day and `me` hasn't beaten them since. */
const owedPayback = async (q, me, them) => (await q.query(
  `SELECT 1 FROM fights f WHERE f.attacker = $2 AND f.defender = $1 AND f.won AND f.${DAY}
     AND NOT EXISTS (SELECT 1 FROM fights g WHERE g.attacker = $1 AND g.defender = $2 AND g.won AND g.created_at > f.created_at) LIMIT 1`, [me, them])).rows.length > 0

/** Real bosses to fight: people you owe payback, people with a price on their head, and others near your level. */
export async function fightTargets(db, me, s) {
  const rows = (await db.query(
    `WITH near AS (SELECT account_id FROM players WHERE account_id <> $1 AND level BETWEEN $2 AND $3 ORDER BY random() LIMIT ${PVP.listSize}),
       pay AS (SELECT DISTINCT f.attacker AS account_id FROM fights f WHERE f.defender = $1 AND f.won AND f.${DAY}
         AND NOT EXISTS (SELECT 1 FROM fights g WHERE g.attacker = $1 AND g.defender = f.attacker AND g.won AND g.created_at > f.created_at)),
       want AS (SELECT target AS account_id, sum(amount)::float AS total, coalesce(sum(amount) FILTER (WHERE placer <> $1), 0)::float AS mine FROM bounties WHERE claimed_by IS NULL GROUP BY target ORDER BY total DESC LIMIT 15)
     SELECT p.account_id, a.username, p.state, want.total AS bounty, want.mine AS collect, (pay.account_id IS NOT NULL) AS payback, (near.account_id IS NOT NULL) AS near,
       (SELECT count(*)::int FROM fights WHERE attacker = $1 AND defender = p.account_id AND ${DAY}) AS fought
     FROM players p JOIN accounts a ON a.id = p.account_id
       LEFT JOIN near ON near.account_id = p.account_id LEFT JOIN pay ON pay.account_id = p.account_id LEFT JOIN want ON want.account_id = p.account_id
     WHERE near.account_id IS NOT NULL OR pay.account_id IS NOT NULL OR want.account_id IS NOT NULL`,
    [me, Math.max(PVP.minLevel, s.level - PVP.maxBelow), s.level + PVP.listAbove])).rows
  const family = new Set((await db.query(
    `WITH f AS (SELECT coalesce((SELECT leader_id FROM family_members WHERE account_id = $1), $1) AS id)
     SELECT id AS account_id FROM f UNION SELECT account_id FROM family_members WHERE leader_id = (SELECT id FROM f)`, [me])).rows.map((r) => r.account_id))
  return rows.map((r) => {
    const os = E.tick(E.migrate(r.state))
    const d = E.derive(os)
    const self = r.account_id === me
    const block = self ? 'You' : family.has(r.account_id) ? 'Your Family' : blockReason(s, os, d, { fought: r.fought, payback: r.payback, bounty: r.collect > 0 })?.short
    return {
      username: r.username, name: os.bossName, faction: os.factionId, level: os.level, rank: rankIndexForLevel(os.level), crew: os.family, def: d.pDef, health: Math.round((os.health / d.maxHealth) * 100),
      aura: auraOf(os), wear: os.wear, bounty: r.bounty || 0, payback: r.payback, near: r.near, left: Math.max(0, PVP.perDay - r.fought), block: block || null,
    }
  }).sort((a, b) => Number(b.payback) - Number(a.payback) || a.level - b.level)
}

function blockReason(s, os, od, { fought, payback, bounty }) {
  if (s.level < PVP.minLevel) return { short: `Lv ${PVP.minLevel}+`, text: `You can fight real bosses from Level ${PVP.minLevel}.` }
  if (os.level < PVP.minLevel) return { short: 'Protected', text: 'That boss is still under new-player protection.' }
  if (!payback && s.level - os.level > (bounty ? PVP.maxBelowBounty : PVP.maxBelow)) return { short: 'Too low', text: 'That boss is too far below your level.' }
  if (fought >= PVP.perDay) return { short: 'Done today', text: `You already fought this boss ${PVP.perDay} times today.` }
  if (od.perks.raidShield) return { short: 'Guarded', text: 'Their bodyguards are on duty. Try again later.' }
  if (os.health < E.HOSPITAL_THRESHOLD) return { short: 'KO', text: 'They are already in the hospital.' }
  return null
}

/** Attack a real boss. Runs inside withPlayer, so `s` is locked and will be saved by the caller. */
export async function fightPlayer(t, me, s, username) {
  const target = await findPlayer(t, username)
  if (!target || target.id === me) return { error: 'Pick another boss.' }
  if (await sameFamily(t, me, target.id)) return { error: 'You can\'t fight your own Family.' }
  const os = await loadOther(t, target.id)
  const od = E.derive(os)
  const payback = await owedPayback(t, me, target.id)
  const prize = Number((await t.query('SELECT coalesce(sum(amount), 0) AS n FROM bounties WHERE target = $1 AND placer <> $2 AND claimed_by IS NULL', [target.id, me])).rows[0].n)
  const block = blockReason(s, os, od, { fought: await foughtToday(t, me, target.id), payback, bounty: prize > 0 })
  if (block) return { error: block.text }
  if (s.stamina < 1) return { error: 'Not enough Stamina.' }
  if (s.health < E.HOSPITAL_THRESHOLD) return { error: 'You are too injured to fight. Visit the Street Doctor.' }
  const d = E.derive(s)
  s.stamina -= 1
  const crit = Math.random() < d.crit
  const won = d.pAtk * E.rand(0.85, 1.15) * (crit ? 1.5 : 1) > od.pDef * (1 - d.pen) * E.rand(0.85, 1.15)
  let stolen = 0
  if (won) {
    stolen = Math.floor(os.cash * Math.min(PVP.maxSteal, E.rand(0.10, 0.15) * (1 + (d.perks.pvpCash || 0) + d.sig.cash)))
    const xp = Math.round((E.BALANCE.pvpXpBase + os.level * E.BALANCE.pvpXpPerLevel) * (payback ? 1.5 : 1))
    const taken = E.randInt(5, 12)
    os.cash -= stolen
    os.health = Math.max(0, os.health - E.randInt(15, 30))
    os.stats.defendedLost++
    s.cash += stolen
    s.stats.cashEarned += stolen
    s.stats.fightsWon++
    s.health = Math.max(0, s.health - taken)
    let msg = `${crit ? 'CRITICAL! ' : ''}${payback ? 'PAYBACK! ' : ''}You beat ${os.bossName} and took ${E.money(stolen)}. +${xp} XP, -${taken} HP.`
    if (prize > 0) {
      const paid = (await t.query('UPDATE bounties SET claimed_by = $2, claimed_at = now() WHERE target = $1 AND placer <> $2 AND claimed_by IS NULL RETURNING amount', [target.id, me])).rows
      const total = paid.reduce((n, r) => n + Number(r.amount), 0)
      s.cash += total
      E.bump(s, 'bounties', paid.length)
      msg += ` BOUNTY COLLECTED: ${E.money(total)}!`
    }
    clanEvent(s, 'fight')
    scoreEvent(s, 'fight')
    E.log(s, msg, 'win')
    E.toast(s, msg, prize > 0 ? 'level' : 'win')
    E.log(os, `${s.bossName} beat you in a fight and took ${E.money(stolen)} unbanked cash${prize > 0 ? ', and collected the bounty on your head' : ''}. Pay them back in the Fight Club within 24 hours.`, 'loss')
    E.gainXp(s, xp)
  } else {
    const taken = E.randInt(20, 35)
    s.health = Math.max(0, s.health - taken)
    s.stats.fightsLost++
    os.health = Math.max(0, os.health - E.randInt(5, 10))
    os.stats.defendedWon++
    const msg = `${os.bossName} held their ground. You took ${taken} damage.`
    E.log(s, msg, 'loss')
    E.toast(s, msg, 'error')
    E.log(os, `${s.bossName} attacked you and lost.`, 'win')
  }
  os.unread = (os.unread || 0) + 1
  await saveOther(t, target.id, os)
  await t.query('INSERT INTO fights (attacker, defender, won, stolen) VALUES ($1, $2, $3, $4)', [me, target.id, won, stolen])
  return { ok: true }
}

export async function placeBounty(t, me, s, username, rawAmount) {
  const amount = Math.floor(Number(rawAmount))
  if (s.level < BOUNTY.minLevel) return { error: `You can place bounties from Level ${BOUNTY.minLevel}.` }
  const target = await findPlayer(t, username)
  if (!target || target.id === me) return { error: 'Pick another boss.' }
  if (target.level < BOUNTY.minLevel) return { error: `Bounties only work on bosses at Level ${BOUNTY.minLevel} or higher.` }
  if (await sameFamily(t, me, target.id)) return { error: 'You can\'t put a price on your own Family.' }
  const min = BOUNTY.minPerLevel * target.level
  if (!(amount >= min)) return { error: `The smallest bounty on this boss is ${E.money(min)}.` }
  const fee = Math.ceil(amount * BOUNTY.feePct)
  if (s.cash < amount + fee) return { error: `You need ${E.money(amount + fee)} cash on hand (bounty + ${Math.round(BOUNTY.feePct * 100)}% fee).` }
  const open = (await t.query('SELECT count(*)::int AS n FROM bounties WHERE placer = $1 AND claimed_by IS NULL', [me])).rows[0].n
  if (open >= BOUNTY.maxOpen) return { error: `You already have ${BOUNTY.maxOpen} open bounties.` }
  s.cash -= amount + fee
  await t.query('INSERT INTO bounties (target, placer, amount) VALUES ($1, $2, $3)', [target.id, me, amount])
  const os = await loadOther(t, target.id)
  E.log(os, `Someone put a ${E.money(amount)} bounty on your head. Any boss who beats you collects it.`, 'loss')
  os.unread = (os.unread || 0) + 1
  await saveOther(t, target.id, os)
  E.toast(s, `${E.money(amount)} bounty placed on ${os.bossName}.`, 'win')
  E.log(s, `You put a ${E.money(amount)} bounty on ${os.bossName}.`, 'info')
  return { ok: true }
}

/** The real leaderboard, worked out at most once a minute and kept in memory. */
export function makeBoard(db) {
  let list = null, at = 0, busy = null
  const refresh = () => (busy ??= db.query(
    `SELECT p.account_id AS id, a.username, p.boss_name AS name, p.faction, p.level, p.state->'mastery' AS mastery, p.state->'stats' AS stats, p.state->'family' AS family, p.state->'sigTier' AS "sigTier", p.state->'wear' AS wear,
       coalesce(l.state->'clan'->>'tag', '') AS tag
     FROM players p JOIN accounts a ON a.id = p.account_id LEFT JOIN family_members m ON m.account_id = p.account_id LEFT JOIN players l ON l.account_id = coalesce(m.leader_id, p.account_id)
     ORDER BY p.level DESC LIMIT 1000`).then((r) => {
    list = r.rows.map((x) => ({ id: x.id, username: x.username, name: x.name, faction: x.faction, level: x.level, tag: x.tag, wear: x.wear || {}, respect: E.respectOf(x) })).sort((a, b) => b.respect - a.respect)
    at = Date.now()
  }).catch((e) => console.error('leaderboard', e.message)).finally(() => { busy = null }))
  const rankOf = (id, s) => { const mine = E.respectOf(s); return list.filter((x) => x.id !== id && x.respect > mine).length + 1 }
  return {
    /** Puts the player's real city rank in their save, without waiting for the database. */
    stamp(id, s) { if (Date.now() - at > 60000) refresh(); if (list) s.realRank = rankOf(id, s); return s },
    async top(id, s) {
      if (Date.now() - at > 60000) await refresh()
      return { me: list ? rankOf(id, s) : null, total: list?.length || 0, top: (list || []).slice(0, 25).map(({ id: x, ...r }) => ({ ...r, me: x === id })) }
    },
  }
}
