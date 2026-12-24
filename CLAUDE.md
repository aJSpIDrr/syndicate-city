# Syndicate City

2D browser crime RPG (Mafia-Wars style) from the GDD in the owner's Google Drive (Three Legends Studio → Syndicate City).
The owner is **not a programmer**: explain in plain language, give click-by-click steps for anything they must do,
work in small steps, test each one and commit after it. Pushing to `main` updates the live game (Render auto-deploy).

## Stack
- React 18 + Vite 5 + Tailwind 3 + lucide-react (`src/`). Build `npm run build`, play `npm run dev`.
- Game rules are pure JS shared by browser and server: `src/game/engine.js` (core), `clan.js` (Families), `hq.js`
  (HQ + Turf Wars), `gifts.js`, `actions.js` (whitelist `ACTIONS`, `DEV_ACTIONS`, `cleanArgs`).
- Content: `src/data/*.js` (`content.js` jobs/items/districts/bosses/`SIG_TIERS`, `factions.js` ranks/`RANK_LEVELS`,
  `hq.js`, `clan.js`, `changelog.js`, `lategame.js` districts 9-12, `sets.js`, `events.js` weekly events, `pvp.js`,
  `style.js` Wardrobe looks (cosmetic only, `state.wear`), `mansion.js` rooms and party).
- Server: `server/app.mjs` (Node http, bearer tokens, scrypt), `db.mjs` (pg when `DATABASE_URL` is set, else PGlite),
  `world.mjs` (shared world: zones, family_wars, hq_raids), `pvp.mjs` (fights, bounties, leaderboard), `families.mjs`
  (real Family members, Family bosses; a member's own Family waits in `state.clanParked`), `mail.mjs` (Resend). Production refuses to start without `DATABASE_URL`.
- Weekend invasions (Fri 18:00 to Sun 22:00 UTC, four take turns): `src/data/invasions.js`, `src/game/invasion.js`; screens `InvasionTab`, `Shootout`,
  `Cinematic`, `InvasionFx`; canvas effects `src/fx/`; synth sound and music `src/game/sound.js`. Try one offline: `npm run dev`, then add `?invasion=whiteout`.
- PC side panels (from 1280px one, from 1500px two): `SidePanels.jsx`, choices in `src/game/sides.js`; `.wide` and `.page-sides` in index.css.
- Online mode when `VITE_API_URL` is set, or on github.io/onrender.com hosts (`DEFAULT_API` in `src/game/online.js`
  = `https://syndicate-city-eu.onrender.com`, Frankfurt, next to the Neon database). Otherwise offline (localStorage).

## Rules
- Tests: `npm run test:server` (server, gifts, auth, world, speed, content, online, invasion, style, sides tests; all must PASS). Balance bot: `node tools/sim.mjs <faction> <hours>`.
  Check pacing with the sim after any balance change.
- Save changes need a migration in `migrate()` (engine.js); never wipe saves. Saves have versions (`sigV` etc.).
- Server saves use one-query load/save with a `rev` check (`quickPlayer`, `loadFast`/`saveFast` in world.mjs);
  every write to `players.state` must bump `rev`.
- Every player-visible change: add an entry at the top of `src/data/changelog.js`.
- Art: `public/art/**`, wired in `src/assetMap.js` (`ASSET_MAP`); missing art falls back to SVG. New art arrives in the
  Drive Art folder; `docs/ART_LIST.md` lists sizes.
- Enemies are always mafia-type people: no animals, monsters or supernatural figures (statues and emblems as items are fine).
- Original content only: no real people's names (the Sinaloa mentor is Don Aurelio).
- Never commit secrets (Neon URL, Resend key go in Render env vars). Hosting steps: `docs/DEPLOY.md`.
- Signature weapon Mk. N unlocks at faction Rank N (`SIG_TIERS` built from `RANK_LEVELS`).
- A district opens only after every job in the previous one has Bronze mastery and its boss is beaten (`districtLock`).
