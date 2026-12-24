// What the PC side panels show: the best next moves, what is ready to collect and what comes next. Reads the save, never changes it.
import { JOBS, DISTRICTS, BOSSES, ACHIEVEMENTS, ORDER_POOLS, ORDER_REWARD, COLLECTIONS, SIG_TIERS } from '../data/content.js'
import { EVENT_GOALS } from '../data/events.js'
import { RANK_LEVELS, getFaction } from '../data/factions.js'
import {
  jobBlockers, districtUnlocked, bossUnlocked, bossState, dailyStatus, claimDaily, claimAchievement, claimOrder, orderProgress, periodKey,
  collectionReady, xpForNext, rankOf, money, fmt, HOSPITAL_THRESHOLD,
} from './engine.js'
import { currentEvent, eventProgress, claimEventGoal } from './events.js'
import { partyReady } from './mansion.js'
import { invasionClaimable } from './invasion.js'
import { clanBadge } from './clan.js'

const star = (s, j) => s.mastery[j.id]?.star || 0
const place = (j) => DISTRICTS.findIndex((x) => x.id === j.district)
const top = (list, score) => list.reduce((a, b) => (a && score(a) >= score(b) ? a : b), null)
/** The district you are working through now: the newest open one. */
export const frontDistrict = (s) => DISTRICTS.filter((x) => districtUnlocked(s, x.id)).pop() || DISTRICTS[0]

/** Up to three jobs worth doing now: the one mastery needs, the most Exp and the most cash for your Energy. */
export function bestJobs(s) {
  const open = JOBS.filter((j) => !jobBlockers(s, j).length)
  const here = frontDistrict(s).id
  const picks = [
    // Bronze in the newest district opens the next one, so it goes first. After that, the lowest mastery.
    ['Mastery', top(open.filter((j) => star(s, j) < 3), (j) => (j.district === here && !star(s, j) ? 1000 : 0) - star(s, j) * 100 + place(j))],
    ['Best Exp', top(open, (j) => j.xp / j.energy)],
    ['Best cash', top(open, (j) => (j.cashMin + j.cashMax) / j.energy)],
  ]
  const out = []
  for (const [why, job] of picks) {
    if (!job) continue
    const same = out.find((x) => x.job === job)
    if (same) same.why.push(why)
    else out.push({ job, why: [why] })
  }
  return out
}

/** The rival you should hit: someone to pay back first, then the highest level you are favoured to beat. */
export function bestRival(s, d, now = Date.now()) {
  const up = (r) => r.health >= HOSPITAL_THRESHOLD
  const edge = (r) => d.pAtk / Math.max(1, r.def * (1 - d.pen))
  const good = (r) => up(r) && edge(r) > 1.05
  const back = (s.revenge || []).find((r) => r.until > now && good(r))
  if (back) return { rival: back, revenge: true }
  const rival = top(s.rivals.filter(good), (r) => r.level) || top(s.rivals.filter(up), edge)
  return rival ? { rival, revenge: false } : null
}

/** Rewards waiting for you (income has its own place on the left). `act` is an action to run, `tab` a place to go instead. */
export function readyNow(s) {
  const out = []
  const gift = (gold, cash) => [gold > 0 && `${gold} Gold`, cash > 0 && money(cash)].filter(Boolean).join(' + ')
  if (s.skillPoints > 0) out.push({ id: 'skill', text: `${fmt(s.skillPoints)} skill point${s.skillPoints === 1 ? '' : 's'}`, sub: 'Make your boss stronger', tab: 'family' })
  const day = dailyStatus(s)
  if (day.ready) out.push({ id: 'daily', text: 'Daily tribute', sub: gift(day.gold, day.cash), act: [claimDaily] })
  if (partyReady(s)) out.push({ id: 'party', text: 'Mansion party', sub: 'Your guests are waiting', tab: 'mansion' })
  if (invasionClaimable(s)) out.push({ id: 'invasion', text: 'Defender reward', sub: 'From the invasion', tab: 'invasion' })
  const p = eventProgress(s)
  EVENT_GOALS.forEach((g, i) => { if (p.points >= g.at && !p.claimed.includes(i)) out.push({ id: `event${i}`, text: `${currentEvent().name}, ${fmt(g.at)} points`, sub: gift(g.gold, g.cash * s.level), act: [claimEventGoal, i] }) })
  for (const kind of Object.keys(ORDER_POOLS)) {
    const o = s.orders?.[kind]
    if (o?.key !== periodKey(kind)) continue
    const r = ORDER_REWARD[kind](s.level)
    for (const x of o.list) if (!x.claimed && orderProgress(s, kind, x) >= x.target) out.push({ id: kind + x.id, text: `${kind[0].toUpperCase() + kind.slice(1)} order done`, sub: gift(r.gold, r.cash), act: [claimOrder, kind, x.id] })
  }
  for (const a of ACHIEVEMENTS) if (!s.achievements[a.id] && a.value(s) >= a.target) out.push({ id: a.id, text: a.title, sub: gift(a.reward.gold, a.reward.cash), act: [claimAchievement, a.id] })
  if (COLLECTIONS.some((c) => collectionReady(s, c))) out.push({ id: 'vault', text: 'Full collection', sub: 'Lock it in the Vault', tab: 'vault' })
  if (clanBadge(s) > 0) out.push({ id: 'clan', text: 'Family business', sub: 'Something needs you', tab: 'clan' })
  return out
}

/** The road ahead: the next district, level, rank and signature weapon. */
export function nextGoals(s) {
  const out = []
  const here = frontDistrict(s)
  const next = DISTRICTS[DISTRICTS.indexOf(here) + 1]
  const jobs = JOBS.filter((j) => j.district === here.id)
  const left = jobs.filter((j) => !star(s, j))
  const boss = BOSSES[here.id].name.split(',')[0]
  if (!bossState(s, here.id).defeated) {
    if (left.length) {
      const stuck = left.every((j) => jobBlockers(s, j).length) ? jobBlockers(s, left[0]) : []
      out.push({ id: 'road', text: `Bronze on every job in ${here.name}`, sub: stuck.length ? `You need: ${stuck.join(', ')}` : `Then you can face ${boss}`, value: jobs.length - left.length, max: jobs.length, tab: stuck.some((x) => x.startsWith('Crew')) ? 'family' : stuck.length ? 'arsenal' : 'jobs' })
    } else out.push({ id: 'road', text: `Beat ${boss}`, sub: next ? `Opens ${next.name}` : 'The last boss in the city', value: 100 - bossState(s, here.id).hp, max: 100, tab: 'jobs' })
  } else if (next) out.push({ id: 'road', text: `${next.name} opens`, sub: `At Level ${next.level}`, value: s.level, max: next.level, tab: 'jobs' })
  const need = xpForNext(s.level)
  out.push({ id: 'level', text: `Level ${s.level + 1}`, sub: `${fmt(need - s.xp)} Exp to go`, value: s.xp, max: need, tab: 'jobs' })
  const rank = rankOf(s)
  if (RANK_LEVELS[rank + 1]) out.push({ id: 'rank', text: `Rank: ${getFaction(s.factionId).ranks[rank + 1].title}`, sub: `At Level ${RANK_LEVELS[rank + 1]}`, value: s.level - RANK_LEVELS[rank], max: RANK_LEVELS[rank + 1] - RANK_LEVELS[rank], tab: 'family' })
  const sig = SIG_TIERS[s.sigTier]
  if (sig && s.level >= sig.level) out.push({ id: 'sig', text: 'Signature weapon upgrade', sub: `${sig.gold ? `${fmt(sig.gold)} Gold` : 'Ready'}`, value: Math.min(s.gold, sig.gold || 1), max: sig.gold || 1, tab: 'arsenal' })
  return out
}

/** The district boss, when he can be fought. */
export function openBoss(s) {
  const here = frontDistrict(s)
  return bossUnlocked(s, here.id) && !bossState(s, here.id).defeated ? { id: here.id, ...BOSSES[here.id], hp: bossState(s, here.id).hp } : null
}

/** Seconds until a meter is full (0 = full). */
export function fullIn(s, d, meter) {
  const max = { energy: d.maxEnergy, stamina: d.maxStamina, health: d.maxHealth }[meter]
  if (s[meter] >= max) return 0
  return Math.max(0, Math.ceil((max - s[meter]) / (meter === 'health' ? 2 : 1)) * d.intervals[meter] - s.regen[meter])
}
