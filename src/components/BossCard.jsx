import { useState } from 'react'
import { getFaction, rankIndexForLevel } from '../data/factions'
import { getLook } from '../data/style'
import { lookUrl } from '../assetMap'
import Avatar from './Avatar'
import { Modal } from './ui'

/** A boss's poster: portrait, nameplate, banner and backdrop, the way every other player sees it. */
export default function BossCard({ boss }) {
  const f = getFaction(boss.faction)
  const rank = rankIndexForLevel(boss.level)
  const w = boss.wear || {}
  const on = (slot) => (w[slot] && getLook(slot, w[slot]) ? lookUrl(slot, w[slot]) : null)
  const back = on('back'), banner = on('banner'), plate = on('plate')
  return (
    <div className="boss-card mx-auto w-full max-w-[340px]" style={{ '--accent': f.accent, '--deep': f.deep }}>
      {back && <img key={back} src={back} alt="" className="boss-card-back" />}
      {banner && <><img src={banner} alt="" className="boss-card-banner left-[2%]" /><img src={banner} alt="" className="boss-card-banner right-[2%]" /></>}
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black via-black/75 to-transparent" />
      <div className="relative flex flex-col items-center pb-4 pt-12">
        <Avatar factionId={boss.faction} rank={rank} size={150} aura={boss.aura} wear={w} />
        {plate ? <img src={plate} alt={getLook('plate', w.plate).name} className="mt-3 h-[76px] w-auto drop-shadow-[0_3px_6px_rgba(0,0,0,.9)]" /> : <div className="h-4" />}
        <div className="mt-1 max-w-full truncate px-3 font-display text-xl font-bold text-white [text-shadow:0_2px_6px_#000]">{boss.tag && <span className="text-gold">[{boss.tag}] </span>}{boss.name}</div>
        <div className="text-[12px] font-semibold [text-shadow:0_1px_4px_#000]" style={{ color: f.accent }}>{f.ranks[rank].title} · {f.name}</div>
        <div className="text-[11px] font-bold text-stone-300 [text-shadow:0_1px_4px_#000]">LEVEL {boss.level}</div>
      </div>
    </div>
  )
}

/** Wraps a small portrait: tap it to see that boss's full card. */
export function BossCardButton({ boss, children }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="shrink-0" onClick={() => setOpen(true)} aria-label={`Show ${boss.name}'s boss card`}>{children}</button>
      <Modal open={open} onClose={() => setOpen(false)} title={boss.name}><BossCard boss={boss} /></Modal>
    </>
  )
}
