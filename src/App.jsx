import { useEffect, useState, useRef } from 'react'
import { play, playForToast, setMusic } from './game/sound'
import { useGame } from './game/useGame'
import { getFaction } from './data/factions'
import { markRead, collectionReady, claimableCount } from './game/engine'
import { COLLECTIONS } from './data/content'
import { ASSET_MAP } from './assetMap'
import FactionSelect from './components/FactionSelect'
import Login from './components/Login'
import GiftModal from './components/GiftModal'
import UpdateBanner from './components/UpdateBanner'
import Header from './components/Header'
import { SidePanels, useSides, useHeadHeight } from './components/SidePanels'
import { TABS } from './components/tabs.js'
import { Toast } from './components/ui'
import { PromotionModal, StoreModal, BankModal, LogModal, SettingsModal, DoctorModal, UpdatesModal } from './components/Modals'
import { LATEST_UPDATE } from './data/changelog'
import FamilyTab from './components/tabs/FamilyTab'
import JobsTab from './components/tabs/JobsTab'
import RealEstateTab from './components/tabs/RealEstateTab'
import ArsenalTab from './components/tabs/ArsenalTab'
import FightClubTab from './components/tabs/FightClubTab'
import VaultTab from './components/tabs/VaultTab'
import MissionsTab from './components/tabs/MissionsTab'
import PerksTab from './components/tabs/PerksTab'
import ClanTab from './components/tabs/ClanTab'
import HqTab from './components/tabs/HqTab'
import MansionTab from './components/tabs/MansionTab'
import TurfTab from './components/tabs/TurfTab'
import InvasionTab from './components/tabs/InvasionTab'
import { clanBadge } from './game/clan'
import { partyReady } from './game/mansion'
import { invasionAt, isRush, invasionClaimable, endShootout } from './game/invasion'
import { INVASIONS } from './data/invasions'
import FxLayer from './fx/FxLayer'
import { effectsEnabled, onFx } from './fx/fx'
import Cinematic from './components/Cinematic'
import Shootout from './components/Shootout'
import { useGameFx, Flashlight, Reels, Ambush } from './components/InvasionFx'

const INTRO_KEY = 'syndicate-city-invasion-seen'

const TAB_VIEWS = { family: FamilyTab, jobs: JobsTab, realestate: RealEstateTab, arsenal: ArsenalTab, fight: FightClubTab, vault: VaultTab, missions: MissionsTab, perks: PerksTab, clan: ClanTab, hq: HqTab, mansion: MansionTab, turf: TurfTab, invasion: InvasionTab }

export default function App() {
  const { state: s, derived: d, run, start, reset, restore, setServerState, online, pending, phase, user, auth, logout, retry } = useGame()
  const [tab, showTab] = useState('jobs')
  const setTab = (t) => { if (t !== tab) play('tab'); showTab(t) }
  const [modal, setModal] = useState(null)
  const sides = useSides() // how many side panels fit: 0 on phones and tablets, 1 on small PCs, 2 on wide ones
  const headRef = useHeadHeight()
  // Update history: remember (per browser) the newest update the player has seen
  const SEEN_KEY = 'syndicate-city-seen-update'
  const [seenUpdate, setSeenUpdate] = useState(() => { try { return localStorage.getItem(SEEN_KEY) } catch { return LATEST_UPDATE } })
  const markSeen = () => { setSeenUpdate(LATEST_UPDATE); try { localStorage.setItem(SEEN_KEY, LATEST_UPDATE) } catch { /* ignore */ } }
  useEffect(() => {
    if (!s) return
    if (seenUpdate !== LATEST_UPDATE && !s.promotion) setModal((m) => m || 'updates')
  }, [!!s]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { playForToast(s?.toast) }, [s?.toast?.id]) // eslint-disable-line react-hooks/exhaustive-deps


  // ---- weekend invasion ----
  const at = invasionAt()
  const theme = s && at.live ? at.inv.id : null
  const rush = !!theme && isRush()
  const [film, setFilm] = useState(null) // { id, trailer }
  const [game, setGame] = useState(null) // the shootout on screen
  const [lively, setLively] = useState(effectsEnabled())
  useEffect(() => onFx((k) => k === 'settings' && setLively(effectsEnabled())), [])
  useGameFx(s)
  useEffect(() => { setMusic(film?.id || theme, !!game) }, [film?.id, theme, !!game]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // once per rush, not on every page refresh
    const hour = String(Math.floor(Date.now() / 3600000))
    if (rush && sessionStorage.getItem('rush') !== hour) { sessionStorage.setItem('rush', hour); play('siren') }
  }, [rush])
  const introDue = theme && s.level >= 2 && !modal && !s.promotion && !game
  useEffect(() => { // the opening scene plays once per invasion
    if (!introDue) return
    try { if (localStorage.getItem(INTRO_KEY) === String(at.week)) return; localStorage.setItem(INTRO_KEY, String(at.week)) } catch { return }
    setFilm({ id: theme })
  }, [introDue, theme, at.week])
  const shoot = s?.inv?.shoot
  const firstLoad = useRef(true)
  useEffect(() => { // a paid shootout opens by itself (also after a page refresh, for up to 4 minutes)
    if (!s) return
    const old = firstLoad.current && Date.now() - shoot?.at > 4 * 60000 // later ones are new, whatever this device's clock says
    firstLoad.current = false
    if (shoot && theme && !old) setGame((g) => (g?.at === shoot.at ? g : { ...shoot, wave: s.invasion?.beaten || 0 }))
  }, [!s, shoot?.at, theme]) // eslint-disable-line react-hooks/exhaustive-deps

  if (online && (phase === 'login' || phase === 'addEmail')) return <><UpdateBanner /><Login onAuth={auth} addEmail={phase === 'addEmail'} /></>
  if (online && phase === 'loading') return <div className="flex min-h-full items-center justify-center text-stone-400">Opening the city… (the server may take up to a minute to wake up)</div>
  if (online && phase.startsWith('error:')) return <div className="flex min-h-full flex-col items-center justify-center gap-3 text-stone-300"><p>{phase.slice(6)}</p><button className="classic-btn" onClick={retry}>Try again</button></div>
  if (!s) return <><UpdateBanner /><FactionSelect onStart={(name, id) => { start(name, id); setTab('jobs'); markSeen() }} onRestore={online ? null : restore} /></>

  const f = getFaction(s.factionId)
  const View = TAB_VIEWS[tab]
  const open = (m) => {
    if (TAB_VIEWS[m]) { setTab(m); return }
    if (m === 'log') run(markRead)
    setModal(m)
  }
  const close = () => { if (modal === 'updates') markSeen(); setModal(null) }
  const badges = {
    family: s.skillPoints,
    realestate: s.pendingIncome >= 1 && d.grossIncome > 0 && s.pendingIncome >= d.grossIncome * 0.5 ? 1 : 0,
    vault: COLLECTIONS.filter((c) => collectionReady(s, c)).length,
    missions: claimableCount(s),
    clan: clanBadge(s),
    mansion: partyReady(s) ? 1 : 0,
    invasion: (theme ? 1 : 0) + invasionClaimable(s),
    fight: s.world && !s.world.defeated && !s.world.escaped ? 1 : 0,
  }

  return (
    <div className={`min-h-full pb-10 ${theme ? `inv-${theme}` : ''} ${lively ? '' : 'calm'}`} style={{
      '--accent': f.accent, '--deep': f.deep,
      ...(ASSET_MAP.pageBackgrounds[s.factionId] && {
        backgroundImage: `linear-gradient(rgba(10,11,13,.82), rgba(10,11,13,.9)), url(${ASSET_MAP.pageBackgrounds[s.factionId]})`,
        backgroundSize: 'cover', backgroundAttachment: 'fixed', backgroundPosition: 'center',
      }),
      ...(theme && {
        backgroundImage: `linear-gradient(color-mix(in srgb, ${at.inv.dark} 72%, transparent), rgba(8,8,10,.9)), url(${ASSET_MAP.invasions[theme]?.scene || ASSET_MAP.districts[at.inv.place]})`,
        backgroundSize: 'cover', backgroundAttachment: 'fixed', backgroundPosition: 'center',
      }),
    }}>
      {pending && <div className="loading-bar" role="status" aria-label="Working" />}
      <Header headRef={headRef} s={s} d={d} tab={tab} setTab={setTab} onOpen={open} badges={badges} newUpdate={seenUpdate !== LATEST_UPDATE} online={online} />
      <div className="page-sides wide mx-auto">
        <SidePanels count={sides} s={s} d={d} run={run} onOpen={open}>
          <main id="stage" className="mx-auto w-full max-w-[1000px] px-2 pt-3 sm:px-3 xl:px-0">
            <h1 className="mb-2 font-display text-xl font-bold uppercase tracking-wider text-stone-100">{TABS.find((t) => t.id === tab).label}</h1>
            <View s={s} d={d} run={run} onTrailer={(id, replay) => setFilm({ id, trailer: !replay })} />
          </main>
        </SidePanels>
      </div>

      <PromotionModal s={s} run={run} />
      <StoreModal open={modal === 'store'} onClose={close} s={s} run={run} />
      <BankModal open={modal === 'bank'} onClose={close} s={s} d={d} run={run} />
      <DoctorModal open={modal === 'doctor'} onClose={close} s={s} d={d} run={run} />
      <LogModal open={modal === 'log'} onClose={close} s={s} />
      <UpdatesModal open={modal === 'updates'} onClose={close} />
      {online && <GiftModal open={modal === 'gift'} onClose={close} s={s} onState={setServerState} />}
      <SettingsModal open={modal === 'settings'} onClose={close} s={s} onUpdates={() => setModal('updates')} onReset={() => { close(); reset() }} onRestore={(code) => { restore(code); close() }} online={online} user={user} onLogout={() => { close(); logout() }} />
      {theme === 'blackout' && !game && <Flashlight />}
      {!game && <FxLayer theme={film?.id || theme} rush={rush} />}
      <Reels toast={s.toast} />
      {!game && !film && <Ambush s={s} theme={theme} run={run} />}
      {film && <Film key={film.id} film={film} at={at} onClose={() => setFilm(null)} onDefend={() => { setFilm(null); setTab('invasion') }} />}
      {game && <Shootout key={game.at} theme={theme || at.inv?.id || 'whiteout'} front={game.front} wave={game.wave} onDone={(hits, hurt) => run(endShootout, hits, hurt)} onClose={() => setGame(null)} />}
      <Toast toast={s.toast?.fx === 'party' ? null : s.toast} />
      <UpdateBanner />
    </div>
  )
}

function Film({ film, at, onClose, onDefend }) {
  const inv = INVASIONS.find((x) => x.id === film.id)
  const live = at.live && at.inv.id === film.id
  const day = (t) => new Date(t).toLocaleString(undefined, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
  const when = live ? `They leave ${day(at.ends)}` : at.next.inv.id === film.id ? `They arrive ${day(at.next.starts)}` : 'Coming on another weekend'
  return <Cinematic inv={inv} trailer={film.trailer && !live} when={when} onClose={onClose} onDefend={onDefend} />
}
