// Boss sets: which pieces you own, the bonuses of finished sets, and piece drops from World Enemies.
import { BOSS_SETS, PIECES, pieceId, getSet, SET_DROP, SET_MIN_LEVEL } from '../data/sets.js'
import { getItem } from '../data/content.js'
import { clone, log, toast, pick } from './engine.js'

/** A piece on display in the HQ still counts. */
export const hasPiece = (s, id) => (s.inventory?.[id] || 0) > 0 || !!s.hq?.gear?.includes(id)
export const setPieces = (s, setId) => PIECES.map((p) => pieceId(setId, p)).filter((id) => hasPiece(s, id))
export const setComplete = (s, setId) => setPieces(s, setId).length === PIECES.length

export function setPerks(s) {
  const out = {}
  for (const b of BOSS_SETS) if (setComplete(s, b.id)) for (const [k, v] of Object.entries(b.perks)) out[k] = (out[k] || 0) + v
  return out
}

/** Maybe drop a missing piece of this faction's set. Changes `s`; returns the item or null. */
export function rollSetPiece(s, faction, kind, loot = 0) {
  if (s.level < SET_MIN_LEVEL) return null
  if (Math.random() >= SET_DROP[kind] * (1 + loot)) return null
  const missing = PIECES.map((p) => pieceId(faction, p)).filter((id) => !hasPiece(s, id))
  if (!missing.length) return null
  const id = pick(missing)
  s.inventory[id] = 1
  const b = getSet(faction)
  if (setComplete(s, faction)) {
    s.aura ??= faction
    log(s, `BOSS SET COMPLETE: ${b.name}! ${b.bonusText}, and the ${b.aura.name} aura is yours.`, 'level')
  } else log(s, `Boss set piece found: ${getItem(id).name} (${b.name}, ${setPieces(s, faction).length}/4).`, 'level')
  return getItem(id)
}

/** The aura to show around this boss, or null. */
export const auraOf = (s) => (s.aura && setComplete(s, s.aura) ? getSet(s.aura).aura : null)

/** Pick the aura of a finished set ('' switches it off). */
export function setAura(state, setId) {
  if (setId && (!getSet(setId) || !setComplete(state, setId))) return state
  const s = clone(state)
  s.aura = setId || ''
  toast(s, setId ? `${getSet(setId).aura.name} aura is on.` : 'Aura switched off.', 'info')
  return s
}
