// Everything the invasion does to the whole screen: flashlight, slot reels, ambushes, and effects for game messages.
import { useEffect, useRef, useState } from 'react'
import { Cherry, Dices, Spade, Swords, Banknote, Footprints } from 'lucide-react'
import { fx, pointer } from '../fx/fx'
import { play } from '../game/sound'
import { money } from '../game/engine'
import { answerAmbush, ambushPrice } from '../game/invasion'
import { AMBUSH, INVASIONS } from '../data/invasions'
import { invasionPortrait } from '../assetMap'

/** Turns game messages into coins, sparks and shakes. */
export function useGameFx(s) {
  const before = useRef(null)
  useEffect(() => {
    if (!s) { before.current = null; return }
    const b = before.current, t = s.toast
    before.current = { cash: s.cash, level: s.level, gold: s.gold, health: s.health, toast: t?.id }
    if (!b || !t || t.id === b.toast) return
    const got = s.cash - b.cash, gold = s.gold - b.gold, text = t.text || ''
    const big = t.spin?.mult >= 4
    if (got > 0 && t.kind !== 'info') { fx('text', { text: `+${money(got)}`, big }); fx('coins', { n: big ? 46 : Math.min(22, 7 + Math.floor(Math.log10(got + 1) * 2)) }) }
    if (gold > 0) fx('text', { text: `+${gold} Gold`, color: '#FCD34D', y: pointer.y - 34 })
    if (s.level > b.level) { fx('rays', {}); fx('confetti', { n: 70 }); fx('text', { text: `LEVEL ${s.level}`, color: '#FCD34D', big: true, x: innerWidth / 2, y: innerHeight * 0.42 }) }
    if (/CRITICAL|PAYBACK|REVENGE/.test(text)) { fx('slash'); fx('sparks', { n: 30, color: '#FCA5A5' }); fx('shake', { power: 9 }) } else if (/beat |hit |push/i.test(text) && t.kind === 'win') { fx('sparks'); fx('shake', { power: 4 }) }
    if (t.kind === 'error' && s.health < b.health) { fx('flash', { color: '#B91C1C', a: 0.4 }); fx('shake', { power: 7 }) }
    if (t.fx === 'defend') { fx('sparks', { n: 26 }); fx('shake', { power: 5 }) }
    if (t.fx === 'freed') { fx('explode', { size: 1.2 }); fx('text', { text: 'TAKEN BACK!', color: '#FDE68A', big: true, x: innerWidth / 2, y: innerHeight * 0.4 }); fx('shake', { power: 10 }) }
    if (t.fx === 'wave' || t.fx === 'boss') { fx('flash', { a: 0.35 }); fx('shake', { power: 14 }); fx('explode'); fx('text', { text: t.fx === 'boss' ? 'THE BOSS IS HERE' : 'NEXT WAVE', color: '#FCA5A5', big: true, x: innerWidth / 2, y: innerHeight * 0.38 }) }
    if (t.fx === 'look') { fx('rays', {}); fx('sparks', { n: 34 }) }
    if (t.fx === 'room') { fx('rays', {}); fx('confetti', { n: 110 }) }
    if (t.fx === 'saved') { fx('rays', {}); fx('confetti', { n: 160 }); fx('text', { text: 'CITY SAVED!', color: '#FCD34D', big: true, x: innerWidth / 2, y: innerHeight * 0.38 }) }
  }, [s])
}

/** Blackout weekend: the screen is dim except around your finger or mouse. */
export function Flashlight() {
  const ref = useRef(null)
  useEffect(() => {
    const move = (e) => { ref.current?.style.setProperty('--mx', `${e.clientX}px`); ref.current?.style.setProperty('--my', `${e.clientY}px`) }
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', move, { passive: true })
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerdown', move) }
  }, [])
  return <div ref={ref} aria-hidden="true" className="flashlight pointer-events-none fixed inset-0 z-[45]" />
}

const Symbol = ({ id }) => ({ cherry: <Cherry size={34} color="#EF4444" />, dice: <Dices size={34} color="#38BDF8" />, ace: <Spade size={34} color="#1C1917" fill="#1C1917" />, bar: <b className="text-xl font-extrabold text-stone-900">BAR</b>, seven: <b className="font-display text-4xl font-extrabold text-red-600">7</b> })[id]
const STRIP = ['dice', 'ace', 'seven', 'cherry', 'bar', 'dice', 'cherry', 'ace', 'seven', 'bar']
/** Jackpot weekend: the reels that spin after every job. */
export function Reels({ toast }) {
  const [spin, setSpin] = useState(null)
  useEffect(() => {
    if (!toast?.spin) return undefined
    setSpin({ ...toast.spin, key: toast.id })
    const big = toast.spin.mult >= 4
    const a = setTimeout(() => { if (toast.spin.mult > 1) play('ding'); if (big) { fx('flash', { color: '#FDE68A', a: 0.45 }); fx('coins', { n: 70, x: innerWidth / 2, y: innerHeight / 2 }); fx('rays', {}); fx('shake', { power: 10 }) } }, 950)
    const b = setTimeout(() => setSpin(null), big ? 3600 : 1900)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [toast?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!spin) return null
  return (
    <div key={spin.key} className="pointer-events-none fixed inset-x-0 bottom-36 z-[59] flex justify-center md:bottom-24" role="status">
      <div className="slot animate-pop rounded-xl p-2 text-center">
        <div className="flex gap-1.5">{spin.reels.map((id, i) => (
          <div key={i} className="h-16 w-16 overflow-hidden rounded bg-gradient-to-b from-stone-300 via-white to-stone-300">
            <div className="slot-strip" style={{ animationDuration: `${0.5 + i * 0.2}s` }}>{[id, ...STRIP].map((x, j) => <div key={j} className="flex h-16 items-center justify-center"><Symbol id={x} /></div>)}</div>
          </div>
        ))}</div>
        <div className={`slot-pay font-display font-extrabold ${spin.mult >= 4 ? 'text-3xl' : 'text-lg'}`}>{spin.id === 'jackpot' ? 'JACKPOT x10!' : spin.mult > 1 ? `x${spin.mult}` : 'No luck'}</div>
      </div>
    </div>
  )
}

/** The invaders jump you: a choice against the clock. */
export function Ambush({ s, theme, run }) {
  const [now, setNow] = useState(Date.now())
  const id = s.ambush?.until
  useEffect(() => { if (!id) return undefined; play('ambush'); fx('shake', { power: 12 }); fx('flash', { color: '#B91C1C', a: 0.45 }); const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [id])
  if (!s.ambush || now > id) return null
  const inv = INVASIONS.find((x) => x.id === theme)
  const left = Math.min(AMBUSH.seconds, Math.ceil((id - now) / 1000))
  const go = (c) => run(answerAmbush, c)
  return (
    <div className="fixed inset-0 z-[56] flex items-end justify-center bg-black/75 p-3 sm:items-center" role="alertdialog" aria-label="Ambush">
      <div className="ambush w-full max-w-md overflow-hidden rounded-xl border-2 border-red-600 bg-panel">
        <div className="hazard px-4 py-2 font-display text-2xl font-extrabold uppercase text-white">Ambush!</div>
        <div className="p-4">
          <div className="flex items-center gap-3">{inv && <img src={invasionPortrait(inv)} alt="" className="h-16 w-16 rounded border border-red-600 object-cover" />}<p className="text-[15px] text-stone-100">{s.ambush.line}</p></div>
          <div className="mt-3 h-2 overflow-hidden rounded bg-black"><div className="h-full bg-red-600 transition-[width] duration-300" style={{ width: `${(left / AMBUSH.seconds) * 100}%` }} /></div>
          <div className="mt-1 text-[11px] text-stone-400">{left} seconds to decide. Do nothing and they empty your pockets.</div>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button className="classic-btn flex-col py-3" style={{ '--accent': '#EF4444' }} onClick={() => go('fight')}><Swords size={20} /> Fight</button>
            <button className="classic-btn classic-btn-gold flex-col py-3" onClick={() => go('pay')}><Banknote size={20} /> Pay {money(ambushPrice(s))}</button>
            <button className="classic-btn-dark flex-col py-3" onClick={() => go('run')}><Footprints size={20} /> Run</button>
          </div>
        </div>
      </div>
    </div>
  )
}
