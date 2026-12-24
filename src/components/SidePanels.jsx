import { useCallback, useEffect, useState } from 'react'
import { Zap, Grab, Skull, Swords, Flame, Landmark, Building2, Home, Map, Gift, Target, Timer, ScrollText, ChevronRight, Check, Crosshair, Cross } from 'lucide-react'
import { WORLD } from '../data/content'
import {
  doJob, doJobRepeat, attackBoss, attackRival, attackWorld, worldTemplate, worldTotals, deposit, healAtDoctor, collectIncome, periodEnds,
  money, fmt, HOSPITAL_THRESHOLD,
} from '../game/engine'
import { collectSafe, collectTurf } from '../game/hq'
import { currentEvent, eventEnds } from '../game/events'
import { invasionAt } from '../game/invasion'
import { piecesOwned, partyWait } from '../game/mansion'
import { PARTY } from '../data/mansion'
import { bestJobs, bestRival, readyNow, nextGoals, openBoss, fullIn } from '../game/sides'
import { odds } from './tabs/FightClubTab'
import { fmtLeft } from './tabs/PerksTab'
import { Section, Bar } from './ui'

const fits = () => (window.innerWidth >= 1500 ? 2 : window.innerWidth >= 1280 ? 1 : 0) // same widths as .page-sides in index.css
export function useSides() {
  const [n, setN] = useState(fits)
  useEffect(() => {
    const on = () => setN(fits())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return n
}

/** Tells the page how tall the header is (alerts come and go), so the panels stay just below it. Returns a ref for the header. */
export function useHeadHeight() {
  const [el, setEl] = useState(null)
  useEffect(() => {
    if (!el) return undefined
    const o = new ResizeObserver(() => document.documentElement.style.setProperty('--head', `${el.offsetHeight}px`))
    o.observe(el)
    return () => o.disconnect()
  }, [el])
  return useCallback((node) => setEl(node), [])
}

export function SidePanels({ count, children, ...p }) {
  return (
    <>
      {count > 0 && (
        <aside className="side space-y-3" aria-label="Quick moves">
          <Moves {...p} />
          {count === 1 && <Ready {...p} />}
          <Money {...p} />
          {count === 1 ? <><Goals {...p} /><Timers {...p} /></> : <News {...p} />}
        </aside>
      )}
      {children}
      {count > 1 && <aside className="side space-y-3" aria-label="Rewards, goals and timers"><Ready {...p} /><Goals {...p} /><Timers {...p} /></aside>}
    </>
  )
}

const Title = ({ icon: Icon, children }) => <span className="flex items-center gap-1.5"><Icon size={14} /> {children}</span>
const RED = { '--accent': '#DC2626' }

function Move({ tag, color = '#A8A29E', name, sub, children }) {
  return (
    <div className="border-b border-[#24272D] px-3 py-2 last:border-b-0">
      <div className="flex items-baseline justify-between gap-2 text-[10px] font-bold uppercase tracking-wide"><span style={{ color }}>{tag}</span><span className="shrink-0 normal-case tracking-normal text-stone-400">{sub}</span></div>
      <div className="mt-1 flex items-center gap-1.5">
        <span className="min-w-0 flex-1 text-[12px] font-bold leading-tight text-stone-100">{name}</span>
        {children}
      </div>
    </div>
  )
}
const Cost = ({ energy, stamina }) => <span className="flex items-center gap-1 normal-case">{stamina && <span className="flex items-center text-orange-300"><Grab size={10} />{stamina}</span>}{energy && <span className="flex items-center text-blue-300"><Zap size={10} />{energy}</span>}</span>

function Moves({ s, d, run }) {
  const hurt = s.health < HOSPITAL_THRESHOLD
  const boss = openBoss(s)
  const foe = bestRival(s, d)
  const o = foe && odds(d.pAtk, foe.rival.def * (1 - d.pen))
  const w = s.level >= WORLD.unlockLevel && s.world && !s.world.defeated && !s.world.escaped ? s.world : null
  const totals = w && worldTotals(w)
  const doctor = s.level * 150
  return (
    <Section flush title={<Title icon={Zap}>Quick Moves</Title>}>
      {s.health < d.maxHealth * 0.5 && (
        <Move tag={hurt ? 'In the hospital' : 'Hurt'} color="#F87171" name="Street Doctor" sub={money(doctor)}>
          <button className="classic-btn" style={RED} disabled={s.cash < doctor} onClick={() => run(healAtDoctor)}><Cross size={12} /> Heal</button>
        </Move>
      )}
      {bestJobs(s).map(({ job, why }) => (
        <Move key={job.id} tag={why.join(' + ')} color="var(--accent)" name={job.name} sub={<Cost energy={job.energy} />}>
          <button className="classic-btn" disabled={s.energy < job.energy} onClick={() => run(doJob, job.id)} aria-label={`Do ${job.name}`}>Do</button>
          <button className="classic-btn-dark" disabled={s.energy < job.energy * 2} onClick={() => run(doJobRepeat, job.id, 5)} title="Repeat up to 5 times" aria-label={`Do ${job.name} up to 5 times`}>x5</button>
        </Move>
      ))}
      {boss && (
        <Move tag={`District boss · ${boss.hp}%`} color="#F87171" name={boss.name} sub={<Cost energy={boss.energy} />}>
          <button className="classic-btn" style={RED} disabled={hurt || s.energy < boss.energy} onClick={() => run(attackBoss, boss.id)}><Skull size={12} /> Hit</button>
        </Move>
      )}
      {w && (
        <Move tag={`World Enemy · ${Math.ceil((totals.left / totals.max) * 100)}%`} color="#F87171" name={worldTemplate(w).name} sub={<Cost energy={WORLD.energy} stamina={WORLD.stamina} />}>
          <button className="classic-btn" style={RED} disabled={hurt || s.stamina < WORLD.stamina || s.energy < WORLD.energy} onClick={() => run(attackWorld)}><Crosshair size={12} /> Hit</button>
        </Move>
      )}
      {foe && (
        <Move tag={<>{foe.revenge ? 'Revenge' : 'Rival'} · <span style={{ color: o.color }}>{o.label}</span></>} name={`${foe.rival.name}, Lv ${foe.rival.level}`} sub={<Cost stamina={1} />}>
          <button className="classic-btn" style={RED} disabled={hurt || s.stamina < 1} onClick={() => run(attackRival, foe.rival.id)}>{foe.revenge ? <Flame size={12} /> : <Swords size={12} />} Fight</button>
        </Move>
      )}
    </Section>
  )
}

function Money({ s, d, run }) {
  const rows = [
    { icon: Landmark, name: 'Cash on you', amount: s.cash, note: `${Math.round(d.bankFee * 100)}% fee`, label: 'Bank it', act: [deposit, s.cash] },
    { icon: Building2, name: 'Properties', amount: s.pendingIncome, act: [collectIncome] },
    { icon: Home, name: 'HQ safe', amount: s.hq?.safe || 0, act: [collectSafe] },
    { icon: Map, name: 'City turf', amount: s.city?.pending || 0, act: [collectTurf] },
  ]
  return (
    <Section flush title={<Title icon={Landmark}>Money</Title>} right={<span className="text-[11px] text-stone-400">Bank {money(s.bank)}</span>}>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center gap-2 border-b border-[#24272D] px-3 py-1.5 last:border-b-0">
          <r.icon size={14} className="shrink-0 text-stone-500" />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="text-[11px] text-stone-400">{r.name}{r.note && <span className="text-stone-500"> · {r.note}</span>}</div>
            <div className="truncate text-[12px] font-bold tabular-nums text-green-400">{money(r.amount)}</div>
          </div>
          <button className="classic-btn-dark" disabled={r.amount < 1} onClick={() => run(...r.act)} aria-label={`${r.label || 'Collect'}: ${r.name}`}>{r.label || 'Collect'}</button>
        </div>
      ))}
    </Section>
  )
}

const SHOWN = 4
function Ready({ s, run, onOpen }) {
  const list = readyNow(s)
  return (
    <Section flush title={<Title icon={Gift}>Ready to Collect</Title>} right={list.length > 0 && <span className="rounded-full bg-gold px-1.5 text-[11px] font-bold text-ink">{list.length}</span>}>
      {list.length === 0 && <p className="flex items-center gap-1.5 px-3 py-2 text-[12px] text-stone-500"><Check size={13} /> All collected. Nice work.</p>}
      {list.slice(0, SHOWN).map((x) => (
        <div key={x.id} className="flex items-center gap-2 border-b border-[#24272D] px-3 py-1.5 last:border-b-0">
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[12px] font-bold text-stone-100">{x.text}</div>
            <div className="truncate text-[11px] text-gold">{x.sub}</div>
          </div>
          {x.act ? <button className="classic-btn classic-btn-gold" onClick={() => run(...x.act)} aria-label={`Collect: ${x.text}`}>Collect</button>
            : <button className="classic-btn-dark" onClick={() => onOpen(x.tab)} aria-label={`Go to: ${x.text}`}>Go <ChevronRight size={12} /></button>}
        </div>
      ))}
      {list.length > SHOWN && <button className="w-full px-3 py-1.5 text-left text-[11px] font-bold text-stone-400 hover:text-white" onClick={() => onOpen('missions')}>and {list.length - SHOWN} more ›</button>}
    </Section>
  )
}

function Goals({ s, onOpen }) {
  return (
    <Section flush title={<Title icon={Target}>Next Goals</Title>}>
      {nextGoals(s).map((g) => (
        <button key={g.id} onClick={() => onOpen(g.tab)} className="block w-full border-b border-[#24272D] px-3 py-1.5 text-left last:border-b-0 hover:bg-white/5">
          <div className="text-[12px] font-bold leading-tight text-stone-100">{g.text}</div>
          <div className="mb-1 text-[11px] leading-tight text-stone-400">{g.sub}</div>
          <Bar value={g.value} max={g.max} color="var(--accent)" height={4} />
        </button>
      ))}
    </Section>
  )
}

function Timers({ s, d, onOpen }) {
  const now = Date.now()
  const at = invasionAt(now)
  const w = s.world
  const full = (m) => { const t = fullIn(s, d, m); return t ? fmtLeft(t * 1000) : 'Full' }
  const party = partyWait(s, now)
  const rows = [
    ['Energy full', full('energy'), 'jobs', '#60A5FA'],
    ['Stamina full', full('stamina'), 'fight', '#FB923C'],
    ['Health full', full('health'), 'fight', '#4ADE80'],
    s.level >= WORLD.unlockLevel && w && [w.defeated || w.escaped ? 'Next World Enemy' : 'World Enemy escapes', fmtLeft((w.defeated || w.escaped ? w.cooldownUntil : w.expiresAt) - now), 'fight'],
    [at.live ? 'Invasion ends' : 'Next invasion', fmtLeft((at.live ? at.ends : at.next.starts) - now), 'invasion'],
    [`${currentEvent(now).name} ends`, fmtLeft(eventEnds(now) - now), 'missions'],
    ['New daily orders', fmtLeft(periodEnds('daily', now) - now), 'missions'],
    piecesOwned(s) >= PARTY.pieces && ['Mansion party', party ? fmtLeft(party) : 'Ready', 'mansion'],
  ].filter(Boolean)
  return (
    <Section flush title={<Title icon={Timer}>Timers</Title>}>
      <div className="py-1">
        {rows.map(([name, left, tab, color]) => (
          <button key={name} onClick={() => onOpen(tab)} className="flex w-full items-center justify-between gap-2 px-3 py-[3px] text-left text-[12px] hover:bg-white/5">
            <span className="truncate text-stone-400">{name}</span>
            <span className="shrink-0 font-bold tabular-nums text-stone-100" style={{ color }}>{left}</span>
          </button>
        ))}
      </div>
    </Section>
  )
}

const KIND = { win: '#4ADE80', loss: '#F87171', level: '#D4AF37' }
function News({ s, onOpen }) {
  if (!s.log.length) return null
  return (
    <Section title={<Title icon={ScrollText}>Latest News</Title>} right={<button className="text-[11px] font-bold text-stone-400 hover:text-white" onClick={() => onOpen('log')}>See all ›</button>}>
      <ul className="space-y-2">
        {s.log.slice(0, 5).map((l) => (
          <li key={l.id} className="border-l-2 pl-2" style={{ borderColor: KIND[l.kind] || '#57534E' }}>
            <div className="line-clamp-2 text-[11px] leading-snug text-stone-300" title={l.text}>{l.text}</div>
            <div className="text-[10px] text-stone-500">{Date.now() - l.t < 60000 ? 'Just now' : `${fmtLeft(Date.now() - l.t)} ago`}</div>
          </li>
        ))}
      </ul>
    </Section>
  )
}
