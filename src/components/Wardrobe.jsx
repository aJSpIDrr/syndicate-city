import { useState } from 'react'
import { Check, Coins, Lock, Shirt } from 'lucide-react'
import { SLOTS, LOOKS, getLook } from '../data/style'
import { ownsLook, looksOwned, buyLook, wearLook } from '../game/style'
import { auraOf } from '../game/sets'
import { lookUrl } from '../assetMap'
import { Section } from './ui'
import BossCard from './BossCard'

/** Try on, buy and wear looks. Trying on is only a preview: nothing is saved until you wear or buy it. */
export default function Wardrobe({ s, run }) {
  const [slot, setSlot] = useState('frame')
  const [tried, setTried] = useState(null) // key of the look being tried on
  const trying = tried && LOOKS.find((l) => l.key === tried)
  const wear = { ...s.wear, ...(trying && { [trying.slot]: trying.id }) }
  const boss = { name: s.bossName, faction: s.factionId, level: s.level, aura: auraOf(s), tag: s.clan?.tag || s.membership?.tag, wear }
  const slotInfo = SLOTS.find((x) => x.id === slot)
  const list = LOOKS.filter((l) => l.slot === slot)
  const wornNow = trying && s.wear?.[trying.slot] === trying.id
  const owned = trying && ownsLook(s, trying)
  return (
    <Section title={<span className="flex items-center gap-1.5"><Shirt size={15} /> Wardrobe</span>} right={<span className="text-[11px] text-stone-400">{looksOwned(s)}/{LOOKS.length} looks</span>}>
      <p className="mb-3 text-[12px] text-stone-400">Set up your boss card. Online, other players see it when they tap your portrait in the Fight Club, on the leaderboard and in your Family. Looks never change your strength. Tap any look to try it on, even one you don't own yet.</p>
      <div className="grid gap-3 md:grid-cols-[300px_1fr]">
        <div>
          <BossCard boss={boss} />
          <div className="mt-2 flex min-h-[44px] items-center gap-2 rounded border border-line bg-black/30 px-3 py-2">
            {trying ? <>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-bold text-stone-100">{trying.name}</div>
                <div className="text-[11px] text-stone-400">{owned ? (wornNow ? 'You are wearing this' : 'Yours') : trying.gold ? `${trying.gold} Gold Bars (you have ${s.gold})` : trying.need}</div>
              </div>
              {owned && !wornNow && <button className="classic-btn shrink-0" onClick={() => run(wearLook, trying.slot, trying.id)}>Wear</button>}
              {wornNow && <button className="classic-btn-dark shrink-0" onClick={() => { setTried(null); run(wearLook, trying.slot, '') }}>Take off</button>}
              {!owned && trying.gold && <button className="classic-btn classic-btn-gold shrink-0" disabled={s.gold < trying.gold} onClick={() => run(buyLook, trying.slot, trying.id)}>Buy {trying.gold} <Coins size={12} /></button>}
              {!owned && !trying.gold && <Lock size={16} className="shrink-0 text-stone-500" />}
            </> : <span className="text-[12px] text-stone-500">This is how others see you.</span>}
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap gap-1">
            {SLOTS.map((x) => <button key={x.id} onClick={() => { setSlot(x.id); setTried(null) }} className={slot === x.id ? 'classic-btn' : 'classic-btn-dark'}>{x.name}</button>)}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {list.map((l) => {
              const mine = ownsLook(s, l), worn = s.wear?.[slot] === l.id
              return (
                <button key={l.key} onClick={() => setTried(l.key)} aria-pressed={tried === l.key}
                  className={`relative rounded border-2 bg-black/40 p-1.5 text-center transition hover:border-gold/60 ${tried === l.key ? 'border-gold' : worn ? 'border-green-500/70' : 'border-[#2A2E35]'}`}>
                  <div className={`flex h-16 items-center justify-center ${mine ? '' : 'opacity-60'}`}><Preview look={l} /></div>
                  <div className="mt-1 truncate text-[11px] font-bold text-stone-200">{l.name}</div>
                  <div className="truncate text-[10px] text-stone-500">{mine ? (worn ? 'Wearing' : 'Yours') : l.gold ? <span className="text-gold">{l.gold} Gold</span> : l.need}</div>
                  {mine ? <Check size={13} className="absolute right-1 top-1 text-green-400" /> : !l.gold && <Lock size={12} className="absolute right-1 top-1 text-stone-500" />}
                </button>
              )
            })}
          </div>
          {s.wear?.[slot] && <button className="mt-2 text-[11px] text-stone-400 underline" onClick={() => { setTried(null); run(wearLook, slot, '') }}>Take off {getLook(slot, s.wear[slot])?.name} ({slotInfo.none.toLowerCase()})</button>}
        </div>
      </div>
    </Section>
  )
}

/** What a look is, at a glance: a strip of metal, a picture, or the title itself. */
function Preview({ look }) {
  if (look.edge) return <span className="h-12 w-12 rounded-lg p-[4px]" style={{ background: `linear-gradient(145deg, ${look.edge[0]}, ${look.edge[1]} 45%, ${look.edge[0]} 60%, ${look.edge[1]})` }}><span className="block h-full w-full rounded-[5px] bg-[#0E0F12]" /></span>
  if (look.slot === 'plate') return <span className="font-display text-lg font-bold leading-tight text-stone-100">{look.name}</span>
  return <img src={lookUrl(look.slot, look.id)} alt="" loading="lazy" className="max-h-full max-w-full object-contain" />
}
