import { useState } from 'react'
import { getFaction, rankIndexForLevel } from '../data/factions'
import { getLook } from '../data/style'
import { avatarUrl, lookUrl } from '../assetMap'
import Avatar from './Avatar'
import { Modal } from './ui'

/** A boss's card, the way every other player sees it. The portrait stays clear: looks sit below it or on the edge. */
export default function BossCard({ boss }) {
  const f = getFaction(boss.faction)
  const rank = rankIndexForLevel(boss.level)
  const worn = (slot) => boss.wear?.[slot] && getLook(slot, boss.wear[slot])
  const [a, b] = worn('frame')?.edge || [f.accent, `color-mix(in srgb, ${f.accent} 35%, black)`]
  const crown = worn('crown'), badge = worn('badge'), title = worn('plate')
  const url = avatarUrl(boss.faction, rank)
  return (
    <div className={`boss-card mx-auto w-full max-w-[320px] ${boss.aura ? 'aura' : ''}`} style={{ '--edge-a': a, '--edge-b': b, ...(boss.aura && { '--aura': boss.aura.color, '--aura-size': '12px' }) }}>
      <div className="relative overflow-hidden rounded-[9px] bg-[#0E0F12]">
        {url ? <div className="relative"><img src={url} alt="" className="block aspect-square w-full object-cover object-top" /><div className="absolute inset-x-0 -bottom-px h-2/5 bg-gradient-to-t from-[#0E0F12] via-[#0E0F12]/60 to-transparent" /></div> : <div className="flex aspect-square items-center justify-center"><Avatar factionId={boss.faction} rank={rank} size={240} /></div>}
        <div className="relative -mt-12 px-4 pb-4">
          <div className="break-words font-display text-2xl font-bold leading-tight text-white [text-shadow:0_2px_6px_#000]">{boss.tag && <span className="text-gold">[{boss.tag}] </span>}{boss.name}</div>
          <div className="mt-1 text-[13px] font-semibold" style={{ color: `color-mix(in srgb, ${f.accent} 80%, white)` }}>{f.ranks[rank].title}, {f.name}</div>
          <div className="mt-3 flex min-h-[44px] items-center gap-2.5 border-t border-white/10 pt-3">
            {crown && <img src={lookUrl('crown', crown.id)} alt={crown.name} title={crown.name} className="h-8 w-auto" />}
            {badge && <img src={lookUrl('badge', badge.id)} alt={badge.name} title={badge.name} className="h-8 w-auto" />}
            {title && <span className="text-[13px] text-stone-300">{title.name}</span>}
            <div className="ml-auto text-right text-[11px] leading-none text-stone-400"><b className="mb-0.5 block text-xl leading-none text-white">{boss.level}</b>Level</div>
          </div>
        </div>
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
      <Modal open={open} onClose={() => setOpen(false)} title="Boss card"><BossCard boss={boss} /></Modal>
    </>
  )
}
