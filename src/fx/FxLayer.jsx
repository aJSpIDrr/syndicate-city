import { useEffect, useRef, useState } from 'react'
import { onFx, effectsEnabled, pointer } from './fx'

const R = (a, b) => a + Math.random() * (b - a)
const WEATHER = {
  whiteout: { rate: 0.5, max: 150, make: (w) => ({ k: 'snow', x: R(-80, w), y: -10, vx: R(20, 90), vy: R(50, 150), r: R(1, 3.6), a: R(0.35, 0.9), sway: R(0, 6) }) },
  jackpot: { rate: 0.05, max: 16, make: (w) => ({ k: 'coin', x: R(0, w), y: -14, vx: R(-10, 10), vy: R(60, 130), r: R(4, 7), a: 0.75, spin: R(0, 6) }) },
  blackout: { rate: 0.5, max: 100, make: (w) => ({ k: 'rain', x: R(0, w + 160), y: -20, vx: -120, vy: R(620, 880), r: 1, a: R(0.12, 0.3) }) },
  warzone: { rate: 0.3, max: 70, make: (w, h) => ({ k: 'ember', x: R(0, w), y: h + 8, vx: R(-18, 34), vy: R(-130, -40), r: R(0.8, 2.6), a: R(0.5, 1), sway: R(0, 6) }) },
}

/**
 * Full-screen effects drawn over the game: weather for the current invasion, and bursts
 * (coins, sparks, explosions, floating numbers) sent with fx(). Never blocks taps.
 */
export default function FxLayer({ theme, rush }) {
  const ref = useRef(null)
  const live = useRef({ theme, rush })
  live.current = { theme, rush }
  const [on, setOn] = useState(effectsEnabled())
  useEffect(() => onFx((k) => k === 'settings' && setOn(effectsEnabled())), [])

  useEffect(() => {
    if (!on) return undefined
    const cv = ref.current, g = cv.getContext('2d')
    let w = 0, h = 0, raf = 0, last = 0
    let bits = [], sky = [], flash = null
    const size = () => { const dpr = Math.min(1.5, devicePixelRatio || 1); w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size()
    const burst = (n, x, y, make) => { for (let i = 0; i < n && bits.length < 420; i++) bits.push({ x, y, t: 0, ...make(i) }) }
    const fly = (sp, up = 0) => { const a = R(0, 6.28), v = R(sp * 0.25, sp); return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - up } }
    const KINDS = {
      coins: ({ n = 14, x, y }) => burst(n, x, y, () => ({ k: 'coin', ...fly(190, 230), g: 760, r: R(4, 8), life: R(0.7, 1.2), spin: R(0, 6) })),
      sparks: ({ n = 22, x, y, color = '#FDE68A' }) => burst(n, x, y, () => ({ k: 'spark', ...fly(420, 40), g: 500, r: R(1, 2.4), life: R(0.25, 0.6), color })),
      confetti: ({ n = 90 }) => { for (let i = 0; i < n; i++) burst(1, R(0, w), R(-h * 0.4, 0), () => ({ k: 'paper', vx: R(-40, 40), vy: R(110, 260), g: 30, r: R(3, 7), life: R(2, 3.6), spin: R(0, 6), color: ['#D4AF37', '#F87171', '#60A5FA', '#4ADE80', '#F5F5F4'][i % 5] })) },
      explode: ({ x = R(w * 0.15, w * 0.85), y = R(h * 0.3, h * 0.8), size: s = 1 }) => {
        burst(1, x, y, () => ({ k: 'ring', vx: 0, vy: 0, r: 130 * s, life: 0.55, color: '#FED7AA' }))
        burst(18, x, y, () => ({ k: 'fire', ...fly(170 * s, 50), g: -60, r: R(12, 34) * s, life: R(0.4, 0.95) }))
        burst(20, x, y, () => ({ k: 'spark', ...fly(560 * s, 120), g: 620, r: R(1, 3), life: R(0.4, 0.9), color: '#FDBA74' }))
      },
      text: ({ text, x, y, color = '#4ADE80', big }) => burst(1, x, y, () => ({ k: 'text', vx: 0, vy: big ? -46 : -80, r: big ? 34 : 18, life: big ? 1.7 : 1.15, text, color })),
      rays: ({ color = '#D4AF37' }) => burst(1, w / 2, h * 0.42, () => ({ k: 'rays', vx: 0, vy: 0, r: Math.max(w, h), life: 1.5, color })),
      slash: ({ x, y }) => burst(1, x, y, () => ({ k: 'slash', vx: 0, vy: 0, r: 170, life: 0.34, a0: R(-0.9, -0.4) })),
      flash: ({ color = '#ffffff', a = 0.35 }) => { if (!flash) flash = { color, a, t: 0 } }, // one at a time, so the screen never strobes
      shake: ({ power = 6 }) => {
        const m = document.getElementById('stage')
        m?.animate?.(Array.from({ length: 9 }, (_, i) => ({ transform: i === 8 ? 'none' : `translate(${R(-power, power) * (1 - i / 9)}px, ${R(-power, power) * (1 - i / 9)}px)` })), { duration: 380 })
      },
    }
    const off = onFx((kind, d) => { if (KINDS[kind] && !document.hidden) KINDS[kind]({ ...d, x: d.x ?? pointer.x, y: d.y ?? pointer.y }) })
    const star = (p, t) => { // things that spin or shine
      g.save(); g.translate(p.x, p.y)
      if (p.k === 'coin') { g.scale(Math.abs(Math.cos(p.spin + t * 7)) * 0.9 + 0.1, 1); g.fillStyle = '#B8860B'; g.beginPath(); g.arc(0, 0, p.r, 0, 7); g.fill(); g.fillStyle = '#FCD34D'; g.beginPath(); g.arc(0, 0, p.r * 0.72, 0, 7); g.fill() }
      if (p.k === 'paper') { g.rotate(p.spin + t * 5); g.scale(1, Math.cos(p.spin + t * 8)); g.fillStyle = p.color; g.fillRect(-p.r / 2, -p.r, p.r, p.r * 2) }
      g.restore()
    }
    const draw = (p, a) => {
      g.globalAlpha = Math.max(0, Math.min(1, a))
      if (p.k === 'coin' || p.k === 'paper') return star(p, p.t)
      if (p.k === 'snow') { g.fillStyle = '#EAF6FF'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill() }
      if (p.k === 'ember') { g.fillStyle = '#FB923C'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill() }
      if (p.k === 'rain') { g.strokeStyle = '#C4B5FD'; g.lineWidth = 1; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + 3, p.y - 20); g.stroke() }
      if (p.k === 'spark') { g.strokeStyle = p.color; g.lineWidth = p.r; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); g.stroke() }
      if (p.k === 'fire') { const q = p.t / p.life, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * (0.6 + q)); gr.addColorStop(0, q < 0.35 ? '#FFF7D6' : '#F97316'); gr.addColorStop(0.5, q < 0.5 ? '#F97316' : '#57534E'); gr.addColorStop(1, 'rgba(20,16,14,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r * (0.6 + q), 0, 7); g.fill() }
      if (p.k === 'ring') { g.strokeStyle = p.color; g.lineWidth = 5 * (1 - p.t / p.life) + 1; g.beginPath(); g.arc(p.x, p.y, p.r * Math.sqrt(p.t / p.life), 0, 7); g.stroke() }
      if (p.k === 'text') { const s = Math.min(1, p.t * 9) * p.r; g.font = `800 ${s}px Inter, sans-serif`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.8)'; const half = g.measureText(p.text).width / 2 + 8, x = Math.max(half, Math.min(w - half, p.x)); g.strokeText(p.text, x, p.y); g.fillStyle = p.color; g.fillText(p.text, x, p.y) }
      if (p.k === 'rays') { g.save(); g.translate(p.x, p.y); g.rotate(p.t * 0.5); g.globalAlpha *= 0.26; g.fillStyle = p.color; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(0, 0); g.lineTo(p.r, -p.r * 0.09); g.lineTo(p.r, p.r * 0.09); g.fill() } g.restore() }
      if (p.k === 'slash') { g.save(); g.translate(p.x, p.y); g.rotate(p.a0); const q = Math.min(1, (p.t / p.life) * 2); g.fillStyle = '#FFF1F2'; g.shadowColor = '#EF4444'; g.shadowBlur = 18; g.beginPath(); g.moveTo(-p.r, 0); g.quadraticCurveTo(0, -9, -p.r + 2 * p.r * q, 0); g.quadraticCurveTo(0, 9, -p.r, 0); g.fill(); g.restore() }
    }
    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
      const wx = WEATHER[live.current.theme]
      if (!wx && !bits.length && !sky.length && !flash) { if (last) g.clearRect(0, 0, w, h); last = 0; return }
      last = now
      g.clearRect(0, 0, w, h)
      const boost = live.current.rush ? 2.2 : 1
      if (wx) { const small = w < 640 ? 0.55 : 1; let n = wx.rate * boost * small * dt * 60; while (sky.length < wx.max * boost * small && Math.random() < n--) sky.push({ t: 0, ...wx.make(w, h) }) }
      sky = sky.filter((p) => p.y < h + 30 && p.y > -40 && p.x > -120)
      for (const p of sky) { p.t += dt; const push = live.current.rush && p.k === 'snow' ? 3.2 : 1; p.x += (p.vx * push + (p.sway ? Math.sin(p.t * 2 + p.sway) * 22 : 0)) * dt; p.y += p.vy * dt; draw(p, p.a * (p.k === 'ember' ? Math.max(0, p.y / h) : 1)) }
      bits = bits.filter((p) => p.t < p.life)
      for (const p of bits) { p.t += dt; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt; draw(p, Math.min(1, (1 - p.t / p.life) * 2.2)) }
      if (flash) { flash.t += dt; g.globalAlpha = Math.max(0, flash.a * (1 - flash.t / 0.35)); g.fillStyle = flash.color; g.fillRect(0, 0, w, h); if (flash.t > 0.45) flash = null }
      g.globalAlpha = 1
    }
    raf = requestAnimationFrame(frame)
    addEventListener('resize', size)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); off() }
  }, [on])
  return on ? <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[58] h-full w-full" /> : null
}
