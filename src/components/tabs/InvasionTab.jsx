import { useEffect, useState } from 'react'
import { Crosshair, Zap, Hand, ShieldCheck, Flame, Clapperboard, Coins, Check, Trophy, Users } from 'lucide-react'
import { FRONTS, LOST_AT, DEFENSE, WAVE_NAMES, DEFENDER_GOALS, REPEAT_GOLD, INVASIONS } from '../../data/invasions'
import { invasionAt, isRush, frontControl, citySaved, myInvasion, defendFront, startShootout, claimDefender, claimInvasion, invasionPrize } from '../../game/invasion'
import { getItem } from '../../data/content'
import { getFaction } from '../../data/factions'
import { fmt, money, HOSPITAL_THRESHOLD } from '../../game/engine'
import { ASSET_MAP, invasionPortrait } from '../../assetMap'
import { Section, Bar, ItemArt } from '../ui'

export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), p = (n) => String(n).padStart(2, '0')
  const d = Math.floor(s / 86400)
  return `${d ? `${d}d ` : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`
}
const day = (t) => new Date(t).toLocaleString(undefined, { weekday: 'long', hour: 'numeric', minute: '2-digit' })

export default function InvasionTab({ s, run, onTrailer }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id) }, [])
  const at = invasionAt(now)
  const showCity = at.inv && s.invasion?.week === at.week && (at.live || invasionPrize(s) || myInvasion(s).points > 0)
  return (
    <div className="space-y-3">
      {at.live ? <Live s={s} run={run} at={at} now={now} onTrailer={onTrailer} /> : <Coming at={at} now={now} onTrailer={onTrailer} />}
      {showCity && <Rewards s={s} run={run} at={at} />}
      {at.live && <Defenders s={s} />}
      <Section title="Who's Coming to Town">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {INVASIONS.map((x) => (
            <button key={x.id} className="overflow-hidden rounded-lg border-2 bg-black/40 text-left transition hover:brightness-125" style={{ borderColor: at.live && at.inv.id === x.id ? x.color : '#2A2E35' }} onClick={() => onTrailer(x.id)}>
              <div className="relative h-28"><img src={invasionPortrait(x)} alt="" className="h-full w-full object-cover object-top" /><div className="absolute inset-0" style={{ background: `linear-gradient(transparent 30%, ${x.dark})` }} /><div className="absolute bottom-1 left-2 font-display text-lg font-extrabold uppercase" style={{ color: x.color }}>{x.title}</div></div>
              <div className="p-2"><div className="text-[12px] font-bold text-stone-100">{x.gang}</div><div className="mt-0.5 flex items-center gap-1 text-[11px] text-stone-400"><Clapperboard size={11} /> Watch the trailer</div></div>
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}

function Coming({ at, now, onTrailer }) {
  const n = at.next.inv
  return (
    <div className="relative overflow-hidden rounded-lg border-2" style={{ borderColor: n.color, background: n.dark }}>
      <img src={ASSET_MAP.districts[n.place]} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />
      <div className="relative px-4 py-8 text-center">
        <div className="text-[12px] font-bold uppercase tracking-[.25em] text-stone-300">The city is quiet. For now.</div>
        <div className="mt-2 font-display text-3xl font-extrabold uppercase sm:text-5xl" style={{ color: n.color }}>{n.title}</div>
        <div className="mt-1 text-[14px] text-stone-200">{n.gang} from {n.home} arrive {day(at.next.starts)}</div>
        <div className="mt-4 font-display text-4xl font-extrabold tabular-nums text-white sm:text-5xl">{clock(at.next.starts - now)}</div>
        <button className="classic-btn mt-5 px-6 py-2.5" style={{ '--accent': n.color }} onClick={() => onTrailer(n.id)}><Clapperboard size={14} /> Watch the trailer</button>
      </div>
    </div>
  )
}

function Live({ s, run, at, now, onTrailer }) {
  const { inv } = at
  const city = s.invasion?.week === at.week ? s.invasion : null
  if (!city) return <p className="text-stone-400">Getting word from the streets…</p>
  const rush = isRush(now), saved = citySaved(city)
  const hurt = s.health < HOSPITAL_THRESHOLD
  const wave = WAVE_NAMES[city.beaten] || `Stragglers, wave ${city.beaten - 2}`
  const c = DEFENSE.shootout, q = DEFENSE.quick
  return (
    <>
      <div className={`invader relative overflow-hidden rounded-lg border-2 ${rush ? 'invader-rush' : ''}`} style={{ borderColor: inv.color, background: inv.dark, '--c': inv.color }}>
        <img src={ASSET_MAP.invasions?.[inv.id]?.scene || ASSET_MAP.districts[inv.place]} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="relative flex flex-wrap items-center gap-4 p-4">
          <img src={invasionPortrait(inv)} alt="" className="h-24 w-24 shrink-0 rounded-lg border-2 object-cover sm:h-32 sm:w-32" style={{ borderColor: inv.color }} />
          <div className="min-w-0 flex-1">
            <div className="font-display text-3xl font-extrabold uppercase leading-none sm:text-5xl" style={{ color: inv.color }}>{inv.title}</div>
            <div className="mt-1 text-[14px] font-bold text-stone-100">{inv.leader} and {inv.gang}</div>
            <div className="mt-1 text-[13px] tabular-nums text-stone-300">They leave in <b className="text-white">{clock(at.ends - now)}</b></div>
          </div>
          <div className="w-full">
            <div className="flex items-end justify-between text-[13px]"><b className="text-white">{saved ? 'City saved! ' : ''}{wave}</b><span className="tabular-nums text-stone-300">{Math.ceil((city.hp / city.max) * 100)}%</span></div>
            <div className="mt-1 h-5 overflow-hidden rounded border border-black bg-black/70"><div className="invader-bar h-full transition-[width] duration-700" style={{ width: `${(city.hp / city.max) * 100}%` }} /></div>
            <div className="mt-2 flex gap-1.5">{WAVE_NAMES.map((n, i) => <span key={n} className={`flex flex-1 items-center justify-center gap-1 rounded py-1 text-center text-[11px] font-bold ${i < city.beaten ? 'bg-green-900/70 text-green-300' : i === city.beaten ? 'bg-white/20 text-white' : 'bg-black/50 text-stone-500'}`}>{i < city.beaten && <Check size={11} />}{n}</span>)}</div>
          </div>
        </div>
        <div className="relative px-4 py-2 text-[13px] font-bold" style={{ background: rush ? inv.color : 'rgba(0,0,0,.6)', color: rush ? '#0C0A09' : '#D6D3D1' }}>
          {rush ? <span className="flex items-center gap-2"><Flame size={16} /> {inv.rush.toUpperCase()}! Every hit counts double for {clock(DEFENSE.rushMinutes * 60000 - (now % 3600000)).slice(3)}</span> : `Next ${inv.rush} in ${clock(3600000 - (now % 3600000)).slice(3)}. Hits count double.`}
        </div>
      </div>

      {hurt && <div className="rounded border border-red-600 bg-red-950/60 p-3 text-[13px] text-red-200">You are too injured to defend. Press Heal next to your Health.</div>}

      <Section title="Places Under Attack" right={<span className="text-[11px] text-stone-400">At {LOST_AT}% a place falls, and everyone pays for it</span>}>
        <div className="grid gap-2 sm:grid-cols-2">
          {FRONTS.map((f) => {
            const v = Math.round(frontControl(city, f.id, now)), lost = v >= LOST_AT && !saved
            return (
              <div key={f.id} className={`relative overflow-hidden rounded-lg border-2 ${lost ? 'front-lost border-red-700' : 'border-[#2A2E35]'}`}>
                <img src={ASSET_MAP.districts[f.place]} alt="" className={`absolute inset-0 h-full w-full object-cover ${lost ? 'opacity-40' : 'opacity-55'}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/70 to-black/20" />
                {lost && <div className="front-fire absolute inset-x-0 bottom-0 h-full" aria-hidden="true" />}
                <div className="relative p-3">
                  <div className="flex items-center justify-between"><span className="font-display text-lg font-bold text-white">{f.name}</span>{v === 0 ? <ShieldCheck size={18} className="text-green-400" /> : <span className={`text-lg font-extrabold tabular-nums ${lost ? 'text-red-400' : 'text-stone-200'}`}>{v}%</span>}</div>
                  <div className={`mb-6 text-[12px] font-bold ${lost ? 'text-red-300' : 'text-stone-300'}`}>{lost ? `Fallen: ${f.lostText}` : v === 0 ? 'Secure' : `Under attack. If it falls: ${f.lostText.toLowerCase()}`}</div>
                  <div className="h-2 overflow-hidden rounded bg-green-700"><div className="h-full bg-red-600 transition-[width] duration-700" style={{ width: `${v}%` }} /></div>
                  <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-2 whitespace-nowrap">
                    <button className="classic-btn py-2.5" style={{ '--accent': '#EF4444' }} disabled={hurt || s.energy < c.energy || s.stamina < c.stamina} onClick={() => run(startShootout, f.id)}><Crosshair size={14} /> Shootout · {c.energy}<Zap size={11} />{c.stamina}<Hand size={11} /></button>
                    <button className="classic-btn-dark" disabled={hurt || s.energy < q.energy} onClick={() => run(defendFront, f.id)}><span className="hidden sm:inline">Send</span> crew · {q.energy}<Zap size={11} /></button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        <p className="mt-2 text-[11px] text-stone-500">A shootout is played live for {c.secs} seconds and does up to {Math.round((c.units + c.bonusUnits) / q.units)} times as much as sending your crew. Beat three waves to save the city.</p>
      </Section>

      <Section title="House Rules This Weekend" right={<button className="classic-btn-dark" onClick={() => onTrailer(inv.id, true)}><Clapperboard size={12} /> Replay intro</button>}>
        <ul className="grid gap-1.5 text-[13px] text-stone-200 sm:grid-cols-2">{[...inv.rulesText, 'Invaders can ambush you after a job'].map((t) => <li key={t} className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0" style={{ color: inv.color }} />{t}</li>)}</ul>
      </Section>
    </>
  )
}

function Rewards({ s, run, at }) {
  const mine = myInvasion(s), prize = invasionPrize(s), { inv } = at
  const it = getItem(inv.item), last = DEFENDER_GOALS[DEFENDER_GOALS.length - 1].at
  const v = DEFENSE.victory
  return (
    <>
      {prize && (
        <div className="victory rounded-lg border-2 border-gold p-4 text-center">
          <Trophy size={34} className="mx-auto text-gold" />
          <div className="mt-1 font-display text-2xl font-extrabold text-white">{prize === 'won' ? 'The city is saved!' : `${inv.gang} got away`}</div>
          <p className="text-[13px] text-stone-300">{prize === 'won' ? 'Every boss who fought gets a share.' : 'The city took a beating, but you stood your ground.'}</p>
          <button className="classic-btn classic-btn-gold mt-3 px-6 py-2.5" onClick={() => run(claimInvasion)}><Coins size={14} /> Collect {prize === 'won' ? `${v.gold} Gold and ${money(v.cash * s.level)}` : `${DEFENSE.sacked.gold} Gold`}</button>
        </div>
      )}
      <Section title="Your Defense" right={<b className="tabular-nums" style={{ color: inv.color }}>{fmt(mine.points)} points</b>}>
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1"><Bar value={mine.points} max={last} color={inv.color} height={9} /><div className="mt-1 text-[11px] text-stone-400">{mine.shootouts || 0} shootouts · best score {mine.best || 0}{!prize && !mine.claimed.includes('end') && mine.units < v.minUnits ? ` · reach ${v.minUnits * 10} points to share the victory reward` : ''}</div></div>
          <div className="w-28 shrink-0 text-center"><div className="mx-auto h-16 w-20 rounded border-2 bg-black/40" style={{ borderColor: inv.color }}><ItemArt kind="item" id={it.id} category={it.category} rarity={it.rarity} size={56} /></div><div className="mt-0.5 text-[11px] font-bold leading-tight text-stone-100">{it.name}</div><div className="text-[10px] text-stone-500">{it.atk} Atk / {it.def} Def</div></div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
          {DEFENDER_GOALS.map((g, i) => {
            const done = mine.claimed.includes(i), ready = !done && mine.points >= g.at
            return (
              <div key={g.at} className={`rounded border p-1.5 text-center ${ready ? 'border-gold bg-gold/10' : 'border-[#2A2E35] bg-black/30'} ${done ? 'opacity-55' : ''}`}>
                <div className="text-[11px] font-bold text-stone-300">{fmt(g.at)} pts</div>
                <div className="flex items-center justify-center gap-1 text-[12px] font-bold text-gold"><Coins size={11} /> {g.gold}</div>
                <div className="text-[11px] font-bold text-green-400">{money(g.cash * s.level)}</div>
                {g.item && <div className="text-[10px] text-stone-300">{(s.inventory[it.id] || 0) > 0 ? `+${REPEAT_GOLD} Gold` : '+ weekend item'}</div>}
                <button className="classic-btn classic-btn-gold mt-1 w-full" disabled={!ready} onClick={() => run(claimDefender, i)}>{done ? <Check size={12} /> : 'Claim'}</button>
              </div>
            )
          })}
        </div>
      </Section>
    </>
  )
}

function Defenders({ s }) {
  const top = s.invasion?.top
  if (!s.online || !top) return null
  return (
    <Section title={<span className="flex items-center gap-1.5"><Users size={15} /> Top Defenders</span>} right={<span className="text-[11px] text-stone-400">{s.invasion.defenders} fighting</span>}>
      {top.length === 0 ? <p className="text-[13px] text-stone-400">Nobody has fired a shot yet. Be the first.</p> : top.map((p, i) => (
        <div key={i} className="flex items-center gap-3 px-1 py-1 text-[13px]"><b className={`w-7 ${i < 3 ? 'text-gold' : 'text-stone-500'}`}>#{i + 1}</b><span className="h-2 w-2 rounded-full" style={{ background: getFaction(p.faction).accent }} /><span className="min-w-0 flex-1 truncate text-stone-200">{p.name}</span><span className="tabular-nums text-stone-400">{fmt(p.points)}</span></div>
      ))}
    </Section>
  )
}
