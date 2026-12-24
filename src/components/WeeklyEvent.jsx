import { CalendarClock, Check, Coins } from 'lucide-react'
import { EVENT_GOALS, EVENT_REPEAT_GOLD, ACTIVITY_TEXT } from '../data/events'
import { currentEvent, eventEnds, eventProgress, claimEventGoal } from '../game/events'
import { getItem } from '../data/content'
import { fmt, money } from '../game/engine'
import { fmtLeft } from './tabs/PerksTab'
import { Section, ItemArt, Bar } from './ui'

export default function WeeklyEvent({ s, run }) {
  const e = currentEvent()
  const p = eventProgress(s)
  const prize = getItem(e.item)
  const owned = (s.inventory[e.item] || 0) > 0 || s.hq?.gear?.includes(e.item)
  const last = EVENT_GOALS[EVENT_GOALS.length - 1]
  return (
    <Section title={<span className="flex items-center gap-1.5" style={{ color: e.color }}><CalendarClock size={15} /> Weekly Event · {e.name}</span>}
      right={<span className="text-[11px] text-stone-400">Ends in {fmtLeft(eventEnds() - Date.now())}</span>}>
      <div className="flex gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] italic text-stone-400">{e.blurb}</p>
          <div className="mt-1 text-[13px] font-bold" style={{ color: e.color }}>All week: {e.bonusText}</div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-stone-400">
            {Object.entries(e.points).map(([k, v]) => <span key={k} className={k === e.focus ? 'font-bold text-stone-100' : ''}>{v} {v === 1 ? 'point' : 'points'} {ACTIVITY_TEXT[k]}</span>)}
          </div>
        </div>
        <div className="w-24 shrink-0 text-center">
          <div className="h-16 rounded border-2 bg-black/40" style={{ borderColor: e.color }}><ItemArt kind="item" id={prize.id} category={prize.category} rarity={prize.rarity} size={60} /></div>
          <div className="mt-0.5 text-[11px] font-bold leading-tight text-stone-100">{prize.name}</div>
          <div className="text-[10px] text-stone-500">{owned ? `Owned: +${EVENT_REPEAT_GOLD} Gold instead` : `${prize.atk} Atk / ${prize.def} Def`}</div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2"><Bar value={p.points} max={last.at} color={e.color} height={8} /><span className="shrink-0 text-[12px] font-bold tabular-nums text-stone-200">{fmt(p.points)} pts</span></div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {EVENT_GOALS.map((g, i) => {
          const claimed = p.claimed.includes(i)
          const ready = !claimed && p.points >= g.at
          return (
            <div key={g.at} className={`rounded border p-1.5 text-center ${ready ? 'border-gold bg-gold/10' : 'border-[#2A2E35] bg-black/30'} ${claimed ? 'opacity-55' : ''}`}>
              <div className="text-[11px] font-bold text-stone-300">{fmt(g.at)} pts</div>
              <div className="flex items-center justify-center gap-1 text-[12px] font-bold text-gold"><Coins size={11} /> {g.gold}</div>
              <div className="text-[11px] font-bold text-green-400">{money(g.cash * s.level)}</div>
              {g.item && <div className="text-[10px] text-stone-300">+ event item</div>}
              <button className="classic-btn classic-btn-gold mt-1 w-full" disabled={!ready} onClick={() => run(claimEventGoal, i)}>{claimed ? <Check size={12} /> : 'Claim'}</button>
            </div>
          )
        })}
      </div>
    </Section>
  )
}
