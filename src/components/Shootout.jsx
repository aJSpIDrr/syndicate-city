import { useEffect, useRef, useState } from 'react'
import { Crosshair, HeartCrack, Star, Hand } from 'lucide-react'
import { FRONTS, INVASIONS, DEFENSE } from '../data/invasions'
import { ASSET_MAP } from '../assetMap'
import { play } from '../game/sound'
import { effectsEnabled } from '../fx/fx'
import { drawPerson, PERSON_H } from '../fx/figures'

const SECS = DEFENSE.shootout.secs, MAG = 8
const R = (a, b) => a + Math.random() * (b - a)

/** Where people can appear: a grid of windows, plus cover on the street. */
function layout(w, h) {
  const tall = h > w
  const cols = tall ? 3 : 5, rows = tall ? 3 : 2
  const top = tall ? h * 0.15 : h * 0.13, bottom = tall ? h * 0.7 : h * 0.74
  const cw = Math.min(w * 0.94, 1150) / cols, ch = (bottom - top) / rows
  const x0 = (w - cw * cols) / 2
  const spots = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const ww = Math.min(cw * 0.84, ch * 0.95), wh = ch * 0.84
    spots.push({ kind: 'window', x: x0 + cw * (c + 0.5), y: top + ch * (r + 1) - ch * 0.08, w: ww, h: wh, s: (wh * 0.86) / PERSON_H })
  }
  const n = tall ? 2 : 3
  for (let i = 0; i < n; i++) spots.push({ kind: 'street', x: (w / n) * (i + 0.5), y: h * (tall ? 0.885 : 0.93), w: Math.min(w / n * (tall ? 0.56 : 0.7), 210), h: h * 0.2, s: Math.min(h * (tall ? 0.145 : 0.2), 190) / PERSON_H * 1.12 })
  return spots
}

/**
 * Hold the Line: a 30-second shootout. Tap the invaders before their ring closes; leave bystanders alone.
 * onDone(hits, hurt) is called once when time runs out.
 */
export default function Shootout({ theme, front, wave = 0, onDone, onClose }) {
  const ref = useRef(null)
  const [hud, setHud] = useState({ left: SECS, hits: 0, ammo: MAG, hurt: 0, combo: 0 })
  const [phase, setPhase] = useState('ready') // ready -> play -> over
  const [count, setCount] = useState(3)
  const [result, setResult] = useState(null)
  const api = useRef({})
  const inv = INVASIONS.find((x) => x.id === theme)
  const place = FRONTS.find((f) => f.id === front)
  const cb = useRef(onDone); cb.current = onDone

  useEffect(() => {
    if (phase !== 'ready') return undefined
    play('tick')
    const id = setTimeout(() => (count > 1 ? setCount(count - 1) : (play('slam'), setPhase('play'))), 800)
    return () => clearTimeout(id)
  }, [phase, count])

  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d')
    const lively = effectsEnabled()
    const playing = phase === 'play'
    const bg = new Image(); bg.src = ASSET_MAP.invasions[theme]?.scene || ASSET_MAP.districts[place.place]
    let w = 0, h = 0, spots = [], raf = 0, last = 0, t = 0, nextSpawn = 0.2, bossDue = wave >= 2 ? 13 : 999
    let foes = [], bits = [], shake = 0, red = 0, ammo = MAG, reload = 0, hits = 0, shots = 0, landed = 0, hurt = 0, combo = 0, best = 0, over = false, lastHud = ''
    const aim = { x: innerWidth / 2, y: innerHeight * 0.45 }
    const weather = Array.from({ length: theme === 'whiteout' ? 110 : 50 }, () => ({ x: Math.random(), y: Math.random(), v: R(0.08, 0.3), r: R(1, 4) }))
    const size = () => { const dpr = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); spots = layout(w, h) }
    size()
    const spawn = () => {
      const free = spots.map((_, i) => i).filter((i) => !foes.some((f) => f.spot === i))
      if (!free.length) return
      const p = t / SECS, roll = Math.random()
      const type = t > bossDue && !foes.some((f) => f.type === 'boss') ? 'boss' : roll < 0.13 ? 'civilian' : roll < 0.2 ? 'bagman' : roll < 0.2 + 0.05 + p * 0.16 ? 'heavy' : 'gunman'
      if (type === 'boss') { bossDue = 999; play('slam') }
      const street = free.filter((i) => spots[i].kind === 'street')
      const spot = type === 'boss' && street.length ? street[0] : free[Math.floor(Math.random() * free.length)]
      foes.push({ spot, type, hp: type === 'boss' ? 7 : type === 'heavy' ? 2 : 1, max: type === 'boss' ? 7 : 2, skin: Math.floor(R(0, 5)), flip: Math.random() < 0.5, age: 0, stay: type === 'boss' ? 6 : type === 'bagman' ? 1.3 : R(1.75, 2.1) - p * 0.6, up: 0, state: 'up', fired: 0 })
    }
    const headAt = (f) => { const q = spots[f.spot]; return { x: q.x, y: q.y - PERSON_H * q.s * 0.62 * f.up, r: Math.max(34, 52 * q.s * (f.type === 'boss' || f.type === 'heavy' ? 1.15 : 1)) } }
    const pop = (x, y, n, color, gold) => { for (let i = 0; i < n; i++) bits.push({ x, y, vx: R(-230, 230), vy: R(-330, 40), t: 0, life: R(0.35, 0.8), r: gold ? R(4, 7) : R(1.5, 4), color, gold }) }
    const say = (x, y, text, color) => bits.push({ x, y, vx: 0, vy: -60, t: 0, life: 0.9, text, color })
    const startReload = () => { if (!reload && ammo < MAG) { reload = 0.75; play('reload') } }
    api.current.reload = startReload
    const shoot = (x, y) => {
      if (over || !playing) return
      aim.x = x; aim.y = y
      if (reload) return play('dry')
      if (ammo <= 0) return startReload()
      ammo--; shots++; play('shot'); if (lively) shake = Math.max(shake, 3)
      // street people stand in front, so they are checked first
      const hit = [...foes].sort((a, b) => b.spot - a.spot).find((f) => { if (f.state === 'down' || f.up < 0.35) return false; const q = spots[f.spot], a = headAt(f); return Math.abs(x - a.x) < a.r * 1.05 && y > a.y - a.r * 1.25 && y < q.y + 6 })
      if (!hit) { combo = 0; pop(x, y, 6, '#D6D3D1'); if (ammo <= 0) startReload(); return }
      if (hit.type === 'civilian') { combo = 0; hits = Math.max(0, hits - 2); hit.state = 'down'; play('oops'); say(x, y - 20, 'BYSTANDER! -2', '#67E8F9') } else {
        landed++; hit.hp--; hit.hurt = 0.15
        pop(x, y, 12, inv.color)
        if (hit.hp <= 0) {
          combo++; best = Math.max(best, combo); hit.state = 'down'; play('down')
          let worth = { gunman: 1, heavy: 2, bagman: 2, boss: 5 }[hit.type]
          if (theme === 'jackpot' && Math.random() < 0.2) { worth *= 2; play('ding'); say(x, y - 44, 'LUCKY x2', '#FACC15') }
          hits += worth
          if (theme === 'jackpot' || hit.type === 'bagman') pop(x, y, 16, '#FCD34D', true)
          say(x, y - 20, hit.type === 'boss' ? 'BOSS DOWN! +5' : `+${worth}`, '#FDE68A')
          if (combo > 0 && combo % 5 === 0) { hits++; play('ding'); say(w / 2, h * 0.4, `${combo} IN A ROW! +1`, '#FACC15') }
        }
      }
      if (ammo <= 0) startReload()
    }
    const down = (e) => { e.preventDefault(); const b = cv.getBoundingClientRect(); shoot(e.clientX - b.left, e.clientY - b.top) }
    const move = (e) => { aim.x = e.clientX; aim.y = e.clientY }
    const key = (e) => { if (e.key === 'r' || e.key === 'R') startReload() }
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); addEventListener('keydown', key); addEventListener('resize', size)

    const box = (x, y, ww, hh, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, ww, hh, r); g.fill() }
    const person = (f) => {
      const q = spots[f.spot], a = headAt(f)
      const rise = PERSON_H * q.s * (1 - f.up)
      drawPerson(g, q.x, q.y + rise, q.s, { theme, type: f.type, skin: f.skin, flip: f.flip, aim: f.age / f.stay, fire: f.fired > 0, hurt: f.state === 'down' || f.hurt > 0 })
      return a
    }
    const ring = (f, a) => {
      if (f.state !== 'up' || f.up < 0.8) return
      const k = 1 - f.age / f.stay
      if (f.type === 'civilian') { g.fillStyle = '#67E8F9'; g.font = '800 12px Inter'; g.textAlign = 'center'; g.fillText("DON'T SHOOT", a.x, a.y - a.r * 1.15); return }
      if (f.type === 'boss') { box(a.x - 50, a.y - a.r * 1.7, 100, 8, 4, '#000'); box(a.x - 50, a.y - a.r * 1.7, (100 * f.hp) / f.max, 8, 4, '#EF4444') }
      g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(a.x, a.y, a.r, 0, 7); g.stroke()
      g.strokeStyle = f.type === 'bagman' ? '#FACC15' : k > 0.5 ? '#FDE68A' : k > 0.25 ? '#FB923C' : '#EF4444'
      g.beginPath(); g.arc(a.x, a.y, a.r, -Math.PI / 2, -Math.PI / 2 + 6.283 * k); g.stroke()
    }
    const scene = (now) => {
      g.save()
      if (shake > 0) g.translate(R(-shake, shake), R(-shake, shake))
      g.fillStyle = inv.dark; g.fillRect(-20, -20, w + 40, h + 40)
      if (bg.complete && bg.naturalWidth) { const s = Math.max(w / bg.naturalWidth, h / bg.naturalHeight) * 1.05; g.globalAlpha = 0.5; g.drawImage(bg, (w - bg.naturalWidth * s) / 2, (h - bg.naturalHeight * s) / 2, bg.naturalWidth * s, bg.naturalHeight * s); g.globalAlpha = 1 }
      // building front
      const wins = spots.filter((q) => q.kind === 'window')
      const left = Math.min(...wins.map((q) => q.x - q.w / 2)) - 26, right = Math.max(...wins.map((q) => q.x + q.w / 2)) + 26
      const topY = Math.min(...wins.map((q) => q.y - q.h)) - 30, base = Math.max(...wins.map((q) => q.y)) + h * 0.07
      const wall = g.createLinearGradient(0, topY, 0, base); wall.addColorStop(0, '#2B211E'); wall.addColorStop(1, '#120E0D')
      g.globalAlpha = 0.93; box(left, topY, right - left, base - topY + h * 0.2, 6, wall); g.globalAlpha = 1
      g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1; g.beginPath()
      for (let y = topY + 12, i = 0; y < base; y += 12, i++) { g.moveTo(left, y); g.lineTo(right, y); for (let x = left + (i % 2 ? 14 : 28); x < right; x += 28) { g.moveTo(x, y); g.lineTo(x, y + 12) } }
      g.stroke()
      box(left - 8, topY - 10, right - left + 16, 14, 3, '#3F322D')
      if (theme === 'whiteout') box(left - 10, topY - 16, right - left + 20, 9, 5, '#E2F1FA')
      for (const [i, q] of spots.entries()) if (q.kind === 'window') {
        const x = q.x - q.w / 2, y = q.y - q.h, f = foes.find((z) => z.spot === i)
        box(x - 7, y - 7, q.w + 14, q.h + 14, 5, '#0B0908')
        const lit = g.createLinearGradient(0, y, 0, q.y); const on = theme !== 'blackout' && (i * 7) % 3 !== 0
        lit.addColorStop(0, on || f ? '#8A5A1E' : '#17191F'); lit.addColorStop(1, on || f ? '#3A210B' : '#0B0D11')
        box(x, y, q.w, q.h, 2, lit)
        if (!f) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x + q.w / 2 - 2, y, 4, q.h); g.fillRect(x, y + q.h * 0.42, q.w, 4) } else { g.save(); g.beginPath(); g.rect(x, y - 4, q.w, q.h + 4); g.clip(); person(f); g.restore() }
        box(x - 11, q.y, q.w + 22, 9, 2, theme === 'whiteout' ? '#DCEEF9' : '#54433B')
      }
      // street
      const st = g.createLinearGradient(0, base, 0, h); st.addColorStop(0, theme === 'whiteout' ? '#7C93A6' : '#26221F'); st.addColorStop(1, theme === 'whiteout' ? '#3F5262' : '#0A0908')
      g.fillStyle = st; g.fillRect(-20, base, w + 40, h - base + 20)
      if (theme === 'jackpot') { g.fillStyle = 'rgba(250,204,21,.12)'; g.fillRect(-20, base, w + 40, 5) }
      for (const [i, q] of spots.entries()) if (q.kind === 'street') {
        const f = foes.find((z) => z.spot === i)
        if (f) { g.save(); g.beginPath(); g.rect(q.x - q.w, 0, q.w * 2, q.y); g.clip(); person(f); g.restore() }
        const cw = q.w / 2 // crates and barrels to hide behind
        for (let c = -1; c <= 1; c++) { const y = q.y - (c ? 0 : 7), bh = h * 0.1; box(q.x + c * cw * 0.7 - cw * 0.36, y - 3, cw * 0.72, bh + 20, 3, c ? '#5A3E22' : '#6B4A29'); g.strokeStyle = '#2C1D0E'; g.lineWidth = 3; g.strokeRect(q.x + c * cw * 0.7 - cw * 0.36 + 4, y + 1, cw * 0.72 - 8, bh + 10); g.beginPath(); g.moveTo(q.x + c * cw * 0.7 - cw * 0.36 + 4, y + 1); g.lineTo(q.x + c * cw * 0.7 + cw * 0.36 - 4, y + bh + 11); g.stroke() }
      }
      // the dark, with your flashlight
      if (theme === 'blackout') {
        const flick = Math.sin(now / 1900) > 0.93 ? 0.15 : 0.62
        const rad = Math.max(130, Math.min(w, h) * 0.3), d = g.createRadialGradient(aim.x, aim.y, rad * 0.25, aim.x, aim.y, rad)
        d.addColorStop(0, 'rgba(6,3,14,0)'); d.addColorStop(1, `rgba(6,3,14,${flick})`); g.fillStyle = d; g.fillRect(-20, -20, w + 40, h + 40)
      }
      for (const f of foes) ring(f, headAt(f))
      if (lively) {
        g.fillStyle = theme === 'whiteout' ? 'rgba(240,250,255,.8)' : theme === 'warzone' ? 'rgba(251,146,60,.8)' : theme === 'jackpot' ? 'rgba(250,204,21,.5)' : 'rgba(196,181,253,.25)'
        for (const p of weather) { const y = theme === 'warzone' ? 1 - ((p.y + (now / 1000) * p.v) % 1) : (p.y + (now / 1000) * p.v) % 1; g.beginPath(); g.arc(((p.x + Math.sin(now / 1500 + p.r) * 0.02 + (theme === 'whiteout' ? now / 9000 : 0)) % 1) * w, y * h, p.r * (theme === 'whiteout' ? 1 : 0.6), 0, 7); g.fill() }
      }
      for (const b of bits) { g.globalAlpha = Math.min(1, 2 * (1 - b.t / b.life)); g.fillStyle = b.color; if (b.text) { g.font = '900 22px Inter'; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#000'; g.strokeText(b.text, b.x, b.y); g.fillText(b.text, b.x, b.y) } else { g.beginPath(); g.ellipse(b.x, b.y, b.gold ? b.r * Math.abs(Math.cos(b.t * 12)) + 0.5 : b.r, b.r, 0, 0, 7); g.fill() } }
      g.globalAlpha = 1
      if (red > 0) { const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.7); v.addColorStop(0, 'rgba(180,0,0,0)'); v.addColorStop(1, `rgba(200,0,0,${Math.min(0.75, red)})`); g.fillStyle = v; g.fillRect(-20, -20, w + 40, h + 40) }
      if (playing && matchMedia('(pointer: fine)').matches) { g.strokeStyle = reload ? '#78716C' : inv.color; g.lineWidth = 2; g.beginPath(); g.arc(aim.x, aim.y, 17, 0, 7); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(aim.x + dx * 9, aim.y + dy * 9); g.lineTo(aim.x + dx * 25, aim.y + dy * 25) } g.stroke() }
      g.restore()
    }
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now
      if (playing && !over) {
        t += dt
        nextSpawn -= dt
        if (nextSpawn <= 0) { spawn(); if (t > SECS * 0.6 && Math.random() < 0.35) spawn(); nextSpawn = 0.95 - (t / SECS) * 0.42 }
        if (theme === 'warzone' && lively && Math.random() < dt * 0.22) { shake = 11; play('boom'); pop(R(0, w), h * R(0.2, 0.75), 26, '#FB923C') }
      }
      for (const f of foes) {
        f.hurt = Math.max(0, (f.hurt || 0) - dt); f.fired = Math.max(0, f.fired - dt)
        if (f.state === 'up') {
          f.up = Math.min(1, f.up + dt * 6.5); if (f.up >= 1) f.age += dt
          if (f.age >= f.stay && playing && !over) {
            if (f.type === 'civilian' || f.type === 'bagman') f.state = 'leave'
            else { f.fired = 0.16; f.age = f.type === 'boss' ? f.stay * 0.55 : f.age; f.state = f.type === 'boss' ? 'up' : 'shot'; hurt++; combo = 0; red = 0.8; if (lively) shake = 9; play('enemyshot') }
          }
        } else if (f.state === 'shot') { if (f.fired <= 0) f.state = 'leave' } else f.up -= dt * (f.state === 'down' ? 7 : 5)
      }
      foes = foes.filter((f) => f.up > 0)
      bits = bits.filter((b) => b.t < b.life)
      for (const b of bits) { b.t += dt; if (!b.text) b.vy += 760 * dt; b.x += b.vx * dt; b.y += b.vy * dt }
      shake = Math.max(0, shake - dt * 28); red = Math.max(0, red - dt * 1.6)
      if (reload) { reload -= dt; if (reload <= 0) { reload = 0; ammo = MAG } }
      scene(now)
      const line = `${Math.ceil(SECS - t)}|${hits}|${reload ? 'R' : ammo}|${hurt}|${combo}`
      if (line !== lastHud) { lastHud = line; setHud({ left: Math.max(0, Math.ceil(SECS - t)), hits, ammo: reload ? 0 : ammo, reloading: !!reload, hurt, combo }); if (playing && SECS - t < 5.1 && SECS - t > 0) play('tick') }
      if (playing && !over && t >= SECS) {
        over = true
        play('slam')
        setResult({ hits, hurt, best, acc: shots ? Math.round((landed / shots) * 100) : 0 })
        setPhase('over')
        cb.current(hits, hurt)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); removeEventListener('keydown', key); removeEventListener('resize', size) }
  }, [phase]) // eslint-disable-line react-hooks/exhaustive-deps

  const stars = result ? (result.hits >= 30 ? 3 : result.hits >= 18 ? 2 : result.hits >= 8 ? 1 : 0) : 0
  return (
    <div className="fixed inset-0 z-[70] select-none overflow-hidden bg-black" role="dialog" aria-label="Shootout" style={{ touchAction: 'none' }}>
      <canvas ref={ref} className="absolute inset-0 h-full w-full" style={{ cursor: phase === 'play' ? 'none' : 'default', touchAction: 'none' }} />
      {phase !== 'over' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between bg-gradient-to-b from-black/85 to-transparent p-3 pb-8">
            <div><div className="font-display text-base font-bold text-white sm:text-xl">{place.name}</div><div className="text-[12px] font-bold" style={{ color: inv.color }}>{hud.combo >= 3 ? `${hud.combo} in a row` : 'Hold the line'}</div></div>
            <div className={`font-display text-4xl font-extrabold tabular-nums ${hud.left <= 5 ? 'text-red-400' : 'text-white'}`}>{hud.left}</div>
            <div className="text-right"><div className="flex items-center justify-end gap-1 text-2xl font-extrabold tabular-nums text-gold"><Crosshair size={20} /> {hud.hits}</div><div className="flex items-center justify-end gap-1 text-[12px] font-bold text-red-300"><HeartCrack size={13} /> {hud.hurt}</div></div>
          </div>
          {phase === 'play' && (
            <button className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-lg border sm:left-auto sm:right-3 sm:translate-x-0 border border-white/20 bg-black/70 px-3 py-2 text-left" onPointerDown={() => api.current.reload?.()}>
              <div className="flex gap-1">{Array.from({ length: MAG }, (_, i) => <span key={i} className="h-5 w-1.5 rounded-t-full" style={{ background: i < hud.ammo ? '#D4AF37' : '#44403C' }} />)}</div>
              <div className="mt-1 text-[11px] font-bold uppercase text-stone-200">{hud.reloading ? 'Reloading' : 'Reload'}</div>
            </button>
          )}
        </>
      )}
      {phase === 'ready' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/65 p-5 text-center">
          <div className="font-display text-2xl font-extrabold text-white sm:text-4xl">Hold {place.name}</div>
          <div className="mt-3 flex max-w-sm flex-col gap-1.5 text-[14px] text-stone-200">
            <span className="flex items-center gap-2"><Crosshair size={17} className="shrink-0 text-red-400" /> Tap gunmen before their ring runs out.</span>
            <span className="flex items-center gap-2"><Star size={17} className="shrink-0 text-gold" /> The bagman is worth double. Five in a row gives a bonus.</span>
            <span className="flex items-center gap-2"><Hand size={17} className="shrink-0 text-cyan-300" /> Leave people with their hands up alone.</span>
          </div>
          <div key={count} className="animate-pop mt-5 font-display text-8xl font-extrabold" style={{ color: inv.color }}>{count}</div>
        </div>
      )}
      {phase === 'over' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 p-4">
          <div className="animate-pop w-full max-w-sm rounded-xl border-2 bg-panel p-5 text-center" style={{ borderColor: inv.color }}>
            <div className="font-display text-2xl font-extrabold text-white">{stars === 3 ? 'Untouchable!' : stars === 2 ? 'Line held!' : stars === 1 ? 'You held on' : 'That was close'}</div>
            <div className="my-3 flex justify-center gap-2">{[1, 2, 3].map((i) => <Star key={i} size={38} color="#D4AF37" fill={i <= stars ? '#D4AF37' : 'transparent'} />)}</div>
            <div className="grid grid-cols-3 gap-2 text-[12px] text-stone-400">
              <div><b className="block text-xl text-gold">{result.hits}</b>score</div><div><b className="block text-xl text-stone-100">{result.acc}%</b>on target</div><div><b className="block text-xl text-red-300">{result.hurt}</b>hits taken</div>
            </div>
            <button autoFocus className="classic-btn classic-btn-gold mt-4 w-full" onClick={onClose}>Back to the city</button>
          </div>
        </div>
      )}
    </div>
  )
}
