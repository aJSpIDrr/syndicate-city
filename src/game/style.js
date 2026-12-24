// Wardrobe rules: which looks a boss owns, buying them and putting them on.
import { SLOTS, LOOKS, getLook } from '../data/style.js'
import { clone, log, toast } from './engine.js'

export const ownsLook = (s, l) => (l.gold ? !!s.wardrobe?.[l.key] : l.test(s))
export const looksOwned = (s) => LOOKS.filter((l) => ownsLook(s, l)).length

export function buyLook(state, slot, id) {
  const l = getLook(slot, id)
  if (!l?.gold || ownsLook(state, l)) return state
  const s = clone(state)
  if (s.gold < l.gold) { toast(s, `Needs ${l.gold} Gold Bars.`, 'error'); return s }
  s.gold -= l.gold
  s.wardrobe = { ...s.wardrobe, [l.key]: 1 }
  s.wear = { ...s.wear, [slot]: id }
  toast(s, `${l.name} is yours. Looking dangerous, boss.`, 'level')
  s.toast.fx = 'look'
  log(s, `Bought ${l.name} for the wardrobe (${l.gold} Gold Bars).`, 'win')
  return s
}

/** Put on a look you own, or take the slot off with id ''. */
export function wearLook(state, slot, id) {
  if (!SLOTS.some((x) => x.id === slot)) return state
  const l = id ? getLook(slot, id) : null
  if (id && (!l || !ownsLook(state, l))) return state
  const s = clone(state)
  s.wear = { ...s.wear }
  if (l) s.wear[slot] = id
  else delete s.wear[slot]
  toast(s, l ? `Now wearing: ${l.name}.` : 'Taken off.', 'info')
  return s
}
