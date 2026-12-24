// ART ASSET CONFIG (GDD §8.2)
// Drop image URLs here (e.g. '/art/families/rank-1.png' placed in /public/art/...).
// Any slot left as null falls back to the built-in SVG/CSS art, so the game is fully playable without art.
//
// Example:
//   rankAvatars.families[1] = './art/families/rank-01.png'
//   signatureWeapons.yakuza = './art/weapons/katana.png'

const tenSlots = () => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [i + 1, null]))
const factionIds = ['families', 'firm', 'yakuza', 'triad', 'syndicate', 'sinaloa']
const perFaction = (fn) => Object.fromEntries(factionIds.map((id) => [id, fn(id)]))

export const ASSET_MAP = {
  pageBackgrounds: perFaction(() => null), // 1920x1080, behind the whole game (darkened automatically)
  headerBanners: perFaction(() => null), // 2400x240, the title strip at the top (falls back to factionBanners)
  factionBanners: perFaction(() => null), // 1200x360, faction select cards
  mentors: perFaction(() => null), // 512x512 square
  bosses: {}, // [districtId] 512x512 square boss portraits
  rankAvatars: perFaction(() => tenSlots()), // [factionId][1..10], square portraits
  signatureWeapons: perFaction(() => null), // 128x128, used for every tier unless signatureWeaponTiers has one
  signatureWeaponTiers: perFaction(() => tenSlots()), // [factionId][1..10], one image per forge tier
  items: {}, // [itemId] 128x128
  contraband: {}, // [contrabandId] 128x128
  jobBanners: {}, // [jobId] 400x150
  districts: {}, // [districtId]
  properties: {}, // [propertyId]
}

// Roster art cut from the Drive atlases (public/art/<faction>/rank-NN.jpg, weapon-NN.jpg)
const fill = (faction, kind, slot) => { for (let i = 1; i <= 10; i++) slot[faction][i] = `./art/${faction}/${kind}-${String(i).padStart(2, '0')}.jpg` }
for (const f of ['families', 'syndicate', 'firm', 'triad', 'yakuza', 'sinaloa']) fill(f, 'rank', ASSET_MAP.rankAvatars)
for (const f of ['families', 'syndicate', 'firm', 'yakuza', 'sinaloa']) fill(f, 'weapon', ASSET_MAP.signatureWeaponTiers)
fill('triad', 'blade', ASSET_MAP.signatureWeaponTiers) // cleaver Mk I–V, butterfly knife Mk VI–X

// Backgrounds & scenes (public/art/scenes/)
ASSET_MAP.pageBackgrounds.families = './art/scenes/families-bg.jpg'
ASSET_MAP.headerBanners.families = './art/scenes/families-header.jpg'
ASSET_MAP.factionBanners.families = './art/scenes/families-card.jpg'
ASSET_MAP.districts.docks = './art/scenes/docks.jpg'
ASSET_MAP.districts.midtown = './art/scenes/midtown.jpg'
for (const f of ['firm', 'yakuza', 'triad', 'syndicate', 'sinaloa']) {
  ASSET_MAP.pageBackgrounds[f] = `./art/scenes/${f}-bg.jpg`
  ASSET_MAP.headerBanners[f] = `./art/scenes/${f}-header.jpg`
  ASSET_MAP.factionBanners[f] = `./art/scenes/${f}-card.jpg`
}
for (const d of ['eastend', 'downtown', 'shinjuku', 'kowloon', 'jozi', 'border']) ASSET_MAP.districts[d] = `./art/scenes/${d}.jpg`

// Item, contraband, place and character art (public/art/items, places, people)
const ITEM_ART = ['bat', 'bat_spiked', 'switchblade', 'revolver', 'shotgun', 'pistol45', 'grenade', 'sniper', 'trench', 'leather', 'kevlar', 'gasmask', 'tacsuit',
  'modelt', 'pickup', 'motorcycle', 'musclecar', 'armoredsedan', 'hearse', 'speedboat', 'helicopter',
  'crossbow', 'uzi', 'ak47', 'm4', 'chainsaw', 'flamethrower', 'lmg', 'militaryjacket', 'helmet', 'policevest', 'riothelmet', 'dragonjacket', 'swatvest',
  'suv', 'policecar', 'ambulance', 'sportscar', 'armoredtruck', 'firetruck', 'tank',
  'knuckles', 'molotov', 'riotshield', 'limodoor', 'nvg', 'x_machete', 'x_mink', 'x_limo',
  't_cane', 't_bowler', 't_bentley', 't_tanto', 't_junk', 't_vest', 'w_blackhand', 'w_ironcrown', 'w_redlotus', 'w_ninedragons', 'w_goldreef', 'w_fantasmas',
  'x_tommy', 'x_rpg', 'x_tux', 'x_jugg', 'x_weave', 'x_roadster', 'x_yacht', 'x_jet', 'x_eagle', 't_hook', 't_gunship']
for (const id of ITEM_ART) ASSET_MAP.items[id] = `./art/items/${id}.jpg`
for (const id of ['cigarettes', 'alcohol', 'briefcase', 'plates', 'bullion', 'firearms', 'jewels', 'evidence']) ASSET_MAP.contraband[id] = `./art/items/c_${id}.jpg`
for (const id of ['newsstand', 'laundromat', 'speakeasy', 'nightclub', 'casino', 'shipping']) ASSET_MAP.properties[id] = `./art/places/p_${id}.jpg`
for (const id of ['docks', 'midtown', 'eastend', 'downtown', 'shinjuku', 'kowloon', 'jozi', 'border']) {
  ASSET_MAP.districts[id] = `./art/places/${id}.jpg`
  ASSET_MAP.bosses[id] = `./art/people/boss_${id}.jpg`
}
for (const id of factionIds) ASSET_MAP.mentors[id] = `./art/people/mentor_${id}.jpg`
// Faction group portraits and the Yakuza / Sinaloa signature weapons (public/art/factions/)
ASSET_MAP.factionGroups = perFaction((id) => `./art/factions/group_${id}.jpg`)
ASSET_MAP.signatureWeapons.yakuza = './art/factions/weapon_yakuza.jpg'
ASSET_MAP.signatureWeapons.sinaloa = './art/factions/weapon_sinaloa.jpg'
// Boss sets, extra collections, event prizes and late-game art (public/art/sets, public/art/loot)
for (const f of factionIds) for (const p of ['weapon', 'armor', 'vehicle', 'relic']) ASSET_MAP.items[`s_${f}_${p}`] = `./art/sets/${f}_${p}.jpg`
for (const id of ['cards', 'roulette', 'chess', 'cigars', 'decanter', 'gramophone', 'fedora', 'watch', 'medallion', 'handprint', 'photograph', 'mask', 'glassrose', 'goldlion', 'crown']) ASSET_MAP.contraband[id] = `./art/loot/c_${id}.jpg`
for (const id of ['e_bat', 'e_coil', 'e_exo', 'e_bike', 'e_dagger', 'e_humvee', 't_fur', 't_yacht', 't_fighter', 't_chicago', 'x_rifle', 'x_silencer', 'x_skull', 'x_rose', 'x_hyper', 'x_goldheli',
  'x_skullgun', 'x_shark', 'x_minigun', 'x_midnight', 'x_goldsuit', 'x_crimson', 'x_hotrod', 'x_goldyacht', 'x_streettank']) ASSET_MAP.items[id] = `./art/loot/${id}.jpg`
for (const id of ['miami', 'monaco', 'dubai', 'skyline']) {
  ASSET_MAP.districts[id] = `./art/places/${id}.jpg`
  ASSET_MAP.bosses[id] = `./art/people/boss_${id}.jpg`
}
ASSET_MAP.familyBosses = Object.fromEntries(['hammer', 'shadow', 'madam'].map((id) => [id, `./art/loot/fb_${id}.jpg`]))
ASSET_MAP.logo = './art/logo.png'
ASSET_MAP.login = './art/login.jpg' // the four bosses at the table, behind the log-in box
export const lookUrl = (slot, id) => `./art/style/${slot}_${id}.${slot === 'back' ? 'jpg' : 'webp'}`
export const mansionUrl = (id) => `./art/mansion/${id}.jpg`
ASSET_MAP.worldLeaders = Object.fromEntries(['blackhand', 'ironcrown', 'redlotus', 'ninedragons', 'goldreef', 'fantasmas'].map((id) => [id, `./art/people/world_${id}.jpg`]))

export const sigWeaponUrl = (factionId, tier) => ASSET_MAP.signatureWeaponTiers[factionId]?.[tier] || ASSET_MAP.signatureWeapons[factionId] || null

export const avatarUrl = (factionId, rank /* 0-based */) => ASSET_MAP.rankAvatars[factionId]?.[rank + 1] || null

// Weekend invasions. Until real art arrives, leaders use portraits already in the game.
// New art: public/art/invasions/<id>_boss.jpg (square) and <id>_scene.jpg (wide), then fill in the lines below.
ASSET_MAP.invasions = {
  // whiteout: { boss: './art/invasions/whiteout_boss.jpg', scene: './art/invasions/whiteout_scene.jpg' },
}
export const invasionPortrait = (inv) => ASSET_MAP.invasions[inv.id]?.boss || `./art/${inv.portrait}.jpg`
// Weekend items borrow pictures already in the game until their own art arrives
for (const [id, like] of [['i_whiteout', 'trench'], ['i_jackpot', 'pistol45'], ['i_blackout', 'musclecar'], ['i_warzone', 'tank']]) ASSET_MAP.items[id] ??= ASSET_MAP.items[like]
