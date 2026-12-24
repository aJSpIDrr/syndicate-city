// Checks the PC side panels: every button they offer must be a real action that works, at every stage of the game.
import * as E from '../src/game/engine.js'
import * as S from '../src/game/sides.js'
import { ACTIONS, actionName } from '../src/game/actions.js'
import { JOBS, DISTRICTS } from '../src/data/content.js'
import { FACTIONS } from '../src/data/factions.js'
const ok = (c, m, extra) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); if (!c) process.exitCode = 1 }
const fresh = (lv = 1) => { let s = E.newGame('Tester', 'families'); if (lv > 1) s = E.devLevels(s, lv - 1); s.promotion = null; return E.tick(s) }
const master = (s, district, star) => { for (const j of JOBS) if (j.district === district) s.mastery[j.id] = { pct: 0, star } }

let s = fresh()
let jobs = S.bestJobs(s)
ok(jobs.length > 0 && jobs[0].why[0] === 'Mastery' && jobs.every((x) => !E.jobBlockers(s, x.job).length), 'a new boss gets jobs they can do')
ok(new Set(jobs.map((x) => x.job.id)).size === jobs.length, 'no job is listed twice')
ok(S.openBoss(s) === null, 'no boss before Bronze on every job')
ok(S.nextGoals(s)[0].text.startsWith('Bronze'), 'the first goal is Bronze in the first district')

master(s, DISTRICTS[0].id, 1)
ok(S.openBoss(s)?.id === DISTRICTS[0].id && S.nextGoals(s)[0].text.startsWith('Beat'), 'Bronze everywhere brings out the boss')
s.bosses[DISTRICTS[0].id] = { hp: 0, defeated: true }
ok(S.openBoss(s) === null && S.nextGoals(s)[0].text === `${DISTRICTS[1].name} opens`, 'after the boss, the next district is the goal')

s = fresh(40)
for (const x of DISTRICTS) { master(s, x.id, 3); s.bosses[x.id] = { hp: 0, defeated: true } }
s.level = 200
ok(S.bestJobs(s).every((x) => !x.why.includes('Mastery')) && S.nextGoals(s).every((g) => g.max > 0 && g.value >= 0), 'a finished game still shows sensible jobs and goals', S.nextGoals(s))

s = fresh(33)
const d = E.derive(s)
s.rivals.forEach((r, i) => { r.level = 10 + i; r.health = 100; r.def = 1 })
s.rivals[s.rivals.length - 1].health = 0
ok(S.bestRival(s, d).rival === s.rivals[s.rivals.length - 2], 'the pick is the highest rival you can beat who is still standing')
s.revenge = [{ ...s.rivals[0], id: 'rvx', until: Date.now() + 1000 }]
ok(S.bestRival(s, d).revenge, 'payback comes first')
s.rivals.forEach((r) => { r.health = 0 }); s.revenge = []
ok(S.bestRival(s, d) === null, 'nobody to fight when all are in hospital')

// Every reward shown can really be collected, and collecting them all empties the list
s.orders = E.ordersView(s)
for (const kind of Object.keys(s.orders)) for (const o of s.orders[kind].list) o.start = -1e12
s.event = { ...(await import('../src/game/events.js')).eventProgress(s), points: 1e6 }
const claims = S.readyNow(s).filter((x) => x.act)
ok(claims.some((x) => x.id === 'daily') && claims.some((x) => x.id.startsWith('event')) && claims.some((x) => x.id.startsWith('daily') && x.id !== 'daily') && claims.length > 10, 'daily tribute, orders, event goals and achievements are listed', claims.map((x) => x.id))
ok(claims.every((x) => ACTIONS[actionName(x.act[0])]), 'every Collect button is an action the server accepts')
const before = s.gold
for (let i = 0; i < 300; i++) { const c = S.readyNow(s).find((x) => x.act); if (!c) break; const n = c.act[0](s, ...c.act.slice(1)); if (n === s) { ok(false, 'a Collect button did nothing', c.id); break } s = n }
ok(!S.readyNow(s).some((x) => x.act) && s.gold > before, 'collecting everything empties the list')

s.energy = 0; s.regen.energy = 0
ok(Math.round(S.fullIn(s, E.derive(s), 'energy')) === Math.round(E.derive(s).maxEnergy * E.derive(s).intervals.energy) && S.fullIn({ ...s, energy: 9999 }, d, 'energy') === 0, 'the full-in timer adds up')
ok(FACTIONS.every((f) => { const x = E.tick(E.newGame('T', f.id)); return S.nextGoals(x).length > 1 && S.bestJobs(x).length }), 'works for every family')
