// Mansion rules: buying pieces, bonuses of finished rooms and the daily party.
import { MANSION_ROOMS, MANSION_PIECES, PARTY, PARTY_LINES } from '../data/mansion.js'
import { clone, log, toast, pick, money, bump } from './engine.js'

export const piecesOwned = (s) => MANSION_PIECES.filter((p) => s.mansion?.[p.id]).length
export const roomDone = (s, room) => room.pieces.every((p) => s.mansion?.[p.id])
export const roomsDone = (s) => MANSION_ROOMS.filter((r) => roomDone(s, r)).length

export function mansionPerks(s) {
  const out = {}
  if (!s.mansion) return out
  for (const r of MANSION_ROOMS) if (roomDone(s, r)) for (const [k, v] of Object.entries(r.perks)) out[k] = (out[k] || 0) + v
  return out
}

export function buyMansion(state, id) {
  const p = MANSION_PIECES.find((x) => x.id === id)
  if (!p || state.mansion?.[id]) return state
  const s = clone(state)
  if (s.level < p.level) { toast(s, `Unlocks at Level ${p.level}.`, 'error'); return s }
  if (p.gold && s.gold < p.gold) { toast(s, `Needs ${p.gold} Gold Bars.`, 'error'); return s }
  if (p.cash && s.cash < p.cash) { toast(s, 'Not enough cash on hand.', 'error'); return s }
  if (p.gold) s.gold -= p.gold
  else s.cash -= p.cash
  s.mansion = { ...s.mansion, [id]: 1 }
  const room = MANSION_ROOMS.find((r) => r.id === p.room)
  if (roomDone(s, room)) {
    toast(s, `${room.name} is finished! ${room.bonusText}, forever.`, 'level')
    s.toast.fx = 'room'
    log(s, `MANSION: ${room.name} is finished. ${room.bonusText}.`, 'level')
  } else {
    toast(s, `${p.name} has been delivered to ${room.name}.`, 'win')
    log(s, `Bought ${p.name} for the mansion (${p.gold ? `${p.gold} Gold Bars` : money(p.cash)}).`, 'win')
  }
  return s
}

/** Milliseconds until the next party can start (0 = now). */
export const partyWait = (s, now = Date.now()) => Math.max(0, (s.partyAt || 0) + PARTY.everyHours * 3600000 - now)
export const partyReward = (s) => ({ cash: s.level * PARTY.cashPerLevel * piecesOwned(s), gold: roomsDone(s) })
export const partyReady = (s) => piecesOwned(s) >= PARTY.pieces && partyWait(s) === 0

export function throwParty(state) {
  if (!partyReady(state)) return state
  const s = clone(state)
  const r = partyReward(s)
  s.partyAt = Date.now()
  s.cash += r.cash
  s.gold += r.gold
  s.stats.cashEarned += r.cash
  bump(s, 'parties')
  toast(s, `What a party! ${pick(PARTY_LINES)} Your guests left ${money(r.cash)}${r.gold ? ` and ${r.gold} Gold` : ''}.`, 'level')
  s.toast.fx = 'party'
  log(s, s.toast.text, 'win')
  return s
}
