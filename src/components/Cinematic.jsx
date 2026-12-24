import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { ASSET_MAP, invasionPortrait } from '../assetMap'
import { play } from '../game/sound'
import { fx } from '../fx/fx'
import { Modal } from './ui'

const Car = ({ x }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M4 44 L10 28 Q12 24 18 23 L34 10 Q37 8 42 8 L84 8 Q90 8 94 12 L106 24 L122 27 Q128 29 128 35 L128 44 Z" fill="#050505" />
    <path d="M38 23 L46 12 L62 12 L62 23 Z M66 12 L83 12 L93 23 L66 23 Z" fill="#1F2937" />
    <circle cx="30" cy="45" r="10" fill="#0A0A0A" stroke="#44403C" strokeWidth="3" /><circle cx="102" cy="45" r="10" fill="#0A0A0A" stroke="#44403C" strokeWidth="3" />
    <path d="M128 33 L330 8 L330 74 Z" fill="url(#beam)" /><circle cx="126" cy="33" r="4" fill="#FEF9C3" />
  </g>
)

/** The opening scene of an invasion: news flash, convoy, name slam, then the rules. Can be skipped at any time. */
export default function Cinematic({ inv, trailer, when, onClose, onDefend }) {
  // Browsers stay silent until the first tap, so an intro that opens by itself waits for one
  const [stage, setStage] = useState(navigator.userActivation && !navigator.userActivation.hasBeenActive ? -1 : 0)
  const waiting = stage === -1
  useEffect(() => {
    if (waiting) return undefined
    const plan = [
      [0, () => { play('static'); play('siren') }],
      [3000, () => { setStage(1); play('riser'); if (inv.id === 'whiteout') play('wind') }],
      [5900, () => { setStage(2); play('slam'); play('boom'); fx('flash', { a: 0.5 }); fx('shake', { power: 14 }); if (inv.id === 'warzone') [0, 1, 2].forEach(() => fx('explode', { size: 1.4 })); if (inv.id === 'jackpot') fx('coins', { n: 60, x: innerWidth / 2, y: innerHeight * 0.4 }) }],
      [9600, () => setStage(3)],
    ]
    const ids = plan.map(([ms, fn]) => setTimeout(fn, ms))
    return () => ids.forEach(clearTimeout)
  }, [inv.id, waiting])
  if (stage === 3) return <Briefing inv={inv} trailer={trailer} when={when} onClose={onClose} onDefend={onDefend} />
  return (
    <div className="cine fixed inset-0 z-[57] overflow-hidden bg-black" style={{ '--c': inv.color, '--d': inv.dark }} role="dialog" aria-label={`${inv.title}: ${inv.gang}`}>
      {waiting && (
        <button autoFocus className="cine-tv absolute inset-0 flex w-full flex-col items-center justify-center gap-4 text-center" onClick={() => setStage(0)}>
          <span className="cine-live bg-red-600 px-4 py-1.5 text-sm font-extrabold tracking-widest text-white">EMERGENCY BROADCAST</span>
          <span className="font-display text-3xl font-extrabold text-white sm:text-5xl">Something is happening in the city</span>
          <span className="text-[15px] text-stone-300">Tap to watch. Turn your sound on.</span>
        </button>
      )}
      {stage === 0 && (
        <div className="cine-tv absolute inset-0 flex flex-col justify-center">
          <div className="mx-auto w-full max-w-3xl px-5">
            <div className="flex items-center gap-3"><span className="cine-live bg-red-600 px-3 py-1 text-sm font-extrabold tracking-widest text-white">LIVE</span><span className="text-sm font-bold tracking-[.3em] text-stone-300">SYNDICATE CITY NEWS</span></div>
            <div className="mt-4 font-display text-4xl font-extrabold uppercase leading-none text-white sm:text-7xl">Breaking news</div>
            <div className="cine-type mt-5 text-lg font-bold text-stone-200 sm:text-2xl">{inv.news}.</div>
          </div>
          <div className="absolute inset-x-0 bottom-14 overflow-hidden whitespace-nowrap bg-red-700 py-2 text-sm font-bold uppercase text-white"><div className="cine-ticker inline-block">Stay indoors &nbsp;•&nbsp; Police overwhelmed &nbsp;•&nbsp; {inv.gang} seen at the city limits &nbsp;•&nbsp; Bosses told to put old grudges aside &nbsp;•&nbsp; Stay indoors &nbsp;•&nbsp; Police overwhelmed &nbsp;•&nbsp; {inv.gang} seen at the city limits &nbsp;•&nbsp;</div></div>
        </div>
      )}
      {stage >= 1 && (
        <>
          <div className="cine-zoom absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url(${ASSET_MAP.invasions?.[inv.id]?.scene || ASSET_MAP.districts[inv.place]})` }} />
          <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, color-mix(in srgb, var(--d) 70%, transparent), rgba(0,0,0,.45) 45%, #000 96%)` }} />
        </>
      )}
      {stage === 1 && (
        <>
          <svg className="cine-convoy absolute bottom-[12%] left-0 h-[15vh] w-[260vw] sm:w-[150vw]" viewBox="0 0 1500 60" preserveAspectRatio="xMinYMax meet" aria-hidden="true">
            <defs><linearGradient id="beam"><stop offset="0" stopColor="#FEF9C3" stopOpacity=".7" /><stop offset="1" stopColor="#FEF9C3" stopOpacity="0" /></linearGradient></defs>
            {[0, 190, 380, 570, 760].map((x) => <Car key={x} x={x} />)}
          </svg>
          <div className="cine-up absolute inset-x-0 top-[30%] px-5 text-center"><div className="text-sm font-bold tracking-[.35em] text-stone-300 sm:text-lg">FROM {inv.home.toUpperCase()}</div><div className="mt-2 font-display text-3xl font-extrabold text-white sm:text-6xl">{inv.gang}</div></div>
        </>
      )}
      {stage === 2 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-4">
          <div className="cine-slam font-display font-extrabold uppercase leading-none" style={{ color: 'var(--c)' }}>{inv.title}</div>
          <div className="cine-side flex max-w-xl items-center gap-4">
            <img src={invasionPortrait(inv)} alt="" className="h-28 w-28 shrink-0 rounded-lg border-2 object-cover sm:h-36 sm:w-36" style={{ borderColor: 'var(--c)' }} />
            <div><div className="font-display text-xl font-bold text-white sm:text-2xl">{inv.leader}</div><div className="mt-1 text-[15px] italic text-stone-300 sm:text-lg">"{inv.quote}"</div></div>
          </div>
        </div>
      )}
      <button className="absolute bottom-3 right-3 z-10 rounded border border-white/25 bg-black/70 px-4 py-2 text-xs font-bold uppercase text-stone-200" onClick={() => setStage(3)}>Skip</button>
    </div>
  )
}

function Briefing({ inv, trailer, when, onClose, onDefend }) {
  return (
    <Modal open onClose={onClose} title={`${inv.title}: ${inv.gang}`} accent={inv.color} top>
      <div className="flex gap-3">
        <img src={invasionPortrait(inv)} alt="" className="h-24 w-24 shrink-0 rounded-lg border-2 object-cover" style={{ borderColor: inv.color }} />
        <div className="text-[13px] text-stone-300"><b className="text-stone-100">{inv.leader}</b> {trailer ? `is on the way from ${inv.home}.` : `has rolled in from ${inv.home} and is attacking the whole city.`} All bosses defend together.<div className="mt-1 font-bold" style={{ color: inv.color }}>{when}</div></div>
      </div>
      <div className="k mt-4">The rules change</div>
      <ul className="mt-1 space-y-1.5 text-[13px] text-stone-200">
        {[...inv.rulesText, `${inv.rush}: in the first 10 minutes of every hour, your hits count double`].map((t) => <li key={t} className="flex gap-2"><Check size={15} className="mt-0.5 shrink-0" style={{ color: inv.color }} />{t}</li>)}
      </ul>
      <button className="classic-btn mt-5 w-full py-3 text-sm" style={{ '--accent': inv.color }} onClick={trailer ? onClose : onDefend}>{trailer ? 'We\'ll be ready' : 'Defend the city'}</button>
      {!trailer && <button className="mx-auto mt-3 flex items-center gap-1 text-[12px] text-stone-400 hover:text-white" onClick={onClose}><X size={12} /> Not now</button>}
    </Modal>
  )
}
