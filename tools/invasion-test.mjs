// Weekend invasions: the calendar, the rules, the rewards, and the one city that all online players share.
import { createServer } from 'node:http'
import * as E from '../src/game/engine.js'
import * as I from '../src/game/invasion.js'
import { INVASION_TIME as T, INVASIONS, FRONTS, DEFENSE, DEFENDER_GOALS, SPINS, AMBUSH, INVASION_ITEMS } from '../src/data/invasions.js'
import { getItem } from '../src/data/content.js'
import { openDb } from '../server/db.mjs'
import { makeApp } from '../server/app.mjs'
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) process.exitCode = 1 }
const H = 3600000, realNow = Date.now
let clock = T.first
Date.now = () => clock
const fresh = (lv = 30) => { let s = E.newGame('Tester', 'families'); s = E.devLevels(s, lv - 1); s.promotion = null; s.energy = 200; s.stamina = 20; s.lastTick = clock - 2000; return E.tick(s, clock) }

// Calendar
ok(I.invasionAt(T.first - 1).live === false && I.invasionAt(T.first - 1).next.inv.id === 'whiteout', 'quiet before the first invasion, Whiteout is next')
ok(I.invasionAt(T.first).live && !I.invasionAt(T.first + T.hours * H).live, 'an invasion starts and ends on time')
ok([0, 1, 2, 3, 4].map((w) => I.invasionAt(T.first + w * T.every).inv.id).join() === 'whiteout,jackpot,blackout,warzone,whiteout', 'the four crews take turns')
ok(new Date(T.first).getUTCDay() === 5 && new Date(T.first + T.hours * H).getUTCDay() === 0, 'Friday to Sunday')
ok(INVASIONS.every((x) => getItem(x.item)) && INVASION_ITEMS.length === 4, 'every invasion has its item')

// Before it starts nothing changes; while it runs the rules change
clock = T.first - 5 * H
ok(Object.keys(I.invasionPerks(fresh())).length === 0, 'no rule changes on normal days')
ok(/quiet/.test(I.defendFront(fresh(), 'docks').toast.text), 'cannot defend on normal days')
clock = T.first + 2 * H + 30 * 60000
let s = fresh()
ok(s.invasion.week === 0 && s.log.some((l) => /WHITEOUT/.test(l.text)), 'the save hears about the invasion')
ok(Math.abs(I.invasionPerks(s).energyRegen - 0.5) < 0.21, 'Whiteout speeds up energy')
s.invasion.fronts.docks = { v: 60, t: clock }
ok(I.invasionPerks(s).loot === -0.3, 'a fallen place hurts everyone')
let n = 0
const rnd = Math.random
while (I.frontControl(s.invasion, 'docks') >= 50 && n++ < 20) s = I.defendFront(s, 'docks')
ok(n > 0 && n < 6 && !I.invasionPerks(s).loot, `taking it back removes the penalty (${n} pushes)`)
const v0 = I.frontControl(s.invasion, 'docks'); ok(I.frontControl(s.invasion, 'docks', clock + 2 * H) > v0, 'the invaders push back with time')
const e0 = s.energy, u0 = s.inv.units
s = I.defendFront(s, 'nowhere'); ok(s.energy === e0 && s.inv.units === u0, 'an unknown place costs nothing')
clock = T.first + 3 * H + 60000
const a = I.defendFront(s, 'bank').inv.units - u0
clock = T.first + 3 * H + 30 * 60000
const b = I.defendFront(s, 'bank').inv.units - u0
ok(a > b * 1.6, 'hits in the rush count double')

// Shootout
s = I.startShootout(s, 'bank'); const paid = s.energy
ok(paid === e0 - DEFENSE.shootout.energy && s.inv.shoot, 'a shootout is paid up front')
ok(/still going/.test(I.endShootout(s, 30, 0).toast.text), 'no result before the time is up')
clock += 33000
const cheat = I.endShootout(s, 1e9, -50), fair = I.endShootout(s, 32, 0), bad = I.endShootout(s, 0, 3)
ok(cheat.inv.points === fair.inv.points && cheat.health === s.health, 'a made-up score is capped')
ok(fair.inv.points > bad.inv.points && bad.health < s.health, 'better shooting is worth more, wounds hurt')
ok(I.endShootout(fair, 32, 0).inv.points === fair.inv.points, 'a shootout pays only once')

// Waves, victory and rewards
s = fair; n = 0
while (!I.citySaved(s.invasion) && n++ < 400) { s.energy = 200; s.health = 100; s = I.defendFront(s, FRONTS[n % 6].id) }
ok(I.citySaved(s.invasion) && n > 30, `three waves save the city (${n} pushes for one boss)`)
ok(I.invasionPrize(s) === 'won', 'the victory reward waits')
const g0 = s.gold; s = I.claimInvasion(s); ok(s.gold === g0 + DEFENSE.victory.gold && I.claimInvasion(s) === s, 'victory pays once')
s.inv.points = 1300
for (let i = 0; i < 5; i++) s = I.claimDefender(s, i)
ok(s.inventory.i_whiteout === 1 && s.gold === g0 + DEFENSE.victory.gold + DEFENDER_GOALS.reduce((t, g) => t + g.gold, 0) && I.claimDefender(s, 4) === s, 'defender goals pay once and give the item')
clock = T.first + T.every + H * 1.5
s = E.tick(s, clock); ok(s.inv.week === 1 && s.inv.points === 0 && s.invasion.beaten === 0, 'the next weekend starts clean')
let t = fresh(); t.inv.units = 20; clock = T.first + T.every + 60 * H
ok(I.invasionPrize(t) === 'sacked' && I.claimInvasion(t).gold > t.gold, 'a lost city still pays its defenders')

// Reels and ambush
clock = T.first + T.every + H * 1.5
let sum = 0; for (let i = 0; i < 60000; i++) sum += I.spinReels().mult
ok(Math.abs(SPINS.reduce((x, y) => x + y.chance, 0) - 1) < 1e-9 && Math.abs(sum / 60000 - 1.345) < 0.05, `reels pay x${(sum / 60000).toFixed(2)} on average`)
ok(E.doJob(fresh(), 'hustle').toast.spin || E.doJob(fresh(), (await import('../src/data/content.js')).JOBS[0].id).toast.spin, 'a job spins the reels')
s = fresh(); Math.random = () => 0; I.maybeAmbush(s); Math.random = rnd
ok(s.ambush, 'an ambush can happen'); s.cash = 1e6
ok(I.answerAmbush(s, 'pay').cash === 1e6 - I.ambushPrice(s) && I.answerAmbush(s, 'nonsense') === s, 'you can pay your way out')
ok(['fight', 'run'].every((c) => I.answerAmbush(s, c).ambush === null), 'fighting or running ends it')
{ const late = E.tick(s, clock + AMBUSH.seconds * 1000 + 1000); ok(!late.ambush && late.log.some((l) => /jumped you/.test(l.text)), 'waiting too long costs cash') }
const old = E.newGame('Old', 'triad'); delete old.inv; delete old.invasion; ok(E.tick(E.migrate(old), clock + 2000).invasion.week === 1, 'an old save joins in')

// Online: one city for everybody
const db = await openDb({ memory: true })
const srv = createServer(makeApp(db, { dev: true })).listen(0)
const call = async (method, path, body, token) => { const r = await fetch(`http://localhost:${srv.address().port}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) }); return { status: r.status, ...(await r.json()) } }
const act = (tok, action, ...args) => call('POST', '/api/act', { action, args }, tok)
const join = async (name) => { const tok = (await call('POST', '/api/signup', { email: `${name}@ex.com`, username: name, password: 'secret1' })).token; await call('POST', '/api/new', { name, factionId: 'families' }, tok); await act(tok, 'devLevels', 5); return tok }
const A = await join('anna'), B = await join('ben')
let r = await act(A, 'defendFront', 'power')
ok(r.status === 200 && r.state.inv.points > 0 && r.state.toast.fx, 'Anna defends the power station')
let bs = (await call('GET', '/api/state', null, B)).state
ok(bs.invasion.hp === r.state.invasion.hp && bs.invasion.defenders === 1 && !bs.inv?.points, 'Ben sees the same city')
ok(bs.invasion.top[0].name === 'anna', 'Ben sees Anna on the defenders list')
const [x, y] = await Promise.all([act(A, 'defendFront', 'docks'), act(B, 'defendFront', 'docks')])
bs = (await call('GET', '/api/state', null, B)).state
const total = (await db.query('SELECT sum(points)::int AS p FROM invasion_hits')).rows[0].p
ok(x.status === 200 && y.status === 200 && bs.invasion.defenders === 2 && Math.abs(bs.invasion.max - bs.invasion.hp - total / 10) < 1, 'hits at the same moment both count')
r = await act(A, 'startShootout', 'bank'); ok(r.status === 200 && r.state.inv.shoot, 'Anna starts a shootout')
ok((await act(A, 'endShootout', 32, 0)).status === 400, 'the server refuses an instant result')
clock += 33000
const p0 = r.state.inv.points; r = await act(A, 'endShootout', 32, 1); ok(r.status === 200 && r.state.inv.points > p0, 'the server counts the shootout')
ok((await act(A, 'defendFront', { evil: 1 })).status === 400 && (await act(A, 'endShootout', 'x', 'y')).status === 400, 'bad input is refused')
clock = T.first + T.every * 2 - H; ok((await act(A, 'defendFront', 'docks')).status === 400, 'no defending on a quiet day')
clock = T.first + T.every * 2 + H * 1.5; ok((await call('GET', '/api/state', null, A)).state.invasion.beaten === 0, 'a new weekend, a new city')
srv.close(); await db.close(); Date.now = realNow
