// The invaders in the shootout, drawn with simple shapes. Every one of them is a person.
const LOOK = {
  whiteout: { coat: '#3B4A5A', trim: '#E8EEF4', shirt: '#94A3B8', tie: '#1E293B', hat: 'ushanka', hatC: '#5B4636', rim: '#BAE6FD' },
  jackpot: { coat: '#B7861B', trim: '#FDE68A', shirt: '#FAFAF9', tie: '#B91C1C', hat: 'fedora', hatC: '#5F430A', rim: '#FEF08A' },
  blackout: { coat: '#23202E', trim: '#4C4463', shirt: '#D6D3D1', tie: '#6D28D9', hat: 'fedora', hatC: '#15121D', rim: '#C4B5FD' },
  warzone: { coat: '#4D5637', trim: '#7C8757', shirt: '#2B2F20', tie: '#2B2F20', hat: 'beret', hatC: '#7F1D1D', rim: '#FDBA74' },
}
const SKIN = ['#D9A57B', '#C68E63', '#8F5E3C', '#E3B793', '#6E4630']

/** Draws a person from the waist up. (x, y) = middle of the waist, s = size, aim = 0..1 how far the gun is raised. */
export function drawPerson(g, x, y, s, { theme, type = 'gunman', skin = 0, aim = 0, fire = false, hurt = false, flip = false }) {
  const L = LOOK[theme]
  const civ = type === 'civilian', boss = type === 'boss', big = type === 'heavy' || boss, bag = type === 'bagman'
  const coat = civ ? '#0E7490' : bag ? '#78350F' : big ? L.hatC : L.coat
  g.save(); g.translate(x, y); g.scale((flip ? -s : s) * (big ? 1.16 : 1), s * (big ? 1.1 : 1))
  g.lineJoin = 'round'; g.lineCap = 'round'
  const shape = (color, path) => { g.fillStyle = color; g.beginPath(); path(); g.closePath(); g.fill() }
  // back light, so people stand out from the dark window
  g.shadowColor = hurt ? '#EF4444' : civ ? '#67E8F9' : L.rim; g.shadowBlur = 14
  const sh = big ? 47 : 40
  shape(coat, () => { g.moveTo(-32, 0); g.quadraticCurveTo(-sh - 3, -46, -sh, -58); g.quadraticCurveTo(-26, -73, -9, -76); g.lineTo(9, -76); g.quadraticCurveTo(26, -73, sh, -58); g.quadraticCurveTo(sh + 3, -46, 32, 0) })
  g.shadowBlur = 0
  // shaded side
  g.globalAlpha = 0.28; shape('#000', () => { g.moveTo(4, 0); g.lineTo(9, -76); g.quadraticCurveTo(26, -73, sh, -58); g.quadraticCurveTo(sh + 3, -46, 32, 0) }); g.globalAlpha = 1
  // shirt, tie, lapels
  shape(civ ? '#A5F3FC' : L.shirt, () => { g.moveTo(-9, -76); g.lineTo(9, -76); g.lineTo(0, -30) })
  if (!civ) shape(L.tie, () => { g.moveTo(-3, -74); g.lineTo(3, -74); g.lineTo(4, -42); g.lineTo(0, -34); g.lineTo(-4, -42) })
  g.fillStyle = L.trim
  if (!civ) { shape(boss ? '#D4AF37' : L.trim, () => { g.moveTo(-10, -77); g.lineTo(-19, -66); g.lineTo(-13, -60); g.lineTo(-1, -26); g.lineTo(-6, -60) }); shape(boss ? '#D4AF37' : L.trim, () => { g.moveTo(10, -77); g.lineTo(19, -66); g.lineTo(13, -60); g.lineTo(1, -26); g.lineTo(6, -60) }) }
  if (theme === 'whiteout' && !civ) { g.fillStyle = '#E8EEF4'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(-21 + i * 7, -71 - Math.sin((i / 6) * 3.14) * 5, 6.5, 0, 7); g.fill() } }
  // head
  const sk = SKIN[skin % SKIN.length]
  shape(sk, () => { g.rect(-7, -86, 14, 14) })
  g.globalAlpha = 0.25; shape('#000', () => { g.rect(-7, -80, 14, 5) }); g.globalAlpha = 1
  shape(sk, () => { g.moveTo(-15, -108); g.quadraticCurveTo(-16, -90, -8, -82); g.quadraticCurveTo(0, -77, 8, -82); g.quadraticCurveTo(16, -90, 15, -108); g.quadraticCurveTo(12, -122, 0, -122); g.quadraticCurveTo(-12, -122, -15, -108) })
  g.globalAlpha = 0.22; shape('#000', () => { g.moveTo(3, -122); g.quadraticCurveTo(17, -118, 15, -104); g.quadraticCurveTo(15, -88, 5, -80); g.quadraticCurveTo(9, -100, 3, -122) }); g.globalAlpha = 1
  // face
  g.fillStyle = '#1C1917'
  if (theme === 'warzone' && !civ || boss) { g.fillRect(-13, -107, 11, 7); g.fillRect(2, -107, 11, 7); g.fillRect(-3, -106, 6, 2) } else {
    g.fillRect(-10, -104, 6, civ ? 5 : 3); g.fillRect(4, -104, 6, civ ? 5 : 3)
    g.lineWidth = 2.4; g.strokeStyle = '#1C1917'; g.beginPath(); g.moveTo(-12, civ ? -112 : -110); g.lineTo(-3, civ ? -113 : -106); g.moveTo(12, civ ? -112 : -110); g.lineTo(3, civ ? -113 : -106); g.stroke()
  }
  if (civ || hurt) { g.beginPath(); g.ellipse(0, -89, 3.5, 4.5, 0, 0, 7); g.fill() } else { g.lineWidth = 2; g.strokeStyle = '#44201A'; g.beginPath(); g.moveTo(-5, -89); g.lineTo(6, -90); g.stroke() }
  if (!civ && skin % 2) shape('#1C1917', () => { g.moveTo(-7, -94); g.quadraticCurveTo(0, -98, 7, -94); g.lineTo(8, -91); g.quadraticCurveTo(0, -94, -8, -91) })
  // hat or hair
  if (civ) { shape('#3F1D0B', () => { g.moveTo(-17, -92); g.quadraticCurveTo(-22, -128, 0, -128); g.quadraticCurveTo(22, -128, 17, -92); g.quadraticCurveTo(15, -112, 4, -115); g.quadraticCurveTo(-10, -114, -17, -92) }) } else if (L.hat === 'fedora') {
    const hc = boss ? '#F5F5F4' : L.hatC
    shape(hc, () => { g.ellipse(0, -114, 27, 6, 0, 0, 7) })
    shape(hc, () => { g.moveTo(-16, -114); g.quadraticCurveTo(-17, -136, -6, -136); g.quadraticCurveTo(0, -131, 6, -136); g.quadraticCurveTo(17, -136, 16, -114) })
    shape(boss ? '#D4AF37' : L.tie, () => { g.rect(-16, -121, 32, 5) })
  } else if (L.hat === 'ushanka') {
    shape(L.hatC, () => { g.moveTo(-19, -112); g.quadraticCurveTo(-20, -136, 0, -136); g.quadraticCurveTo(20, -136, 19, -112) })
    g.fillStyle = boss ? '#F8FAFC' : '#A58B73'; g.beginPath(); g.roundRect(-20, -122, 40, 12, 6); g.fill(); g.beginPath(); g.roundRect(-21, -116, 8, 24, 4); g.roundRect(13, -116, 8, 24, 4); g.fill()
    g.fillStyle = '#DC2626'; g.beginPath(); g.arc(0, -116, 3, 0, 7); g.fill()
  } else {
    shape(boss ? '#1C1917' : L.hatC, () => { g.moveTo(-17, -111); g.quadraticCurveTo(-22, -128, -2, -129); g.quadraticCurveTo(24, -128, 24, -113); g.quadraticCurveTo(10, -117, -17, -111) })
    g.fillStyle = '#D4AF37'; g.beginPath(); g.arc(-8, -119, 3, 0, 7); g.fill()
  }
  // arms
  g.strokeStyle = coat; g.lineWidth = 15
  if (civ) { // hands up
    g.beginPath(); g.moveTo(-34, -54); g.lineTo(-44, -84); g.moveTo(34, -54); g.lineTo(44, -84); g.stroke()
    g.fillStyle = sk; for (const m of [-1, 1]) { g.beginPath(); g.arc(m * 46, -96, 8, 0, 7); g.fill() }
  } else if (bag) {
    g.beginPath(); g.moveTo(-34, -54); g.lineTo(-30, -22); g.lineTo(-4, -20); g.moveTo(34, -54); g.lineTo(30, -22); g.lineTo(4, -20); g.stroke()
    g.fillStyle = '#D4AF37'; g.beginPath(); g.roundRect(-24, -36, 48, 32, 4); g.fill(); g.fillStyle = '#78350F'; g.font = '800 24px Inter'; g.textAlign = 'center'; g.save(); if (flip) g.scale(-1, 1); g.fillText('$', 0, -11); g.restore()
  } else { // raising a gun at you
    const k = Math.min(1, aim), gx = 24 - k * 16, gy = -26 - k * 34
    g.beginPath(); g.moveTo(-34, -54); g.lineTo(-24, -24); g.lineTo(gx - 6, gy + 6); g.moveTo(34, -54); g.lineTo(34, -26 - k * 10); g.lineTo(gx + 4, gy + 8); g.stroke()
    g.fillStyle = sk; g.beginPath(); g.arc(gx, gy + 5, 8, 0, 7); g.fill()
    g.fillStyle = '#0C0A09'; g.strokeStyle = '#A8A29E'; g.lineWidth = 1.6
    const r = big ? 9.5 : 7
    g.beginPath(); g.roundRect(gx - r, gy - r * 1.5, r * 2, r * 2.3, 3); g.fill(); g.stroke()
    if (big) { g.beginPath(); g.arc(gx, gy + 13, 11, 0, 7); g.fill(); g.stroke() }
    g.fillStyle = '#000'; g.beginPath(); g.arc(gx, gy - 3, r * 0.52, 0, 7); g.fill(); g.stroke()
    if (fire) { g.shadowColor = '#FDBA74'; g.shadowBlur = 30; g.fillStyle = '#FFF7D6'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283, q = i % 2 ? 9 : 30; g.lineTo(gx + Math.cos(a) * q, gy - 3 + Math.sin(a) * q) } g.fill(); g.shadowBlur = 0 }
  }
  g.restore()
}
export const PERSON_H = 136
