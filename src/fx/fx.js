// A tiny message line between the game and the effects layer: anything can call fx('coins', {...}).
const listeners = new Set()
export const onFx = (fn) => { listeners.add(fn); return () => listeners.delete(fn) }
export const fx = (kind, data = {}) => listeners.forEach((fn) => fn(kind, data))

const KEY = 'syndicate-city-effects'
const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
let on = (() => { try { const v = localStorage.getItem(KEY); return v ? v !== 'off' : !calm } catch { return !calm } })()
export const effectsEnabled = () => on
export function setEffectsEnabled(v) { on = v; try { localStorage.setItem(KEY, v ? 'on' : 'off') } catch { /* ignore */ } fx('settings') }

// Where the player last tapped, so coins and numbers fly out of the button they pressed
export const pointer = { x: typeof innerWidth === 'undefined' ? 0 : innerWidth / 2, y: 300 }
if (typeof window !== 'undefined') for (const e of ['pointerdown', 'pointermove']) window.addEventListener(e, (ev) => { pointer.x = ev.clientX; pointer.y = ev.clientY }, { passive: true })
