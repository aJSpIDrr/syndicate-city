// The Wardrobe: looks a boss can wear on their portrait and boss card. They never change any stats.
// Every look is either bought with Gold (`gold`) or earned (`need` text + `test`). Tests only use numbers that
// can't go down again, so a look that was earned stays earned. Crowns and badges have art in
// public/art/style/<slot>_<id>.webp; edges are two metal colours (light, dark) and titles are plain text.
import { BOSS_SETS, PIECES, pieceId } from './sets.js'
import { MANSION_PIECES } from './mansion.js'

const lv = (n) => ({ need: `Reach Level ${n}`, test: (s) => s.level >= n })
const stat = (key, n, need) => ({ need, test: (s) => (s.stats?.[key] || 0) >= n })
const gold = (n) => ({ gold: n })
const bosses = (n) => ({ need: n === 1 ? 'Beat a district boss' : `Beat ${n} district bosses`, test: (s) => Object.values(s.bosses || {}).filter((b) => b.defeated).length >= n })
const fullSets = (s) => BOSS_SETS.filter((b) => PIECES.every((p) => { const id = pieceId(b.id, p); return s.inventory?.[id] > 0 || s.hq?.gear?.includes(id) })).length

export const SLOTS = [
  { id: 'frame', name: 'Edge', none: 'Family colours' },
  { id: 'crown', name: 'Crown', none: 'No crown' },
  { id: 'badge', name: 'Badge', none: 'No badge' },
  { id: 'plate', name: 'Title', none: 'No title' },
]

const look = (slot, id, name, how) => ({ slot, id, key: `${slot}_${id}`, name, ...how })
export const LOOKS = [
  look('frame', 'roses', 'Rose Gold', { ...lv(10), edge: ['#F3B7A4', '#8C4A3C'] }),
  look('frame', 'brass', 'Old Brass', { ...stat('fightsWon', 100, 'Win 100 fights'), edge: ['#D9B36A', '#5C4320'] }),
  look('frame', 'casino', 'Casino Red and Gold', { ...gold(60), edge: ['#F0C75E', '#9B1C26'] }),
  look('frame', 'skulls', 'Sterling Silver', { ...stat('worldKills', 10, 'Take down 10 World Enemy leaders'), edge: ['#E1E7EB', '#5B646C'] }),
  look('frame', 'crimson', 'Crimson Steel', { ...stat('fightsWon', 1000, 'Win 1,000 fights'), edge: ['#E0555F', '#5A1018'] }),
  look('frame', 'lions', 'Solid Gold', { ...gold(150), edge: ['#FFE28A', '#A87A12'] }),
  look('frame', 'diamond', 'Diamond', { ...gold(400), edge: ['#F4FBFF', '#6FA8C9'] }),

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
]
export const getLook = (slot, id) => LOOKS.find((l) => l.slot === slot && l.id === id)
