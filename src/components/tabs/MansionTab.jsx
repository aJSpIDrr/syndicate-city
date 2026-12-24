import { useEffect, useRef, useState } from 'react'
import { Check, Coins, Lock, PartyPopper } from 'lucide-react'
import { MANSION_ROOMS, MANSION_PIECES, PARTY } from '../../data/mansion'
import { buyMansion, throwParty, partyReady, partyReward, partyWait, piecesOwned, roomDone, roomsDone } from '../../game/mansion'
import { money } from '../../game/engine'
import { mansionUrl } from '../../assetMap'
import { fx } from '../../fx/fx'
import { Section, Bar, Stat } from '../ui'
import { fmtLeft } from './PerksTab'

export default function MansionTab({ s, run }) {
  const [party, setParty] = useState(null) // the message shown over the fireworks
  const have = piecesOwned(s), ready = partyReady(s), wait = partyWait(s), reward = partyReward(s)
  const last = useRef(s.toast?.id)
  useEffect(() => {
    if (!s.toast || s.toast.id === last.current) return
    last.current = s.toast.id
    if (s.toast.fx === 'party') setParty(s.toast.text)
  }, [s.toast])
  return (
    <div className="space-y-3">
      <Section flush>
        <div className="relative overflow-hidden">
          <img src={mansionUrl('party')} alt="Your mansion at night" className="block h-44 w-full object-cover object-[50%_60%] sm:h-60" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
            <h2 className="h-title text-2xl sm:text-3xl">{s.bossName}'s Mansion</h2>
            <p className="text-[12px] text-stone-300">Fill seven rooms with the finest things money can't quite explain. Every finished room gives a bonus that lasts forever.</p>
          </div>
        </div>
        <div className="grid gap-3 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <div className="grid grid-cols-2 gap-2">
            <Stat label="Pieces" value={`${have}/${MANSION_PIECES.length}`} />
            <Stat label="Rooms finished" value={`${roomsDone(s)}/${MANSION_ROOMS.length}`} color="#D4AF37" />
          </div>
          <div className="text-center sm:w-64">
            <button className="classic-btn classic-btn-gold w-full py-2.5" disabled={!ready} onClick={() => run(throwParty)}>
              <PartyPopper size={15} /> {have < PARTY.pieces ? `Party at ${PARTY.pieces} pieces` : wait ? `Next party in ${fmtLeft(wait)}` : 'Throw a party'}
            </button>
            <p className="mt-1 text-[11px] text-stone-400">{have < PARTY.pieces ? 'Once a day your guests leave cash for every piece on show, and Gold for every finished room.' : `Guests bring ${money(reward.cash)}${reward.gold ? ` and ${reward.gold} Gold` : ''}`}</p>
          </div>
        </div>
      </Section>

      {MANSION_ROOMS.map((room) => {
        const n = room.pieces.filter((p) => s.mansion[p.id]).length
        const done = roomDone(s, room), locked = s.level < room.level
        return (
          <Section key={room.id} title={<span className="flex items-center gap-1.5">{done && <Check size={14} className="text-green-400" />}{locked && <Lock size={13} />}{room.name}</span>}
            right={<span className={`text-[11px] font-bold ${done ? 'text-gold' : 'text-stone-400'}`}>{locked ? `Opens at Level ${room.level} · ` : ''}{room.bonusText}</span>}>
            <div className="mb-3"><Bar value={n} max={room.pieces.length} color={done ? '#D4AF37' : 'var(--accent)'} /></div>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
              {room.pieces.map((p) => {
                const mine = !!s.mansion[p.id]
                const poor = p.gold ? s.gold < p.gold : s.cash < p.cash
                return (
                  <div key={p.id} className={`flex flex-col overflow-hidden rounded border-2 bg-black/40 ${mine ? 'mansion-owned border-gold/70' : 'border-[#2A2E35]'}`}>
                    <img src={mansionUrl(p.id)} alt="" loading="lazy" className="block aspect-[3/2] w-full object-cover" style={mine ? undefined : { filter: locked ? 'grayscale(1) brightness(.35)' : 'grayscale(.7) brightness(.6)' }} />
                    <div className="flex flex-1 flex-col p-2">
                      <div className="text-[12px] font-bold leading-tight text-stone-100">{p.name}</div>
                      <div className="mt-0.5 flex-1 text-[11px] italic leading-snug text-stone-400">{p.text}</div>
                      {mine ? <div className="mt-2 text-[11px] font-bold text-gold">On show</div> : (
                        <button className={`mt-2 w-full ${p.gold ? 'classic-btn classic-btn-gold' : 'classic-btn'}`} disabled={locked || poor} onClick={() => run(buyMansion, p.id)}>
                          {locked ? <><Lock size={11} /> Lv {room.level}</> : p.gold ? <>{p.gold} <Coins size={12} /></> : money(p.cash)}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </Section>
        )
      })}
      {party && <Party text={party} onClose={() => setParty(null)} />}
    </div>
  )
}

/** The party itself: the mansion full screen, with fireworks, for a few seconds. */
function Party({ text, onClose }) {
  useEffect(() => {
    const COLORS = ['#F472B6', '#FCD34D', '#60A5FA', '#F87171', '#A78BFA', '#34D399']
    let n = 0
    const boom = () => {
      const x = innerWidth * (0.12 + Math.random() * 0.76), y = innerHeight * (0.1 + Math.random() * 0.3)
      fx('sparks', { n: 38, x, y, color: COLORS[n % COLORS.length] })
      if (n % 3 === 0) fx('coins', { n: 10, x, y })
      if (n === 1) fx('confetti', { n: 130 })
      if (++n > 14) clearInterval(t)
    }
    const t = setInterval(boom, 330)
    const end = setTimeout(onClose, 7000)
    return () => { clearInterval(t); clearTimeout(end) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div role="dialog" aria-label="Mansion party" className="fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center gap-5 bg-black p-4" onClick={onClose}>
      <img src={mansionUrl('party')} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-xl" />
      <div className="animate-pop relative w-full max-w-xl overflow-hidden rounded-xl border-2 border-gold shadow-[0_0_60px_rgba(212,175,55,.45)]">
        <img src={mansionUrl('party')} alt="" className="cine-zoom block w-full" />
      </div>
      <div className="animate-pop relative max-w-lg rounded-xl bg-black/70 p-4 text-center">
        <h2 className="gold-shine font-display text-4xl font-bold">What a night!</h2>
        <p className="mt-2 text-stone-100">{text.replace(/^What a party! /, '')}</p>
        <button className="classic-btn classic-btn-gold mt-4 px-6 py-2" onClick={onClose}>Good night</button>
      </div>
    </div>
  )
}
