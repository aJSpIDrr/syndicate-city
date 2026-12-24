// Weekend invasion rules. Pure logic, used by the browser and the server.
// s.invasion = the city's side (offline: this save's own city; online: one shared copy for all players).
// s.inv = your own side: units (hits that count), points, claimed rewards.
import {
  INVASIONS, INVASION_TIME as T, FRONTS, LOST_AT, DEFENSE, DEFENDER_GOALS, REPEAT_GOLD, SPINS, REELS, AMBUSH, ambushLines,
} from '../data/invasions.js'
import { getItem } from '../data/content.js'
import { clone, log, toast, money, derive, gainXp, makeRival, rand, randInt, pick, clamp, HOSPITAL_THRESHOLD } from './engine.js'

const H = 3600000
/** The latest invasion that has started (or null before the first), and the next one. */
export function invasionAt(now = Date.now()) {
  const forced = globalThis.__INVASION // only used to try an invasion out in the offline game: { id, starts }
  if (forced) {
    const i = INVASIONS.findIndex((x) => x.id === forced.id)
    return { week: 9000 + i, inv: INVASIONS[i], starts: forced.starts, ends: forced.starts + T.hours * H, live: true, next: { inv: INVASIONS[(i + 1) % 4], starts: forced.starts + T.every } }
  }
  const week = Math.floor((now - T.first) / T.every)
  const at = (w) => ({ inv: INVASIONS[((w % INVASIONS.length) + INVASIONS.length) % INVASIONS.length], starts: T.first + w * T.every })
  const next = at(week + 1)
  if (week < 0) return { week: -1, inv: null, live: false, next: at(0) }
  const cur = at(week)
  const ends = cur.starts + T.hours * H
  return { week, ...cur, ends, live: now < ends, next }
}
export const isRush = (now = Date.now()) => invasionAt(now).live && now % H < DEFENSE.rushMinutes * 60000

// ---------- the city's side ----------
const waveHp = (wave, defenders) => Math.round((DEFENSE.waveBase[wave] ?? DEFENSE.waveBase[2] * Math.pow(DEFENSE.waveGrow, wave - 2)) * (1 + DEFENSE.perDefender * Math.max(0, defenders - 1)))
export function freshInvasion(week, starts) {
  const hp = waveHp(0, 1)
  return { week, beaten: 0, hp, max: hp, defenders: 0, fronts: Object.fromEntries(FRONTS.map((f, i) => [f.id, { v: 40 + ((i * 7 + week * 5) % 6) * 4, t: starts }])) }
}
/** How much of a place the invaders control right now (0 to 100). */
export function frontControl(city, id, now = Date.now()) {
  const f = city.fronts[id]
  const at = invasionAt(now)
  const hours = Math.max(0, Math.min(now, at.ends ?? now) - f.t) / H
  return clamp(f.v + hours * (DEFENSE.growPerHour + 2 * Math.sqrt(Math.max(0, city.defenders - 1))), 0, 100)
}
export const citySaved = (city) => (city?.beaten || 0) >= DEFENSE.savedWaves

/** Bonuses and penalties for everyone while an invasion is on. */
export function invasionPerks(s, now = Date.now()) {
  const at = invasionAt(now)
  if (!at.live) return {}
  const out = { ...at.inv.rules }
  if (s.invasion?.week === at.week && !citySaved(s.invasion)) {
    for (const f of FRONTS) if (frontControl(s.invasion, f.id, now) >= LOST_AT) for (const [k, v] of Object.entries(f.lost)) out[k] = (out[k] || 0) + v
  }
  return out
}

/** Lands a hit on the invaders. Changes both `s` and `city`. Returns what happened. */
export function hitInvaders(s, city, frontId, units, now = Date.now()) {
  if (isRush(now)) units *= 2
  if (!s.inv.units) city.defenders++
  s.inv.units += units
  s.inv.points += Math.round(units * 10)
  const before = frontControl(city, frontId, now)
  const after = Math.max(0, before - units * DEFENSE.frontPerUnit)
  city.fronts[frontId] = { v: after, t: now }
  let left = units
  const beatenNow = []
  while (left >= city.hp && beatenNow.length < 5) {
    left -= city.hp
    beatenNow.push(city.beaten)
    city.beaten++
    city.max = city.hp = waveHp(city.beaten, city.defenders)
  }
  city.hp = Math.max(1, city.hp - left)
  return { units, freed: before >= LOST_AT && after < LOST_AT, beatenNow }
}

function rewardHit(s, front, r, lead) {
  const cash = Math.round(s.level * 15 * r.units)
  s.cash += cash
  s.stats.cashEarned += cash
  let text = `${lead} ${front.name}: invaders pushed back, +${money(cash)}, +${Math.round(r.units * 10)} points.`
  let kind = 'win', fx = 'defend'
  if (r.freed) { text = `${front.name} is free again! ${text}`; fx = 'freed' }
  if (r.beatenNow.includes(2)) { text = 'THE CITY IS SAVED! Their boss is finished. Collect your victory reward.'; kind = 'level'; fx = 'saved'; log(s, `You helped save the city from ${invasionAt().inv.gang}.`, 'level') }
  else if (r.beatenNow.length) { const w = r.beatenNow[0]; text = w === 0 ? 'The scouts are finished. Now the heavy crews roll in!' : w === 1 ? 'The heavy crews are broken. Their boss is here in person!' : 'Another wave beaten. Still they come!'; kind = 'level'; fx = w === 1 ? 'boss' : 'wave' }
  toast(s, text, kind)
  s.toast.fx = fx
}
const ready = (s, now) => {
  const at = invasionAt(now)
  if (!at.live) return 'The city is quiet right now.'
  if (s.health < HOSPITAL_THRESHOLD) return 'You are too injured. Visit the Street Doctor.'
  return null
}
const strength = (s) => clamp(derive(s).pAtk / Math.max(1, makeRival(s, 1, 1).def), 0.7, 1.4)

/** One quick push. Changes `s` and `city`; returns { error } when it can't be done. */
export function defendOn(s, city, frontId, now = Date.now()) {
  const front = FRONTS.find((f) => f.id === frontId)
  const no = ready(s, now)
  if (!front || no) return { error: no || 'Unknown place.' }
  if (s.energy < DEFENSE.quick.energy) return { error: `This costs ${DEFENSE.quick.energy} Energy.` }
  ensureMine(s, now)
  s.energy -= DEFENSE.quick.energy
  s.health = Math.max(0, s.health - randInt(1, 4))
  const r = hitInvaders(s, city, frontId, DEFENSE.quick.units * strength(s), now)
  rewardHit(s, front, r, 'You hold')
  gainXpQuiet(s, 6 + Math.floor(s.level / 3))
  return { ok: true }
}

/** Pay for a shootout. The game then plays on screen, and the result comes back with endShootout. */
export function startShootout(state, frontId) {
  const s = clone(state)
  const c = DEFENSE.shootout
  const no = ready(s)
  if (!FRONTS.some((f) => f.id === frontId) || no) { toast(s, no || 'Unknown place.', 'error'); return s }
  if (s.energy < c.energy || s.stamina < c.stamina) { toast(s, `A shootout costs ${c.energy} Energy and ${c.stamina} Stamina.`, 'error'); return s }
  ensureMine(s)
  s.energy -= c.energy
  s.stamina -= c.stamina
  s.inv.shoot = { front: frontId, at: Date.now() }
  s.toast = null
  return s
}
export function shootoutOn(s, city, hits, hurt, now = Date.now()) {
  const c = DEFENSE.shootout
  const g = s.inv?.shoot
  if (!g || now - g.at > 5 * 60000) return { error: 'That shootout is over.' }
  if (now - g.at < (c.secs - 5) * 1000) return { error: 'The shootout is still going.' }
  const at = invasionAt(now)
  if (!at.live || s.inv.week !== at.week) return { error: 'The invasion is over.' }
  const good = clamp(Math.floor(Number(hits)) || 0, 0, c.fullHits)
  const wounds = clamp(Math.floor(Number(hurt)) || 0, 0, 10)
  s.inv.shoot = null
  s.inv.shootouts = (s.inv.shootouts || 0) + 1
  s.inv.best = Math.max(s.inv.best || 0, good)
  s.health = Math.max(0, s.health - wounds * 3)
  const r = hitInvaders(s, city, g.front, (c.units + (good / c.fullHits) * c.bonusUnits) * strength(s), now)
  rewardHit(s, FRONTS.find((f) => f.id === g.front), r, `${good} down at`)
  gainXpQuiet(s, 12 + s.level)
  return { ok: true }
}
/** XP that keeps the invasion message on screen unless you level up. */
function gainXpQuiet(s, n) { const keep = s.toast; const lv = s.level; gainXp(s, n); if (s.level === lv || keep?.kind === 'level') s.toast = keep }

// Offline versions: the city lives in the save itself. Online, the server runs the same rules on the shared city.
const offline = (fn) => (state, ...args) => {
  const s = clone(state)
  cityOf(s)
  const r = fn(s, s.invasion, ...args)
  if (r.error) toast(s, r.error, 'error')
  return s
}
export const defendFront = offline((s, city, frontId) => defendOn(s, city, frontId))
export const endShootout = offline((s, city, hits, hurt) => shootoutOn(s, city, hits, hurt))

// ---------- your side ----------
function ensureMine(s, now = Date.now()) {
  const { week } = invasionAt(now)
  if (s.inv?.week !== week) s.inv = { week, units: 0, points: 0, claimed: [] }
  return s.inv
}
function cityOf(s, now = Date.now()) {
  const at = invasionAt(now)
  if (at.inv && s.invasion?.week !== at.week) s.invasion = freshInvasion(at.week, at.starts)
}
export const myInvasion = (s) => { const { week } = invasionAt(); return s.inv?.week === week ? s.inv : { week, units: 0, points: 0, claimed: [] } }

export function claimDefender(state, index) {
  const goal = DEFENDER_GOALS[index]
  const mine = myInvasion(state)
  const { inv } = invasionAt()
  if (!goal || !inv || mine.points < goal.at || mine.claimed.includes(index)) return state
  const s = clone(state)
  s.inv.claimed.push(index)
  let gold = goal.gold, extra = ''
  if (goal.item) {
    if ((s.inventory[inv.item] || 0) > 0 || s.hq?.gear?.includes(inv.item)) gold += REPEAT_GOLD
    else { s.inventory[inv.item] = 1; extra = ` and ${getItem(inv.item).name}` }
  }
  s.gold += gold
  s.cash += goal.cash * s.level
  toast(s, `Defender reward: +${gold} Gold, +${money(goal.cash * s.level)}${extra}.`, 'level')
  log(s, s.toast.text, 'level')
  return s
}
/** 'won', 'sacked' or null: which end reward is waiting for you. */
export function invasionPrize(s) {
  const at = invasionAt()
  const mine = myInvasion(s)
  if (!at.inv || mine.claimed.includes('end') || s.invasion?.week !== at.week) return null
  if (citySaved(s.invasion)) return mine.units >= DEFENSE.victory.minUnits ? 'won' : null
  return !at.live && mine.units >= DEFENSE.sacked.minUnits ? 'sacked' : null
}
export function claimInvasion(state) {
  const prize = invasionPrize(state)
  if (!prize) return state
  const s = clone(state)
  s.inv.claimed.push('end')
  const { inv } = invasionAt()
  const won = prize === 'won'
  const gold = won ? DEFENSE.victory.gold : DEFENSE.sacked.gold
  const cash = won ? DEFENSE.victory.cash * s.level : 0
  s.gold += gold
  s.cash += cash
  s.stats[won ? 'citySaved' : 'citySacked'] = (s.stats[won ? 'citySaved' : 'citySacked'] || 0) + 1
  toast(s, won ? `You saved the city from ${inv.gang}! +${gold} Gold, +${money(cash)}.` : `${inv.gang} left with the loot, but you fought back: +${gold} Gold.`, 'level')
  log(s, s.toast.text, 'level')
  return s
}
export const invasionClaimable = (s) => { const m = myInvasion(s); return DEFENDER_GOALS.filter((g, i) => m.points >= g.at && !m.claimed.includes(i)).length + (invasionPrize(s) ? 1 : 0) }

// ---------- during jobs ----------
/** Jackpot weekend: three reels and what they pay, or null on other days. */
export function spinReels() {
  const at = invasionAt()
  if (!at.live || at.inv.special !== 'slots') return null
  let r = Math.random()
  const spin = SPINS.find((x) => (r -= x.chance) < 0) || SPINS[SPINS.length - 1]
  const a = pick(REELS.slice(0, 4))
  const others = REELS.filter((x) => x !== a)
  const b = pick(others)
  const reels = { jackpot: ['seven', 'seven', 'seven'], three: [a, a, a], pair: [a, a, b], none: [a, b, pick(others.filter((x) => x !== b))] }[spin.id]
  return { id: spin.id, mult: spin.mult, reels }
}
/** Sometimes the invaders jump you on the way back from a job. */
export function maybeAmbush(s) {
  const now = Date.now()
  const at = invasionAt(now)
  if (!at.live || s.level < 3 || s.ambush || now - (s.ambushed || 0) < AMBUSH.waitMinutes * 60000 || Math.random() >= AMBUSH.chance) return
  s.ambushed = now
  s.ambush = { until: now + AMBUSH.seconds * 1000, line: pick(ambushLines(at.inv.id)), gang: at.inv.gang }
}
const pay = (s) => Math.min(s.cash, s.level * 120)
export const ambushPrice = pay
export function answerAmbush(state, choice) {
  if (!state.ambush || !['fight', 'pay', 'run'].includes(choice)) return state
  const s = clone(state)
  s.ambush = null
  ensureMine(s)
  if (choice === 'pay') { const n = pay(s); s.cash -= n; toast(s, `You paid ${money(n)} and walked away.`, 'info'); return s }
  if (choice === 'run') {
    if (Math.random() < 0.6) { toast(s, 'You lost them in the alleys. Not a scratch.', 'win'); return s }
    const hurt = randInt(8, 15)
    s.health = Math.max(0, s.health - hurt)
    toast(s, `They clipped you on the way out. -${hurt} HP.`, 'error')
    return s
  }
  const d = derive(s), r = makeRival(s)
  if (d.pAtk * rand(0.85, 1.15) > r.def * (1 - d.pen) * rand(0.85, 1.15)) {
    const cash = s.level * randInt(60, 120)
    s.cash += cash
    s.stats.cashEarned += cash
    s.inv.points += 20
    toast(s, `You turned the ambush around! +${money(cash)}, +20 points.`, 'win')
    s.toast.fx = 'defend'
  } else {
    const hurt = randInt(10, 20)
    s.health = Math.max(0, s.health - hurt)
    toast(s, `They were ready for you. -${hurt} HP.`, 'error')
  }
  return s
}

/** Called from the game clock: starts and ends an invasion in the save, and lets a missed ambush run out. */
export function invasionTick(s, now) {
  const at = invasionAt(now)
  if (at.inv && (at.live || s.inv?.week === at.week)) {
    if (s.inv?.week !== at.week) {
      ensureMine(s, now)
      log(s, `${at.inv.title.toUpperCase()}: ${at.inv.gang} from ${at.inv.home} are attacking the city! Defend it in the Invasion tab before Sunday night.`, 'loss')
      s.unread++
    }
    if (!s.online) cityOf(s, now)
  }
  if (s.ambush && now > s.ambush.until) {
    const stolen = Math.floor(s.cash * AMBUSH.stealPct)
    s.cash -= stolen
    log(s, `${s.ambush.gang} jumped you while you stood there and took ${money(stolen)}.`, 'loss')
    s.ambush = null
  }
}
