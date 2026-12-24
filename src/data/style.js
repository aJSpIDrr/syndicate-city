// The Wardrobe: looks a boss can wear on their portrait and boss card. They never change any stats.
// Every look is either bought with Gold (`gold`) or earned (`need` text + `test`). Tests only use numbers that
// can't go down again, so a look that was earned stays earned. Art: public/art/style/<slot>_<id>.webp (backdrops .jpg)
import { COLLECTIONS } from './content.js'
import { BOSS_SETS, PIECES, pieceId } from './sets.js'
import { MANSION_PIECES } from './mansion.js'

const lv = (n) => ({ need: `Reach Level ${n}`, test: (s) => s.level >= n })
const stat = (key, n, need) => ({ need, test: (s) => (s.stats?.[key] || 0) >= n })
const gold = (n) => ({ gold: n })
const bosses = (n) => ({ need: n === 1 ? 'Beat a district boss' : `Beat ${n} district bosses`, test: (s) => Object.values(s.bosses || {}).filter((b) => b.defeated).length >= n })
const fullSets = (s) => BOSS_SETS.filter((b) => PIECES.every((p) => { const id = pieceId(b.id, p); return s.inventory?.[id] > 0 || s.hq?.gear?.includes(id) })).length

export const SLOTS = [
  { id: 'frame', name: 'Frame', none: 'Rank frame' },
  { id: 'crown', name: 'Crown', none: 'No crown' },
  { id: 'badge', name: 'Badge', none: 'No badge' },
  { id: 'plate', name: 'Nameplate', none: 'No nameplate' },
  { id: 'banner', name: 'Banner', none: 'No banner' },
  { id: 'back', name: 'Backdrop', none: 'No backdrop' },
]

const look = (slot, id, name, how) => ({ slot, id, key: `${slot}_${id}`, name, ...how })
export const LOOKS = [
  // `hole` = where the portrait shows through the frame, in % (left, top, right, bottom)
  look('frame', 'roses', 'Rose Garden', { ...lv(10), hole: [16, 17, 85, 84] }),
  look('frame', 'brass', 'Lead and Brass', { ...stat('fightsWon', 100, 'Win 100 fights'), hole: [14, 13, 87, 88] }),
  look('frame', 'casino', 'High Roller', { ...gold(60), hole: [15, 17, 84, 88] }),
  look('frame', 'skulls', 'Catacomb Silver', { ...stat('worldKills', 10, 'Take down 10 World Enemy leaders'), hole: [14, 18, 86, 82] }),
  look('frame', 'crimson', 'Crimson Rounds', { ...stat('fightsWon', 1000, 'Win 1,000 fights'), hole: [15, 14, 87, 88] }),
  look('frame', 'lions', 'The Lion\'s Share', { ...gold(150), hole: [18, 22, 82, 80] }),
  look('frame', 'diamond', 'Diamond Royale', { ...gold(400), hole: [15, 29, 85, 82] }),

  look('crown', 'laurel', 'Victor\'s Laurel', bosses(1)),
  look('crown', 'gold', 'Crown of the Streets', lv(33)),
  look('crown', 'velvet', 'Velvet Majesty', gold(80)),
  look('crown', 'sapphire', 'Sapphire Crown', gold(120)),
  look('crown', 'silver', 'Midnight Silver', bosses(6)),
  look('crown', 'onyx', 'Onyx Crown', lv(75)),
  look('crown', 'ruby', 'Black Ruby Crown', gold(200)),
  look('crown', 'bone', 'Gravedigger\'s Crown', stat('worldKills', 40, 'Take down 40 World Enemy leaders')),
  look('crown', 'diamond', 'Diamond Crown', gold(500)),
  look('crown', 'goldskull', 'Crown of the Last Boss', lv(126)),

  look('badge', 'star', 'Gold Star', stat('jobs', 100, 'Complete 100 jobs')),
  look('badge', 'spade', 'Ace of Spades', gold(40)),
  look('badge', 'bull', 'Iron Bull', lv(21)),
  look('badge', 'lion', 'Lion Shield', gold(60)),
  look('badge', 'scorpion', 'Scorpion Shield', gold(60)),
  look('badge', 'eagle', 'Golden Eagle', bosses(4)),
  look('badge', 'redstar', 'Defender of the City', stat('citySaved', 1, 'Help save the city from an invasion')),
  look('badge', 'wingskull', 'Death from Above', { need: 'Complete 2 boss sets', test: (s) => fullSets(s) >= 2 }),

  look('plate', 'prospect', 'Prospect', { need: 'Free for everyone', test: () => true }),
  look('plate', 'soldier', 'Soldier', lv(10)),
  look('plate', 'enforcer', 'Enforcer', stat('fightsWon', 250, 'Win 250 fights')),
  look('plate', 'leader', 'Family Leader', { need: 'Found your own Family', test: (s) => !!(s.clan || s.clanParked) }),
  look('plate', 'capo', 'Capo', lv(33)),
  look('plate', 'veteran', 'Veteran', stat('jobs', 1000, 'Complete 1,000 jobs')),
  look('plate', 'underboss', 'Underboss', lv(60)),
  look('plate', 'boss', 'Boss', bosses(8)),
  look('plate', 'legend', 'Legend', lv(108)),
  look('plate', 'don', 'Don', { need: 'Finish every room of your mansion', test: (s) => MANSION_PIECES.every((p) => s.mansion?.[p.id]) }),

  look('banner', 'rifles', 'Crossed Rifles', lv(5)),
  look('banner', 'fist', 'Iron Fist', stat('fightsWon', 50, 'Win 50 fights')),
  look('banner', 'torii', 'Blossom Gate', gold(50)),
  look('banner', 'bull', 'Black Bull', gold(50)),
  look('banner', 'eagle', 'Eagle Standard', { need: 'Vault 5 collections', test: (s) => COLLECTIONS.reduce((n, c) => n + (s.collections?.[c.id] || 0), 0) >= 5 }),
  look('banner', 'lion', 'Lion Standard', gold(90)),

  look('back', 'city', 'City on Fire', stat('zonesTaken', 3, 'Capture 3 city zones')),
  look('back', 'blueskull', 'Cold Fire', gold(100)),
  look('back', 'bluewings', 'Blue Wings', lv(46)),
  look('back', 'greenskull', 'Toxic Smoke', stat('hqRaids', 25, 'Raid 25 rival HQs')),
  look('back', 'goldwings', 'Golden Wings', gold(150)),
  look('back', 'purplecrown', 'Neon Coronation', gold(300)),
]
export const getLook = (slot, id) => LOOKS.find((l) => l.slot === slot && l.id === id)
