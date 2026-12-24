import { unlockAudio } from './game/sound'
import { ONLINE } from './game/online'
import { INVASIONS } from './data/invasions'
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

unlockAudio()
// Offline game only: add ?invasion=whiteout (or jackpot, blackout, warzone) to the address to try one right now
const tryOut = new URLSearchParams(location.search).get('invasion')
if (tryOut && !ONLINE && INVASIONS.some((x) => x.id === tryOut)) globalThis.__INVASION = { id: tryOut, starts: Date.now() - 3600000 }

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)

// Offline + install support (production builds only)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {}))
}
