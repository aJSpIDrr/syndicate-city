import { useState, useEffect } from 'react'
import { RefreshCw, Swords, Flame, Crosshair, Star } from 'lucide-react'
import { getFaction, rankIndexForLevel } from '../data/factions'
import { PVP, BOUNTY } from '../data/pvp'
import { money, fmt, HOSPITAL_THRESHOLD } from '../game/engine'
import { api, serverAct } from '../game/online'
import Avatar from './Avatar'
import { BossCardButton } from './BossCard'
import { Section, Modal } from './ui'

/** Other players you can fight right now (online only). */
export function RealBosses({ s, d, odds }) {
  const [list, setList] = useState(null)
  const [mark, setMark] = useState(null) // who a bounty is being placed on
  const [busy, setBusy] = useState(false)
  const load = () => api('GET', '/api/fight/targets').then((r) => setList(r.status === 200 ? r.targets : []))
  useEffect(() => { load() }, [])
  const send = async (path, body) => { setBusy(true); const r = await serverAct(path, body); await load(); setBusy(false); return r.status === 200 }
  return (
    <Section flush title="Fight Real Bosses" right={<button className="classic-btn-dark" onClick={load}><RefreshCw size={12} /> Refresh</button>}>
      <p className="border-b border-[#24272D] px-3 py-2 text-[11px] text-stone-400">Real players around your level. 1 Stamina per fight, up to {PVP.perDay} fights per boss a day. You take unbanked cash only, and they get 24 hours to pay you back.</p>
      {!list && <p className="px-3 py-2 text-[12px] text-stone-500">Loading…</p>}
      {list?.length === 0 && <p className="px-3 py-2 text-[12px] text-stone-500">{s.level < PVP.minLevel ? `Real fights open at Level ${PVP.minLevel}.` : 'No real bosses near your level yet. Invite your friends!'}</p>}
      {list?.map((r) => {
        const f = getFaction(r.faction)
        const o = odds(d.pAtk, r.def * (1 - d.pen))
        return (
          <div key={r.username} className="row flex-wrap sm:flex-nowrap" style={r.payback ? { background: 'rgba(150,20,20,.12)' } : undefined}>
            <BossCardButton boss={r}><Avatar factionId={r.faction} rank={r.rank} size={44} aura={r.aura} wear={r.wear} /></BossCardButton>
            <div className="min-w-0 flex-1">
              <div className="truncate font-bold text-stone-100">{r.name} <span className="text-[11px] font-normal text-pink-300">@{r.username}</span></div>
              <div className="truncate text-[11px]" style={{ color: f.accent }}>{f.ranks[r.rank].title} · Lv {r.level}</div>
              <div className="text-[11px] text-stone-400">Crew {r.crew} · Health {r.health}% · <b style={{ color: o.color }}>{o.label}</b></div>
              {r.payback && <div className="text-[11px] font-bold text-red-300">They beat you. +50% XP for payback</div>}
              {r.bounty > 0 && <div className="flex items-center gap-1 text-[11px] font-bold text-gold"><Crosshair size={11} /> Wanted: {money(r.bounty)}</div>}
            </div>
            <div className="flex w-full shrink-0 gap-2 sm:w-auto">
              {r.block !== 'You' && r.block !== 'Your Family' && r.level >= BOUNTY.minLevel && (
                <button className="classic-btn-dark flex-1 sm:flex-none" disabled={busy || s.level < BOUNTY.minLevel} title={s.level < BOUNTY.minLevel ? `From Level ${BOUNTY.minLevel}` : undefined} onClick={() => setMark(r)}><Crosshair size={12} /> Bounty</button>
              )}
              <button className="classic-btn flex-1 sm:w-28 sm:flex-none" style={{ '--accent': '#DC2626' }} disabled={busy || !!r.block || s.stamina < 1 || s.health < HOSPITAL_THRESHOLD} onClick={() => send('/api/fight', { username: r.username })}>
                {r.payback ? <Flame size={12} /> : <Swords size={12} />} {r.block || (r.payback ? 'Payback' : `Fight (${r.left})`)}
              </button>
            </div>
          </div>
        )
      })}
      {mark && <BountyModal s={s} target={mark} onClose={() => setMark(null)} place={(amount) => send('/api/bounty', { username: mark.username, amount })} />}
    </Section>
  )
}

function BountyModal({ s, target, onClose, place }) {
  const min = BOUNTY.minPerLevel * target.level
  const [amt, setAmt] = useState(String(min))
  const n = Math.floor(Number(amt) || 0)
  const total = n + Math.ceil(n * BOUNTY.feePct)
  return (
    <Modal open onClose={onClose} title={`Bounty on ${target.name}`}>
      <p className="text-[13px] text-stone-300">Whoever beats {target.name} next collects the whole amount. The bounty stays until someone claims it, and you can't collect your own. They are told about the bounty, but not who placed it.</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input inputMode="numeric" aria-label="Bounty amount" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9]/g, ''))} className="w-40 rounded border border-line bg-black/40 px-3 py-2 text-stone-100 outline-none focus:border-gold" />
        <button className="classic-btn classic-btn-gold" disabled={n < min || total > s.cash} onClick={async () => { if (await place(n)) onClose() }}>Place for {money(total)}</button>
      </div>
      <p className="mt-2 text-[11px] text-stone-500">Smallest bounty: {money(min)}. The price includes a {Math.round(BOUNTY.feePct * 100)}% fee. You have {money(s.cash)} on hand.</p>
    </Modal>
  )
}

/** Real players ranked by respect (online only). */
export function RealBoard({ respect }) {
  const [b, setB] = useState(null)
  useEffect(() => { api('GET', '/api/leaderboard').then((r) => setB(r.status === 200 ? r : { top: [] })) }, [])
  return (
    <Section title="Top Bosses" right={b?.me && <span className="flex items-center gap-1 text-sm font-bold text-gold"><Star size={14} fill="#D4AF37" /> #{b.me} of {b.total}</span>}>
      {!b && <p className="text-[12px] text-stone-500">Loading…</p>}
      <div className="max-h-96 space-y-1 overflow-y-auto">
        {b?.top.map((p, i) => (
          <div key={p.username} className={`flex items-center gap-3 rounded-md px-2 py-1.5 text-sm ${p.me ? 'bg-white/10 font-bold' : ''}`}>
            <span className={`w-8 text-right tabular-nums ${i < 3 ? 'font-bold text-gold' : 'text-stone-400'}`}>#{i + 1}</span>
            <BossCardButton boss={p}><Avatar factionId={p.faction} rank={rankIndexForLevel(p.level)} size={30} wear={p.wear} /></BossCardButton>
            <span className="min-w-0 flex-1 truncate text-stone-200">{p.tag && <span className="text-gold">[{p.tag}] </span>}{p.name}{p.me && ' (you)'}</span>
            <span className="text-[11px] text-stone-500">Lv {p.level}</span>
            <span className="tabular-nums text-stone-400">{fmt(p.me ? respect : p.respect)}</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-stone-500">Real players, ranked by Respect. Updated every minute.</p>
    </Section>
  )
}
