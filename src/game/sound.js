// WebAudio synth: every sound and all music is made on the fly (no audio files).
// Mute preferences are per-browser. Nothing plays before the player's first tap (browser rule).
const KEY = 'syndicate-city-sound', MUSIC_KEY = 'syndicate-city-music'
const read = (k) => { try { return localStorage.getItem(k) !== 'off' } catch { return true } }
const write = (k, on) => { try { localStorage.setItem(k, on ? 'on' : 'off') } catch { /* ignore */ } }
let ctx = null, out = null, musicBus = null, noiseBuf = null
let enabled = read(KEY), musicOn = read(MUSIC_KEY)

export const soundEnabled = () => enabled
export const musicEnabled = () => musicOn
export function setSoundEnabled(on) { enabled = on; write(KEY, on); if (on) play('click') }
export function setMusicEnabled(on) { musicOn = on; write(MUSIC_KEY, on); refreshMusic() }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    const squeeze = ctx.createDynamicsCompressor() // keeps big moments loud but never painful
    squeeze.threshold.value = -16; squeeze.ratio.value = 8
    out = ctx.createGain(); out.gain.value = 0.9
    out.connect(squeeze).connect(ctx.destination)
    musicBus = ctx.createGain(); musicBus.gain.value = 0
    musicBus.connect(out)
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

/** One note. `at` = seconds from now; `slide` = glide to this pitch; `attack` = fade-in time. */
function tone(c, { freq, type = 'square', start = 0, dur = 0.12, vol = 0.08, slide, attack = 0.002, cut, to = out, at }) {
  const t = at ?? c.currentTime + start
  const o = c.createOscillator(), g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.02))
  if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; o.connect(f).connect(g) } else o.connect(g)
  g.connect(to)
  o.start(t); o.stop(t + dur + 0.05)
}
/** A burst of filtered noise: shots, wind, explosions, hi-hats. */
function noise(c, { start = 0, dur = 0.15, vol = 0.12, freq = 900, to = out, type = 'lowpass', slide, attack = 0.002, q = 0.7, at }) {
  const t = at ?? c.currentTime + start
  const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter()
  f.type = type; f.Q.value = q
  f.frequency.setValueAtTime(freq, t)
  if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(dur, attack + 0.02))
  src.buffer = noiseBuf; src.loop = true
  src.connect(f).connect(g).connect(to)
  src.start(t, Math.random()); src.stop(t + dur + 0.05)
}

const SFX = {
  click: (c) => tone(c, { freq: 660, dur: 0.05, vol: 0.04 }),
  tab: (c) => { noise(c, { dur: 0.05, vol: 0.05, freq: 2400, type: 'bandpass' }); tone(c, { freq: 420, slide: 560, type: 'triangle', dur: 0.06, vol: 0.05 }) },
  coin: (c) => { tone(c, { freq: 988, dur: 0.08, vol: 0.06 }); tone(c, { freq: 1319, start: 0.07, dur: 0.18, vol: 0.06 }) },
  cash: (c) => { noise(c, { dur: 0.06, vol: 0.12, freq: 3500, type: 'highpass' }); [1319, 1760, 2093].forEach((f, i) => tone(c, { freq: f, type: 'triangle', start: 0.05 + i * 0.05, dur: 0.25, vol: 0.06 })) },
  hit: (c) => { noise(c, { dur: 0.12, vol: 0.3 }); tone(c, { freq: 180, slide: 60, type: 'sawtooth', dur: 0.15, vol: 0.09 }) },
  crit: (c) => { SFX.hit(c); noise(c, { start: 0.09, dur: 0.35, vol: 0.4, freq: 2200, slide: 200 }); tone(c, { freq: 90, slide: 32, type: 'sine', start: 0.09, dur: 0.4, vol: 0.35 }) },
  thud: (c) => { noise(c, { dur: 0.2, vol: 0.2 }); tone(c, { freq: 110, slide: 45, type: 'triangle', dur: 0.25, vol: 0.14 }) },
  fanfare: (c) => [523, 659, 784, 1047].forEach((f, i) => { tone(c, { freq: f, type: 'triangle', start: i * 0.1, dur: 0.3, vol: 0.1 }); tone(c, { freq: f / 2, type: 'sawtooth', cut: 900, start: i * 0.1, dur: 0.3, vol: 0.05 }) }),
  victory: (c) => [[392, 0], [392, 0.14], [392, 0.28], [523, 0.42], [659, 0.75], [784, 1.05], [1047, 1.35]].forEach(([f, t], i) => [1, 1.25, 1.5].forEach((m) => tone(c, { freq: f * m, type: 'sawtooth', cut: 1800, start: t, dur: i === 6 ? 1.6 : 0.32, vol: 0.05 }))),
  boom: (c) => { noise(c, { dur: 1.3, vol: 0.7, freq: 1200, slide: 60 }); tone(c, { freq: 95, slide: 24, type: 'sine', dur: 1.1, vol: 0.6 }) },
  slam: (c) => { tone(c, { freq: 62, slide: 28, type: 'sine', dur: 1.4, vol: 0.7 }); noise(c, { dur: 0.5, vol: 0.4, freq: 700, slide: 90 }); [110, 116.5, 164.8].forEach((f) => tone(c, { freq: f, type: 'sawtooth', cut: 600, dur: 1.5, vol: 0.09 })) },
  siren: (c) => { for (let i = 0; i < 4; i++) { tone(c, { freq: 440, slide: 880, type: 'sawtooth', cut: 1400, start: i * 1.1, dur: 0.6, vol: 0.09, attack: 0.1 }); tone(c, { freq: 880, slide: 440, type: 'sawtooth', cut: 1400, start: i * 1.1 + 0.5, dur: 0.6, vol: 0.09, attack: 0.05 }) } },
  static: (c) => noise(c, { dur: 0.7, vol: 0.18, freq: 4000, type: 'highpass' }),
  riser: (c) => { noise(c, { dur: 1.6, vol: 0.22, freq: 200, slide: 6000, type: 'bandpass', attack: 1.4 }); tone(c, { freq: 80, slide: 640, type: 'sawtooth', cut: 1600, dur: 1.6, vol: 0.08, attack: 1.3 }) },
  shot: (c) => { noise(c, { dur: 0.16, vol: 0.55, freq: 5200, slide: 300 }); tone(c, { freq: 170, slide: 50, type: 'triangle', dur: 0.12, vol: 0.3 }) },
  enemyshot: (c) => { noise(c, { dur: 0.22, vol: 0.45, freq: 2400, slide: 160 }); tone(c, { freq: 1900, slide: 500, type: 'sine', dur: 0.2, vol: 0.07 }) },
  dry: (c) => tone(c, { freq: 1500, dur: 0.03, vol: 0.05 }),
  reload: (c) => { noise(c, { dur: 0.05, vol: 0.2, freq: 2600, type: 'bandpass' }); noise(c, { start: 0.22, dur: 0.07, vol: 0.28, freq: 1700, type: 'bandpass' }) },
  down: (c) => { tone(c, { freq: 300, slide: 90, type: 'square', dur: 0.14, vol: 0.05 }); noise(c, { start: 0.08, dur: 0.12, vol: 0.2, freq: 400 }) },
  oops: (c) => { tone(c, { freq: 220, type: 'sawtooth', dur: 0.2, vol: 0.09 }); tone(c, { freq: 165, type: 'sawtooth', start: 0.18, dur: 0.35, vol: 0.09 }) },
  reel: (c) => { for (let i = 0; i < 12; i++) tone(c, { freq: 500 + (i % 3) * 90, start: i * 0.06, dur: 0.03, vol: 0.035 }) },
  ding: (c) => { tone(c, { freq: 1568, type: 'triangle', dur: 0.4, vol: 0.1 }); tone(c, { freq: 2093, type: 'triangle', start: 0.06, dur: 0.5, vol: 0.07 }) },
  jackpot: (c) => { for (let i = 0; i < 22; i++) tone(c, { freq: [1047, 1319, 1568, 2093][i % 4], type: 'triangle', start: i * 0.075, dur: 0.2, vol: 0.085 }); for (let i = 0; i < 30; i++) noise(c, { start: 0.2 + i * 0.05, dur: 0.05, vol: 0.09, freq: 5000 + (i % 5) * 700, type: 'bandpass', q: 6 }) },
  ambush: (c) => { [155.6, 164.8, 233].forEach((f) => tone(c, { freq: f, type: 'sawtooth', cut: 1800, dur: 0.7, vol: 0.1 })); noise(c, { start: 0.15, dur: 0.09, vol: 0.3, freq: 2300, type: 'bandpass' }); noise(c, { start: 0.33, dur: 0.09, vol: 0.32, freq: 1600, type: 'bandpass' }) },
  party: (c) => { SFX.victory(c); for (let i = 0; i < 6; i++) { tone(c, { freq: 500, slide: 1500, type: 'sine', start: 0.5 + i * 0.45, dur: 0.3, vol: 0.03 }); noise(c, { start: 0.8 + i * 0.45, dur: 0.6, vol: 0.28, freq: 1600, slide: 120 }) } },
  tick: (c) => tone(c, { freq: 1200, type: 'square', dur: 0.03, vol: 0.05 }),
  wind: (c) => noise(c, { dur: 3.2, vol: 0.2, freq: 350, slide: 900, type: 'bandpass', q: 2, attack: 1.2 }),
}

export function play(name) {
  if (!enabled) return
  try { const c = ac(); if (c && SFX[name]) SFX[name](c) } catch { /* audio unavailable */ }
}

// Map a game toast to a sound
export function playForToast(toast) {
  if (!toast) return
  const t = toast.text || ''
  if (toast.spin) return play(toast.spin.id === 'jackpot' ? 'jackpot' : 'reel')
  if (toast.fx === 'saved') return play('victory')
  if (toast.fx === 'party') return play('party')
  if (toast.fx === 'boss' || toast.fx === 'wave') return play('slam')
  if (toast.kind === 'level') return play('fanfare')
  if (toast.kind === 'error') return play('thud')
  if (/CRITICAL|PAYBACK|REVENGE/.test(t)) return play('crit')
  if (toast.fx || /beat|hit /i.test(t)) return play('hit')
  if (toast.kind === 'win') return play(/Contraband|Loot|Collected|BOUNTY/.test(t) ? 'cash' : 'coin')
  play('click')
}

// ---------- music ----------
// Each theme is a 16-step loop (4 bars, changing chord every bar), scheduled a little ahead of time.
const N = (n) => 440 * Math.pow(2, (n - 69) / 12) // note number to pitch
const kick = (c, at, vol = 0.5) => tone(c, { freq: 120, slide: 38, type: 'sine', dur: 0.28, vol, at, to: musicBus })
const hat = (c, at, vol = 0.06) => noise(c, { dur: 0.04, vol, freq: 7000, type: 'highpass', at, to: musicBus })
const snare = (c, at, vol = 0.2) => noise(c, { dur: 0.16, vol, freq: 1900, type: 'bandpass', at, to: musicBus })
const pad = (c, at, notes, dur, vol = 0.05, cut = 700) => notes.forEach((n) => tone(c, { freq: N(n), type: 'sawtooth', cut, dur, vol, attack: dur * 0.4, at, to: musicBus }))
const bass = (c, at, n, dur, vol = 0.2, cut = 420) => tone(c, { freq: N(n), type: 'sawtooth', cut, dur, vol, at, to: musicBus })
const bell = (c, at, n, vol = 0.05) => { tone(c, { freq: N(n), type: 'sine', dur: 1.3, vol, at, to: musicBus }); tone(c, { freq: N(n) * 2.76, type: 'sine', dur: 0.5, vol: vol * 0.35, at, to: musicBus }) }
const THEMES = {
  whiteout: { bpm: 76, step(c, at, i, bar, len, hot) {
    const root = [38, 38, 34, 33][bar]
    if (i === 0) { pad(c, at, [root + 12, root + 19, root + 24], len * 17, 0.045); noise(c, { dur: len * 15, vol: 0.05, freq: 300, slide: 1100, type: 'bandpass', q: 3, attack: len * 7, at, to: musicBus }) }
    if (i % 8 === 0) kick(c, at, 0.45)
    if ([2, 5, 8, 13].includes(i)) bell(c, at, root + 36 + [0, 3, 7, 10, 7, 3, 12, 8][(i + bar * 3) % 8])
    if (i % 4 === 2) bass(c, at, root, len * 2, 0.14)
    if (hot) { hat(c, at, 0.05); if (i % 8 === 4) snare(c, at) }
  } },
  jackpot: { bpm: 132, swing: 0.34, step(c, at, i, bar, len, hot) {
    const root = [36, 41, 43, 36][bar]
    if (i % 4 === 0) bass(c, at, root + [0, 4, 7, 9][i / 4], len * 3.4, 0.24, 520)
    if (i % 4 === 0 || i % 4 === 3) hat(c, at, 0.07)
    if (i % 8 === 4) snare(c, at, 0.11)
    if ([3, 10].includes(i)) [0, 4, 9, 14].forEach((n) => tone(c, { freq: N(root + 24 + n), type: 'triangle', dur: 0.16, vol: 0.055, at, to: musicBus }))
    if (bar % 2 && [6, 8, 11, 14].includes(i)) tone(c, { freq: N(root + 36 + [7, 9, 12, 14][i % 4]), type: 'square', cut: 2200, dur: 0.14, vol: 0.035, at, to: musicBus })
    if (hot && i % 4 === 0) kick(c, at, 0.4)
  } },
  blackout: { bpm: 92, step(c, at, i, bar, len, hot) {
    const root = [33, 33, 36, 32][bar]
    bass(c, at, root + (i % 8 === 6 ? 12 : 0), len * 0.8, i % 4 ? 0.11 : 0.19, 260 + 260 * Math.abs(Math.sin((bar * 16 + i) / 10)))
    if (i === 0) pad(c, at, [root + 24, root + 27, root + 31], len * 17, 0.03, 500)
    if (i === 0 || i === 10) kick(c, at, 0.5)
    if (i % 8 === 4) snare(c, at, 0.13)
    if (bar === 3 && i === 8) tone(c, { freq: 900, slide: 300, type: 'sine', dur: len * 8, vol: 0.03, attack: 0.3, at, to: musicBus })
    if (hot) hat(c, at, 0.06)
  } },
  warzone: { bpm: 104, step(c, at, i, bar, len, hot) {
    const root = [31, 31, 32, 29][bar]
    if ([0, 3, 6, 8, 11, 14].includes(i)) kick(c, at, i % 8 ? 0.36 : 0.6)
    if ([4, 12, 13, 15].includes(i)) snare(c, at, i % 4 ? 0.09 : 0.2)
    if (i === 0) [12, 19, 24].forEach((n) => tone(c, { freq: N(root + n), type: 'sawtooth', cut: 900, dur: len * 6, vol: 0.06, attack: 0.03, at, to: musicBus }))
    if (i % 2 === 0) bass(c, at, root + 12, len * 0.9, 0.11)
    if (i === 10 && bar % 2) noise(c, { dur: 1.4, vol: 0.16, freq: 420, slide: 60, at, to: musicBus })
    if (hot) hat(c, at, 0.07)
  } },
}
let theme = null, hot = false, timer = null, step = 0, nextAt = 0
/** Which weekend is playing (null = silence). `intense` adds drums, for shootouts. */
export function setMusic(id, intense = false) {
  if (id === theme && intense === hot) return
  if (id !== theme) step = 0
  theme = id; hot = intense
  refreshMusic()
}
function refreshMusic() {
  const on = musicOn && theme && !document.hidden
  if (!on) {
    clearInterval(timer); timer = null
    if (ctx) musicBus.gain.setTargetAtTime(0, ctx.currentTime, 0.25)
    return
  }
  if (!ctx) return // starts after the first tap, see unlockAudio
  musicBus.gain.setTargetAtTime(hot ? 0.55 : 0.32, ctx.currentTime, 0.5)
  if (timer) return
  nextAt = ctx.currentTime + 0.1
  timer = setInterval(() => {
    const t = THEMES[theme]
    if (!t || ctx.state !== 'running') return
    if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05
    const len = 60 / t.bpm / 4
    while (nextAt < ctx.currentTime + 0.3) {
      t.step(ctx, nextAt + (step % 2 && t.swing ? len * t.swing : 0), step % 16, Math.floor(step / 16) % 4, len, hot)
      nextAt += len; step++
    }
  }, 90)
}
/** Browsers only allow sound after a tap: call this once at start-up. */
export function unlockAudio() {
  const go = () => { try { if ((enabled || musicOn) && ac()) refreshMusic() } catch { /* audio unavailable */ } }
  window.addEventListener('pointerdown', go, { once: true })
  window.addEventListener('keydown', go, { once: true })
  document.addEventListener('visibilitychange', refreshMusic)
}
/** For tests and video previews: renders sounds without speakers. Returns the live audio graph's output. */
export const audioTap = () => { const c = ac(); return c && { ctx: c, out } }
