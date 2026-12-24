import { useState, useEffect } from 'react'
import { UserPlus, UserMinus, LogOut, Check, X, Skull, Gift, Zap, MapPin } from 'lucide-react'
import { DISTRICTS } from '../data/content'
import { CLAN, REAL, realSlots, FAMILY_BOSS, FAMILY_BOSSES, CLAN_UPGRADES, TURF } from '../data/clan'
import { clanLevel, pushTurf } from '../game/clan'
import { money, fmt, HOSPITAL_THRESHOLD } from '../game/engine'
import { getFaction } from '../data/factions'
import { api, serverAct } from '../game/online'
import { ASSET_MAP } from '../assetMap'
import { rankIndexForLevel } from '../data/factions'
import { Section, Bar, Stat } from './ui'
import Avatar from './Avatar'
import { BossCardButton } from './BossCard'
import Crest from './Crest'
import { fmtLeft } from './tabs/PerksTab'

const Person = ({ p, children, tag }) => (
  <div className="row">
    <BossCardButton boss={p}><Avatar factionId={p.faction} rank={rankIndexForLevel(p.level)} size={40} wear={p.wear} /></BossCardButton>
    <div className="min-w-0 flex-1">
      <div className="truncate font-bold text-stone-100">{p.name} <span className="text-[11px] font-normal text-pink-300">@{p.username}</span></div>
      <div className="truncate text-[11px] text-stone-400">{tag ? `${tag} · ` : ''}{getFaction(p.faction).name} · Lv {p.level}{p.contributed > 0 && ` · gave ${money(p.contributed)}`}</div>
    </div>
    {children}
  </div>
)

/** Families that real players can ask to join. */
export function JoinFamilies({ s }) {
  const [list, setList] = useState(null)
  const load = () => api('GET', '/api/families').then((r) => setList(r.status === 200 ? r.families : []))
  useEffect(() => { load() }, [])
  const low = s.level < REAL.joinLevel
  const leads = (s.clan?.roster?.length || 0) > 0
  return (
    <Section flush title="Join a Real Player's Family">
      <p className="border-b border-[#24272D] px-3 py-2 text-[11px] text-stone-400">Serve under another boss: share their upgrades, districts, wars and Family bosses. {s.clan ? 'Your own Family goes on hold and comes back if you leave.' : ''}</p>
      {low && <p className="px-3 py-2 text-[12px] text-stone-500">Opens at Level {REAL.joinLevel}.</p>}
      {leads && <p className="px-3 py-2 text-[12px] text-stone-500">You already lead real members, so you can't join another Family.</p>}
      {!list && <p className="px-3 py-2 text-[12px] text-stone-500">Loading…</p>}
      {list?.length === 0 && <p className="px-3 py-2 text-[12px] text-stone-500">No other Families yet. Invite your friends!</p>}
      {list?.map((f) => (
        <div key={f.username} className="row">
          <Crest crest={f.crest} size={36} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-bold text-stone-100">{f.name} <span className="text-[11px] text-gold">[{f.tag}]</span></div>
            <div className="text-[11px] text-stone-400">Boss {f.boss_name} (Lv {f.bossLevel}) · Family level {f.level} · {f.real}/{f.slots} real members</div>
          </div>
          <button className={`shrink-0 ${f.asked ? 'classic-btn-dark' : 'classic-btn'}`} disabled={low || leads || (!f.asked && f.real >= f.slots)} onClick={async () => { await serverAct('/api/family/join', { username: f.username }); load() }}>
            {f.asked ? 'Cancel request' : f.real >= f.slots ? 'Full' : <><UserPlus size={12} /> Ask to join</>}
          </button>
        </div>
      ))}
    </Section>
  )
}

/** For the head of a Family: requests to join, and the real members. */
export function RealMembers({ s }) {
  const c = s.clan
  const roster = c.roster || []
  const [sure, setSure] = useState(null)
  return (
    <>
      {c.requests?.length > 0 && (
        <Section flush title={`Requests to Join (${c.requests.length})`}>
          {c.requests.map((p) => (
            <Person key={p.username} p={p}>
              <button className="classic-btn classic-btn-gold" onClick={() => serverAct('/api/family/answer', { username: p.username, accept: true })}><Check size={12} /> Accept</button>
              <button className="classic-btn-dark" aria-label={`Decline ${p.name}`} onClick={() => serverAct('/api/family/answer', { username: p.username, accept: false })}><X size={12} /></button>
            </Person>
          ))}
        </Section>
      )}
      <Section flush title={`Real Members ${roster.length}/${realSlots(clanLevel(c).level)}`} right={<span className="text-[11px] text-stone-400">+{Math.round(REAL.statPerMember * 100)}% Attack &amp; Defense each</span>}>
        {roster.length === 0 && <p className="px-3 py-3 text-[12px] text-stone-400">No real members yet. Ask friends to open the Family tab and send a request to {c.name}.</p>}
        {roster.map((p) => (
          <Person key={p.username} p={p}>
            <button className="classic-btn-dark shrink-0" onClick={() => { if (sure === p.username) { serverAct('/api/family/remove', { username: p.username }); setSure(null) } else setSure(p.username) }}><UserMinus size={12} /> {sure === p.username ? 'Sure?' : 'Remove'}</button>
          </Person>
        ))}
      </Section>
    </>
  )
}

/** The enemy the whole Family fights together. */
export function FamilyBoss({ s }) {
  const b = s.familyBoss
  const now = Date.now()
  const def = b && FAMILY_BOSSES.find((x) => x.id === b.boss)
  const mine = b?.hits.find((h) => h.me)
  const live = b && !b.defeated && b.ends > now
  const next = b ? b.started + FAMILY_BOSS.cooldownHours * 3600000 : 0
  const canClaim = b?.defeated && mine && !mine.claimed && mine.hits >= FAMILY_BOSS.minHits
  const reward = (r) => `${r.gold} Gold, ${money(r.cash * s.level)}`
  const level = s.clan ? clanLevel(s.clan).level : 0
  return (
    <Section title={<span className="flex items-center gap-1.5"><Skull size={15} /> Family Boss</span>} right={live && <span className="text-[11px] text-stone-400">{fmtLeft(b.ends - now)} left</span>}>
      {b && (live || b.defeated) && (
        <div className="grid gap-3 sm:grid-cols-[220px_1fr]">
          <img src={ASSET_MAP.familyBosses[b.boss]} alt={def.name} className={`h-36 w-full rounded border border-black object-cover ${b.defeated ? 'grayscale' : ''}`} />
          <div className="min-w-0">
            <div className="font-display text-lg font-bold text-stone-100">{def.name}{b.defeated && <span className="text-green-400"> · beaten</span>}</div>
            <div className="mb-1 text-[11px] text-stone-400">{def.blurb}</div>
            <Bar value={b.hp} max={b.max} color="#DC2626" height={10} />
            <div className="mt-1 text-[11px] text-stone-400">{fmt(Math.round(b.hp))} / {fmt(Math.round(b.max))} HP · Reward for everyone who hits {FAMILY_BOSS.minHits} times: {reward(def.reward)}</div>
            {live && <button className="classic-btn mt-2" style={{ '--accent': '#DC2626' }} disabled={s.energy < FAMILY_BOSS.energy || s.stamina < FAMILY_BOSS.stamina || s.health < HOSPITAL_THRESHOLD} onClick={() => serverAct('/api/family/boss/hit')}>Attack · {FAMILY_BOSS.energy} <Zap size={11} className="inline" /> + {FAMILY_BOSS.stamina} Stamina</button>}
            {canClaim && <button className="classic-btn classic-btn-gold mt-2" onClick={() => serverAct('/api/family/boss/claim')}><Gift size={12} /> Collect {reward(def.reward)}</button>}
            {b.hits.length > 0 && <div className="mt-2 space-y-0.5">{b.hits.slice(0, 8).map((h, i) => <div key={i} className={`flex justify-between text-[12px] ${h.me ? 'font-bold text-gold' : 'text-stone-300'}`}><span>{i + 1}. {h.name}</span><span>{fmt(Math.round(h.damage))} damage · {h.hits} hits</span></div>)}</div>}
          </div>
        </div>
      )}
      {!live && (s.clan ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {FAMILY_BOSSES.map((x) => (
            <div key={x.id} className="overflow-hidden rounded border border-line bg-black/30">
              <img src={ASSET_MAP.familyBosses[x.id]} alt="" className="h-24 w-full object-cover" />
              <div className="p-2">
                <div className="font-bold text-stone-100">{x.name}</div>
                <div className="text-[11px] text-stone-400">{reward(x.reward)} each</div>
                <button className="classic-btn mt-1.5 w-full" disabled={level < x.familyLevel || s.clan.treasury < x.cost || next > now} onClick={() => serverAct('/api/family/boss/start', { boss: x.id })}>
                  {level < x.familyLevel ? `Family level ${x.familyLevel}` : next > now ? `In ${fmtLeft(next - now)}` : `Call out · ${money(x.cost)}`}
                </button>
              </div>
            </div>
          ))}
          <p className="text-[11px] text-stone-500 sm:col-span-3">Paid from the treasury. The more real members you have, the tougher the boss, and everyone gets the full reward.</p>
        </div>
      ) : <p className="mt-2 text-[12px] text-stone-400">The head of your Family can call out the next boss.</p>)}
    </Section>
  )
}

/** The Family tab for someone who serves in another player's Family. */
export function MemberHome({ s, run }) {
  const m = s.membership
  const [amt, setAmt] = useState('')
  const [sure, setSure] = useState(false)
  const n = Math.min(s.cash, Math.floor(Number(amt) || 0))
  const lv = clanLevel(m)
  const turf = m.turf || {}
  const w = m.war
  const upgrades = CLAN_UPGRADES.filter((u) => m.upgrades[u.id])
  const give = (x) => { serverAct('/api/family/contribute', { amount: x }); setAmt('') }
  return (
    <div className="space-y-3">
      <div className="box flex flex-wrap items-center gap-3 p-3">
        <Crest crest={m.crest} size={64} tag={m.tag} />
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-bold text-stone-100">{m.name} <span className="text-sm text-gold">[{m.tag}]</span></div>
          <div className="text-[12px] text-stone-400">You serve under {m.leader.name} · Family level {lv.level} · Wars {m.warsWon}W–{m.warsLost}L</div>
          {s.clanParked && <div className="text-[11px] text-stone-500">Your own Family, {s.clanParked.name}, is on hold until you leave.</div>}
        </div>
        <button className="classic-btn-dark" onClick={() => (sure ? serverAct('/api/family/leave') : setSure(true))}><LogOut size={12} /> {sure ? 'Yes, leave' : 'Leave Family'}</button>
      </div>
      {w && (
        <Section title={`War: ${m.name} vs ${w.rivalName} [${w.rivalTag}]`} right={<span className="text-[11px] text-stone-400">{fmtLeft(w.endsAt - Date.now())} left</span>}>
          <div className="grid grid-cols-2 gap-2"><Stat label="Us" value={fmt(Math.round(w.us))} color="#4ADE80" /><Stat label="Them" value={fmt(Math.round(w.them))} color="#F87171" /></div>
          <p className="mt-2 text-[11px] text-stone-500">Your fights, jobs and district attacks score for the Family. If you win, you get Gold too.</p>
        </Section>
      )}
      <FamilyBoss s={s} />
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="space-y-3">
          <Section title="Treasury" right={<b className="text-green-400">{money(m.treasury)}</b>}>
            <div className="flex flex-wrap items-center gap-2">
              <input inputMode="numeric" aria-label="Amount to give" value={amt} onChange={(e) => setAmt(e.target.value.replace(/[^0-9]/g, ''))} placeholder="Amount" className="w-32 rounded border border-line bg-black/40 px-2 py-1.5 text-stone-100 outline-none focus:border-gold" />
              <button className="classic-btn" disabled={n <= 0} onClick={() => give(n)}>Give</button>
            </div>
            <p className="mt-1 text-[11px] text-stone-500">Gives the Family 1 XP per {money(CLAN.donationPerXp)}. You can't take it back out.</p>
          </Section>
          <Section flush title="The Family">
            <Person p={m.leader} tag="Head of the Family" />
            {m.roster.map((p) => <Person key={p.username} p={p} />)}
          </Section>
          <Section title="Bonuses You Share">
            <ul className="space-y-1 text-[12px] text-stone-300">
              <li>+{Math.round(Math.min(REAL.maxStat, m.roster.length * REAL.statPerMember) * 100)}% Attack and Defense from {m.roster.length} real {m.roster.length === 1 ? 'member' : 'members'}</li>
              {upgrades.map((u) => <li key={u.id}>{u.name} Lv {m.upgrades[u.id]}: {u.desc}</li>)}
              <li>+{Math.round(TURF.jobCashBonus * 100)}% job cash in districts the Family holds</li>
            </ul>
          </Section>
        </div>
        <Section flush title="Family Feed">
          <ul className="max-h-[520px] overflow-y-auto">
            {m.feed.map((f) => <li key={f.id} className="row"><div className="text-[13px] text-stone-200">{f.name && <b className="text-stone-100">{f.name}: </b>}{f.text}<div className="text-[10px] text-stone-500">{new Date(f.t).toLocaleString()}</div></div></li>)}
          </ul>
        </Section>
      </div>
      <Section flush title="Family Districts">
        {DISTRICTS.map((x) => {
          const t = turf[x.id] || {}
          const locked = s.level < x.level
          return (
            <div key={x.id} className="row">
              <MapPin size={14} className={t.held ? 'text-gold' : 'text-stone-500'} />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-stone-100">{x.name}</div>
                <div className="truncate text-[11px] text-stone-400">{t.held ? `Held by your Family · ${t.strength}%` : `${t.holder || 'Local crew'} · ${t.strength}%`}</div>
              </div>
              <button className="classic-btn w-28 shrink-0" disabled={locked || s.energy < TURF.pushEnergy || (t.held && t.strength >= 100)} onClick={() => run(pushTurf, x.id)}>{locked ? `Lv ${x.level}` : t.held ? (t.strength >= 100 ? 'Secured' : 'Reinforce') : `Attack · ${TURF.pushEnergy}`}</button>
            </div>
          )
        })}
      </Section>
    </div>
  )
}
