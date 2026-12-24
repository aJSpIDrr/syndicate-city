// Checks the rules of boss sets, collections, weekly events and the late-game districts (no server needed).
import { existsSync } from 'node:fs'
import * as E from '../src/game/engine.js'
import * as S from '../src/game/sets.js'
import { BOSS_SETS, PIECES, pieceId } from '../src/data/sets.js'
import { ITEMS, CONTRABAND, COLLECTIONS, JOBS, DISTRICTS, BOSSES, ACHIEVEMENTS, getItem, getContraband } from '../src/data/content.js'
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) process.exitCode = 1 }
const fresh = (lv = 30) => { let s = E.newGame('Tester', 'families'); s = E.devLevels(s, lv - 1); s.promotion = null; return s }

// Data is consistent
const ids = (l) => new Set(l.map((x) => x.id)).size === l.length
ok(ids(ITEMS) && ids(CONTRABAND) && ids(JOBS) && ids(COLLECTIONS) && ids(ACHIEVEMENTS) && ids(DISTRICTS), 'no duplicate ids')
ok(JOBS.every((j) => j.drops.every((d) => (d.kind === 'item' ? getItem(d.id) : getContraband(d.id))) && Object.keys(j.req.items || {}).every(getItem)), 'every job drop and requirement exists')
ok(COLLECTIONS.every((c) => c.parts.every((p) => (p.startsWith('item:') ? getItem(p.slice(5)) : getContraband(p)))), 'every collection part exists')
const dropped = new Set(JOBS.flatMap((j) => j.drops.map((d) => d.id)))
ok(CONTRABAND.every((c) => dropped.has(c.id)), 'every contraband piece drops from some job')
ok(DISTRICTS.every((d) => BOSSES[d.id] && getItem(BOSSES[d.id].reward.item) && JOBS.filter((j) => j.district === d.id).length === 8), 'every district has 8 jobs, a boss and a trophy')
ok(ITEMS.filter((i) => i.set).every((i) => existsSync(`public/art/sets/${i.set}_${i.category}.jpg`)), 'every boss set piece has art')

// Boss sets
let s = fresh()
const base = E.perksOf(s).attack || 0
for (const p of PIECES.slice(0, 3)) s.inventory[pieceId('yakuza', p)] = 1
ok(!S.setComplete(s, 'yakuza') && (E.perksOf(s).attack || 0) === base, 'three pieces give no bonus')
ok(S.setAura(s, 'yakuza') === s, 'cannot use the aura of an unfinished set')
const rnd = Math.random; Math.random = () => 0
const got = S.rollSetPiece(s, 'yakuza', 'leader')
ok(got?.id === pieceId('yakuza', 'relic') && S.setComplete(s, 'yakuza'), 'the drop is always the missing piece')
ok(S.rollSetPiece(s, 'yakuza', 'leader') === null, 'a finished set drops nothing more')
Math.random = rnd
ok(Math.abs(E.perksOf(s).attack - base - 0.04) < 1e-9 && S.auraOf(s)?.name === 'Oni Crimson', 'a finished set gives its bonus and aura')
s = E.claimAchievement(s, 'set_yakuza'); ok(!!s.achievements.set_yakuza, 'a finished set completes its achievement')
s.hq.tier = 1; const { equipHqGear } = await import('../src/game/hq.js')
s = equipHqGear(s, pieceId('yakuza', 'armor')); ok(S.setComplete(s, 'yakuza'), 'a piece on display in the HQ still counts')
ok(E.sellItem(s, pieceId('yakuza', 'weapon')) === s, 'set pieces cannot be sold')
ok(BOSS_SETS.length === 6, 'one set per faction')
const col = COLLECTIONS.find((c) => c.id === 'gentleman'); for (const p of col.parts) s.contraband[p] = 1
const a0 = s.bonus.attack; s = E.vaultCollection(s, 'gentleman'); ok(s.bonus.attack === a0 + 10 && s.contraband.watch === 0, 'a new collection can be vaulted')
// An old save without the new fields still loads
const old = JSON.parse(JSON.stringify(fresh())); delete old.aura; delete old.event
ok(E.tick(E.migrate(old), Date.now() + 5000).level === 30, 'an older save still loads')
