// Real players: fights, payback, bounties, the leaderboard, Families with real members and the shared Family boss.
import { createServer } from 'node:http'
import { openDb } from '../server/db.mjs'
import { makeApp } from '../server/app.mjs'
const db = await openDb({ memory: true })
const srv = createServer(makeApp(db, { dev: true })).listen(0)
const base = `http://localhost:${srv.address().port}`
const call = async (method, path, body, token) => {
  const r = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) })
  return { status: r.status, ...(await r.json()) }
}
const ok = (c, m, extra) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}${c || extra === undefined ? '' : ' :: ' + JSON.stringify(extra)}`); if (!c) process.exitCode = 1 }
const act = (tok, action, ...args) => call('POST', '/api/act', { action, args }, tok)
const post = (tok, path, body = {}) => call('POST', path, body, tok)
const state = async (tok) => (await call('GET', '/api/state', null, tok)).state
/** Change a save directly, the way the server does (rev goes up). */
const edit = async (name, fn) => {
  const r = (await db.query('SELECT p.account_id AS id, p.state FROM players p JOIN accounts a ON a.id = p.account_id WHERE a.username = $1', [name])).rows[0]
  fn(r.state)
  await db.query('UPDATE players SET state = $2, level = $3, rev = rev + 1 WHERE account_id = $1', [r.id, r.state, r.state.level])
  return r.id
}
async function player(name, level) {
  const tok = (await call('POST', '/api/signup', { email: `${name}@ex.com`, username: name, password: 'secret1' })).token
  await call('POST', '/api/new', { name: name.toUpperCase(), factionId: 'families' }, tok)
  await edit(name, (s) => { s.level = level; s.cash = 1000000; s.family = level; s.stamina = 500; s.energy = 500; s.health = 100; s.gold = 0 })
  return tok
}
const refill = (name, more = () => {}) => edit(name, (s) => { s.health = 100; s.stamina = 500; s.energy = 500; more(s) })
const strong = (s) => { s.inventory = { ...s.inventory, tank: 60, lmg: 60, helicopter: 60 } }

const A = await player('ann', 30), B = await player('ben', 28), C = await player('cat', 32), D = await player('dot', 60), N = await player('new', 3)
await refill('ann', strong)

// ---- fights ----
let r = await call('GET', '/api/fight/targets', null, A)
ok(r.targets?.some((t) => t.username === 'ben' && !t.block) && !r.targets.some((t) => t.username === 'new' || t.username === 'ann'), 'the list shows real bosses near your level, not beginners or yourself', r)
r = await post(A, '/api/fight', { username: 'ben' })
const stole = r.state?.stats.cashEarned
ok(r.status === 200 && r.state.stats.fightsWon === 1 && stole >= 90000 && stole <= 260000, `Ann beats Ben and takes 10-25% of his cash (${stole})`, r.error)
let b = await state(B)
ok(Math.abs(b.cash + stole - 1000000) < 5000 && b.health < 100 && b.log.some((l) => /ANN beat you/.test(l.text)), 'Ben loses that cash and is told who did it')
r = await post(A, '/api/fight', { username: 'new' }); ok(r.status === 400 && /protection/.test(r.error), 'beginners are protected', r.error)
r = await post(A, '/api/fight', { username: 'ann' }); ok(r.status === 400, 'you can\'t fight yourself')
r = await post(A, '/api/fight', { username: 'nobody' }); ok(r.status === 400, 'unknown boss is refused')
r = await post(D, '/api/fight', { username: 'ben' }); ok(r.status === 400 && /too far below/.test(r.error), 'a much higher boss can\'t bully a lower one', r.error)
await refill('ben', (s) => { s.health = 5 })
r = await post(A, '/api/fight', { username: 'ben' }); ok(r.status === 400 && /hospital/.test(r.error), 'a boss in the hospital is safe', r.error)
for (let i = 0; i < 4; i++) { await refill('ben'); await refill('ann'); await post(A, '/api/fight', { username: 'ben' }) }
await refill('ben')
r = await post(A, '/api/fight', { username: 'ben' }); ok(r.status === 400 && /5 times/.test(r.error), 'five fights a day against the same boss', r.error)
await refill('ann', (s) => { s.stamina = 0; s.lastTick = Date.now() })
r = await post(A, '/api/fight', { username: 'cat' }); ok(r.status === 400 && /Stamina/.test(r.error), 'a fight needs Stamina', r.error)
r = await call('GET', '/api/fight/targets', null, B)
ok(r.targets[0]?.username === 'ann' && r.targets[0].payback, 'Ben sees Ann first, marked for payback')
await refill('ben', strong); await refill('ann', (s) => { s.inventory = {}; s.level = 5 })
r = await post(B, '/api/fight', { username: 'ann' })
ok(r.status === 200 && /PAYBACK/.test(r.state.toast.text), 'payback ignores the level limit', r.error || r.state?.toast)
r = await post(B, '/api/fight', { username: 'ann' }); ok(r.status === 400, 'payback is used up after one win', r.state?.toast)

// ---- bounties ----
await refill('ann', (s) => { s.level = 30; s.cash = 1000000; strong(s) }); await refill('cat', (s) => { s.cash = 1000000 })
r = await post(A, '/api/bounty', { username: 'cat', amount: 100 }); ok(r.status === 400, 'a tiny bounty is refused')
r = await post(A, '/api/bounty', { username: 'cat', amount: -50000 }); ok(r.status === 400, 'a negative bounty is refused')
r = await post(A, '/api/bounty', { username: 'cat', amount: 100000 })
ok(r.status === 200 && Math.abs(r.state.cash - 890000) < 5000, 'a $100,000 bounty costs $110,000', r.error)
await refill('cat')
r = await post(A, '/api/fight', { username: 'cat' })
ok(r.status === 200 && !/BOUNTY/.test(r.state.toast.text), 'you can\'t collect your own bounty', r.error)
await refill('cat'); await refill('ben', strong)
r = await call('GET', '/api/fight/targets', null, B); ok(r.targets.find((t) => t.username === 'cat')?.bounty === 100000, 'everyone sees the bounty')
const [f1, f2] = await Promise.all([post(B, '/api/fight', { username: 'cat' }), post(D, '/api/fight', { username: 'cat' })])
r = [f1, f2].filter((x) => x.state && /BOUNTY COLLECTED/.test(x.state.toast.text))
ok(r.length === 1, 'two bosses at once: exactly one collects the bounty', [f1.error, f2.error])
ok((await db.query('SELECT count(*)::int AS n FROM bounties WHERE claimed_by IS NULL')).rows[0].n === 0, 'the bounty is closed')
// Two bosses hitting each other at the same moment must not break anything
await refill('ben'); await refill('cat')
const both = await Promise.all([post(B, '/api/fight', { username: 'cat' }), post(C, '/api/fight', { username: 'ben' })])
ok(both.every((x) => x.status === 200 || x.status === 400), 'two bosses attacking each other at once is fine', both.map((x) => x.error))

// ---- leaderboard ----
r = await call('GET', '/api/leaderboard', null, D)
ok(r.total === 5 && r.top.some((p) => p.me && p.username === 'dot') && r.top[0].respect >= r.top[4].respect && !JSON.stringify(r).includes('@'), 'the leaderboard ranks the real players and leaks nothing', r)
ok((await state(D)).realRank === r.me, 'the header shows the same real city rank', (await state(D)).realRank)

// ---- Families with real members ----
await refill('ann', (s) => { s.cash = 5000000 }); await refill('ben', (s) => { s.cash = 5000000 })
await act(A, 'foundClan', 'Ann Family', 'ANN', null); await act(B, 'foundClan', 'Ben Family', 'BEN', null)
await act(A, 'donate', 1000000)
r = await call('GET', '/api/families', null, B)
ok(r.families[0]?.username === 'ann' && r.families[0].real === 0 && r.families[0].slots === 4 + r.families[0].level, 'Ben can see Ann\'s Family and its free places', r.families)
r = await post(N, '/api/family/join', { username: 'ann' }); ok(r.status === 400 && /Level 10/.test(r.error), 'joining needs Level 10', r.error)
r = await post(B, '/api/family/join', { username: 'ann' }); ok(r.status === 200, 'Ben asks to join', r.error)
let a = await state(A)
ok(a.clan.requests?.[0]?.username === 'ben', 'Ann sees the request', a.clan.requests)
r = await post(C, '/api/family/answer', { username: 'ben', accept: true }); ok(r.status === 400, 'nobody else can accept it')
r = await post(A, '/api/family/answer', { username: 'ben', accept: true })
ok(r.status === 200 && r.state.clan.roster?.[0]?.username === 'ben', 'Ann accepts Ben', r.error)
b = await state(B)
ok(b.membership?.name === 'Ann Family' && !b.clan && b.clanParked?.name === 'Ben Family', 'Ben now serves in Ann\'s Family, and his own is on hold')
r = await act(B, 'foundClan', 'Third Family', 'TRD', null); ok(!r.state.clan, 'a member can\'t found another Family')
r = await act(B, 'donate', 1000); ok(!r.state?.clan, 'leader-only actions do nothing for a member', r.error)
r = await post(B, '/api/fight', { username: 'ann' }); ok(r.status === 400 && /own Family/.test(r.error), 'no fighting inside the Family', r.error)
r = await post(B, '/api/hq/raid', { username: 'ann' }); ok(r.status === 400 && /own Family/.test(r.error), 'no HQ raids inside the Family', r.error)
const t0 = (await state(A)).clan.treasury
r = await post(B, '/api/family/contribute', { amount: 250000 })
a = await state(A)
ok(r.status === 200 && Math.abs(a.clan.treasury - t0 - 250000) < 1000 && a.clan.roster[0].contributed === 250000, 'Ben gives $250,000 to the treasury', r.error)
r = await post(B, '/api/family/contribute', { amount: -5 }); ok(r.status === 400, 'negative gifts are refused')
r = await post(A, '/api/family/join', { username: 'ben' }); ok(r.status === 400, 'a leader with real members can\'t join another Family', r.error)
// Turf goes to the head of the Family
await refill('ben', strong)
let n = 0
do { await refill('ben'); r = await act(B, 'pushTurf', 'docks'); n++ } while (r.status === 200 && !r.state.membership.turf.docks.held && n < 60)
a = await state(A)
ok(r.state?.membership?.turf.docks.held && a.clan.turf.docks.holder === 'you', `Ben takes the first district for the Family (${n} attacks)`, r.error)
// War: a member's points count
await act(C, 'foundClan', 'Cat Family', 'CAT', null)
await refill('ann', (s) => { s.level = 40 })
r = await post(A, '/api/family/war', { username: 'cat' }); ok(r.status === 200, 'Ann declares war on Cat', r.error)
await refill('ben')
const us0 = (await state(A)).clan.war.us
await post(B, '/api/fight', { username: 'cat' }); await act(B, 'pushTurf', 'midtown')
a = await state(A); b = await state(B)
ok(a.clan.war.us > us0 && b.membership.war?.us === a.clan.war.us, `Ben's fighting scores for Ann's Family (${us0} -> ${a.clan.war.us})`, b.membership.war)
r = await call('GET', '/api/families', null, D); ok(!r.families.some((f) => f.username === 'ben'), 'a parked Family isn\'t listed')
const goldB = b.gold
await db.query("UPDATE family_members SET joined_at = now() - interval '2 days'"); await db.query("UPDATE family_wars SET ends = now() - interval '1 minute'")
b = await state(B); a = await state(A); b = await state(B)
ok(a.clan.war?.result?.won && b.gold === goldB + 25 || b.gold > goldB, `members share the win (+${b.gold - goldB} Gold)`)

// ---- Family boss ----
r = await post(B, '/api/family/boss/start', { boss: 'kennel' }); ok(r.status === 400, 'only the head of the Family calls out a boss', r.error)
const xp = (await state(A)).clan.xp
await edit('ann', (s) => { s.clan.xp = 0 })
r = await post(A, '/api/family/boss/start', { boss: 'dragon' }); ok(r.status === 400, 'the big bosses need family levels', r.error)
await edit('ann', (s) => { s.clan.xp = xp })
r = await post(A, '/api/family/boss/start', { boss: 'kennel' }); ok(r.status === 200 && r.state.familyBoss?.hp > 0, 'Ann calls out the Kennel Master', r.error)
r = await post(A, '/api/family/boss/start', { boss: 'kennel' }); ok(r.status === 400, 'one Family boss at a time')
r = await post(D, '/api/family/boss/hit'); ok(r.status === 400, 'outsiders can\'t hit it')
n = 0
do { for (const [t, name] of [[A, 'ann'], [B, 'ben']]) { await refill(name); r = await post(t, '/api/family/boss/hit'); if (r.state?.familyBoss?.defeated) break } n++ } while (r.status === 200 && !r.state.familyBoss.defeated && n < 60)
ok(r.state?.familyBoss?.defeated, `Ann and Ben beat it together (${n} rounds)`, r.error)
const g0 = (await state(B)).gold
r = await post(B, '/api/family/boss/claim'); ok(r.status === 200 && r.state.gold === g0 + 8, 'Ben collects his reward', r.error)
r = await post(B, '/api/family/boss/claim'); ok(r.status === 400, 'only once')
r = await post(A, '/api/family/boss/start', { boss: 'kennel' }); ok(r.status === 400, 'the next boss needs time')
// Leaving
r = await post(B, '/api/family/leave'); ok(r.status === 200 && r.state.clan?.name === 'Ben Family' && !r.state.membership, 'Ben leaves and gets his own Family back', r.error)
ok((await state(A)).clan.roster.length === 0, 'Ann\'s list is empty again')
r = await post(B, '/api/family/join', { username: 'ann' }); ok(r.status === 400 && /24 hours/.test(r.error), 'no hopping back and forth', r.error)
// Removing
await post(D, '/api/family/join', { username: 'ann' }); await post(A, '/api/family/answer', { username: 'dot', accept: true })
ok((await state(D)).membership?.tag === 'ANN', 'Dot joins')
r = await post(A, '/api/family/remove', { username: 'dot' }); const dd = await state(D)
ok(r.status === 200 && !dd.membership && !dd.clan, 'Ann removes Dot again', r.error)
r = await fetch(base + '/api/fight', { method: 'POST', body: '{}' }); ok(r.status === 401, 'fights need a login')
srv.close(); await db.close()
