// Weekly event logic: which event is on, points, and claiming rewards.
import { EVENTS, EVENT_GOALS, EVENT_REPEAT_GOLD } from '../data/events.js'
import { getItem } from '../data/content.js'
import { clone, log, toast, money } from './engine.js'

const WEEK = 7 * 86400000
const FIRST_MONDAY = Date.UTC(2026, 11, 21) // Monday 21 December 2026
export const eventWeek = (now = Date.now()) => Math.floor((now - FIRST_MONDAY) / WEEK)
export const currentEvent = (now = Date.now()) => EVENTS[((eventWeek(now) % EVENTS.length) + EVENTS.length) % EVENTS.length]
export const eventEnds = (now = Date.now()) => FIRST_MONDAY + (eventWeek(now) + 1) * WEEK
export const eventPerks = () => currentEvent().bonus

const blank = (week) => ({ week, points: 0, claimed: [] })
/** This week's progress (starts from zero when a new week begins). */
export function eventProgress(s) {
  const week = eventWeek()
  return s.event?.week === week ? s.event : blank(week)
}

/** Score an activity. `n` = Energy spent for jobs, otherwise 1. Changes `s`. */
export function scoreEvent(s, activity, n = 1) {
  s.event = eventProgress(s)
  s.event.points += (currentEvent().points[activity] || 0) * n
}

export function claimEventGoal(state, index) {
  const goal = EVENT_GOALS[index]
  const p = eventProgress(state)
  if (!goal || p.points < goal.at || p.claimed.includes(index)) return state
  const s = clone(state)
  s.event = { ...p, claimed: [...p.claimed, index] }
  const e = currentEvent()
  const cash = goal.cash * s.level
  let gold = goal.gold
  let extra = ''
  if (goal.item) {
    if ((s.inventory[e.item] || 0) > 0 || s.hq?.gear?.includes(e.item)) gold += EVENT_REPEAT_GOLD
    else { s.inventory[e.item] = 1; extra = ` and ${getItem(e.item).name}` }
  }
  s.gold += gold
  s.cash += cash
  const msg = `${e.name} reward: +${gold} Gold, +${money(cash)}${extra}.`
  toast(s, msg, 'level')
  log(s, msg, 'level')
  return s
}
export const eventClaimable = (s) => { const p = eventProgress(s); return EVENT_GOALS.filter((g, i) => p.points >= g.at && !p.claimed.includes(i)).length }
