// Checks the Wardrobe, the Mansion and the heavy gear: rules, art files, and what other players see online.
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import * as E from '../src/game/engine.js'
import * as W from '../src/game/style.js'
import * as M from '../src/game/mansion.js'
import { ACTIONS } from '../src/game/actions.js'
import { LOOKS, SLOTS } from '../src/data/style.js'
import { MANSION_ROOMS, MANSION_PIECES, PARTY } from '../src/data/mansion.js'
import { EXCLUSIVES } from '../src/data/content.js'
import { formatPerk } from '../src/data/factions.js'
import { ASSET_MAP, lookUrl, mansionUrl } from '../src/assetMap.js'
import { openDb } from '../server/db.mjs'
import { makeApp } from '../server/app.mjs'
const ok = (c, m, extra) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); if (!c) process.exitCode = 1 }
const file = (url) => existsSync(url.replace('./', 'public/'))
const fresh = (lv = 1) => { let s = E.newGame('Tester', 'families'); if (lv > 1) s = E.devLevels(s, lv - 1); s.promotion = null; return s }

// ---- data ----
ok(new Set(LOOKS.map((l) => l.key)).size === LOOKS.length && LOOKS.every((l) => SLOTS.some((x) => x.id === l.slot)), 'every look has its own id and a real slot')
ok(LOOKS.every((l) => file(lookUrl(l.slot, l.id))), 'every look has art', LOOKS.filter((l) => !file(lookUrl(l.slot, l.id))).map((l) => l.key))
ok(LOOKS.every((l) => (l.gold > 0) !== (!!l.need && !!l.test)), 'every look is either bought or earned')
ok(LOOKS.filter((l) => l.slot === 'frame').every((l) => l.hole?.length === 4), 'every frame knows where the portrait goes')
ok(new Set(MANSION_PIECES.map((p) => p.id)).size === 28 && MANSION_PIECES.every((p) => file(mansionUrl(p.id)) && (p.cash > 0) !== (p.gold > 0)), 'all 28 mansion pieces have art and one price')
ok(MANSION_ROOMS.every((r) => Object.entries(r.perks).every(([k, v]) => formatPerk(k, v))), 'every room bonus is a known perk')
ok(EXCLUSIVES.every((x) => ASSET_MAP.items[x.id] && file(ASSET_MAP.items[x.id])), 'every Gold Exclusive has art')
ok(file(ASSET_MAP.login), 'the log-in picture exists')

// ---- wardrobe ----
let s = fresh()
s.gold = 100
ok(W.wearLook(s, 'crown', 'gold') === s && W.wearLook(s, 'crown', 'velvet') === s, 'looks you don\'t own can\'t be worn')
ok(W.wearLook(s, 'hat', 'x') === s && W.buyLook(s, 'crown', 'gold') === s && W.buyLook(s, 'crown', 'nope') === s, 'unknown looks and earned looks can\'t be bought')
const power = JSON.stringify([E.derive(s).pAtk, E.derive(s).pDef, E.derive(s).maxEnergy])
s = W.buyLook(s, 'crown', 'velvet')
ok(s.gold === 20 && s.wear.crown === 'velvet', 'buying a look takes the Gold and puts it on')
ok(W.buyLook(s, 'crown', 'velvet') === s, 'the same look is never paid for twice')
ok(W.buyLook(s, 'crown', 'diamond').gold === 20, 'too little Gold buys nothing')
ok(JSON.stringify([E.derive(s).pAtk, E.derive(s).pDef, E.derive(s).maxEnergy]) === power, 'looks never change your strength')
s = W.wearLook(s, 'crown', ''); ok(!s.wear.crown && W.ownsLook(s, LOOKS.find((l) => l.key === 'crown_velvet')), 'a look can be taken off and stays yours')
s = W.wearLook(s, 'plate', 'prospect'); ok(s.wear.plate === 'prospect', 'the Prospect nameplate is free')
ok(W.wearLook(fresh(33), 'crown', 'gold').wear.crown === 'gold', 'Level 33 earns the Crown of the Streets')

// ---- mansion ----
s = fresh(5); s.cash = 1e9; s.gold = 1000
ok(M.buyMansion(s, 'throne').mansion.throne === undefined, 'rooms open at their level')
ok(M.buyMansion({ ...s, cash: 10 }, 'nightcap').mansion.nightcap === undefined, 'no cash, no piece')
const cash0 = s.cash, regen0 = E.perksOf(s).energyRegen || 0
for (const p of MANSION_ROOMS[0].pieces.slice(0, 3)) s = M.buyMansion(s, p.id)
ok(cash0 - s.cash === 19000 && (E.perksOf(s).energyRegen || 0) === regen0, 'pieces cost cash, and an unfinished room gives nothing')
ok(!M.partyReady(s) && M.throwParty(s) === s, `no party before ${PARTY.pieces} pieces`)
s = M.buyMansion(s, 'armchair')
ok(s.gold === 990 && Math.abs(E.perksOf(s).energyRegen - regen0 - 0.03) < 1e-9, 'the last piece costs Gold and finishes the room')
ok(M.buyMansion(s, 'armchair') === s, 'a piece is bought once')
const c1 = s.cash; s = M.throwParty(s)
ok(s.cash - c1 === 5 * 25 * 4 && s.gold === 991 && s.toast.fx === 'party', 'a party pays cash per piece and 1 Gold per finished room', s.cash - c1)
ok(M.throwParty(s) === s, 'one party a day')
ok(M.partyReady({ ...s, partyAt: Date.now() - PARTY.everyHours * 3600000 - 1 }), 'the next day the doors open again')
let full = fresh(60); full.cash = 1e9; full.gold = 1000
for (const p of MANSION_PIECES) full = M.buyMansion(full, p.id)
ok(M.roomsDone(full) === 7 && W.wearLook(full, 'plate', 'don').wear.plate === 'don', 'a full mansion earns the Don nameplate')
const old = JSON.parse(JSON.stringify(fresh(20))); for (const k of ['wardrobe', 'wear', 'mansion', 'partyAt']) delete old[k]
const m = E.tick(E.migrate(old), Date.now() + 5000)
ok(m.level === 20 && m.mansion && m.wear && M.piecesOwned(m) === 0, 'an older save still loads')
ok(['buyLook', 'wearLook', 'buyMansion', 'throwParty'].every((a) => ACTIONS[a]), 'the server knows the new actions')

// ---- online: other players see your looks ----
const db = await openDb({ memory: true })
const srv = createServer(makeApp(db, { dev: true })).listen(0)
const base = `http://localhost:${srv.address().port}`
const call = async (method, path, body, token) => { const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) } }
const act = (tok, action, ...args) => call('POST', '/api/act', { action, args }, tok)
const player = async (name) => {
  const tok = (await call('POST', '/api/signup', { email: `${name}@ex.com`, username: name, password: 'secret1' })).token
  await call('POST', '/api/new', { name, factionId: 'families' }, tok)
  await act(tok, 'devLevels', 29); await act(tok, 'devGold', 500)
  return tok
}
const A = await player('anna'), B = await player('bert')
let r = await act(A, 'wearLook', 'crown', 'diamond'); ok(!r.state.wear.crown, 'online, a look you don\'t own is refused')
r = await act(A, 'buyLook', 'frame', 'lions'); ok(r.state.wear.frame === 'lions', 'online, buying a look works', r.error)
r = await call('GET', '/api/fight/targets', null, B); ok(r.targets.find((t) => t.username === 'anna')?.wear.frame === 'lions', 'the Fight Club shows her frame', r)
const real = Date.now; Date.now = () => real() + 61000 // the board refreshes once a minute
r = await call('GET', '/api/leaderboard', null, B); ok(r.top.find((t) => t.username === 'anna')?.wear.frame === 'lions', 'the leaderboard shows her frame', r)
await act(A, 'devCash', 5000000)
await act(A, 'foundClan', 'Test Family', 'TST', null)
await act(B, 'buyLook', 'badge', 'spade')
r = await call('POST', '/api/family/join', { username: 'anna' }, B)
const err = r.error
r = await call('GET', '/api/state', null, A)
ok(r.state.clan?.requests?.[0]?.wear?.badge === 'spade', 'a request to join shows how that boss dresses', err || r.state.clan?.requests)
srv.close(); process.exit()
