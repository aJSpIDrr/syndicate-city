// Weekend invasions: a crew from out of town attacks the whole city, Friday evening to Sunday night.
// Four of them take turns. Each one changes the rules of the game while it runs.
export const INVASION_TIME = {
  first: Date.UTC(2026, 11, 25, 18), // Friday 25 December 2026, 18:00 UTC (20:00 in South Africa)
  every: 7 * 86400000,
  hours: 52, // until Sunday 22:00 UTC (midnight in South Africa)
}
// `rules` are bonuses (same keys as perks) that every player gets while the invasion is on.
// `rush` = the first 10 minutes of every hour: hits on the invaders count double.
export const INVASIONS = [
  {
    id: 'whiteout', title: 'Whiteout', gang: 'The Volkov Bratva', home: 'Siberia', leader: 'Viktor "Winter" Volkov', portrait: 'firm/rank-08', place: 'skyline',
    color: '#7DD3FC', dark: '#0B2A3F', item: 'i_whiteout', rush: 'Blizzard',
    news: 'City frozen solid as Siberian crew rolls in',
    quote: 'In my country, this is summer.',
    rules: { energyRegen: 0.5, healthRegen: -0.5, staminaRegen: -0.2 },
    rulesText: ['Energy refills 50% faster', 'The cold bites: Health comes back at half speed', 'Stamina refills 20% slower'],
  },
  {
    id: 'jackpot', title: 'Jackpot', gang: 'The High Rollers', home: 'Las Vegas', leader: 'Johnny "Jackpot" Valentine', portrait: 'families/rank-07', place: 'monaco',
    color: '#FACC15', dark: '#3F2A05', item: 'i_jackpot', rush: 'Lucky Hour', special: 'slots',
    news: 'Vegas crew turns every street into a casino',
    quote: 'Spin it, sweetheart. The house is feeling generous.',
    rules: { loot: 0.25 },
    rulesText: ['Every job spins the reels: from bust up to 10x the cash', '+25% loot chance', 'Matching reels light up the whole screen'],
  },
  {
    id: 'blackout', title: 'Blackout', gang: 'The Midnight Outfit', home: 'Chicago', leader: '"Lights-Out" Louie Marrone', portrait: 'families/rank-03', place: 'midtown',
    color: '#A78BFA', dark: '#12091F', item: 'i_blackout', rush: 'Total Darkness', special: 'dark',
    news: 'Power cut across the city, looters everywhere',
    quote: 'Funny what people do when nobody can see.',
    rules: { jobCash: 0.4, loot: 0.5, bankFeeCut: -0.1 },
    rulesText: ['No lights, no witnesses: +40% job cash and +50% loot chance', 'Banks run on a generator: the laundering fee is much higher', 'You play by flashlight'],
  },
  {
    id: 'warzone', title: 'Warzone', gang: 'The Iron Convoy', home: 'the Eastern Front', leader: 'Major Dirk "Warhead" Kessler', portrait: 'syndicate/rank-04', place: 'docks',
    color: '#FB7185', dark: '#3B0A0A', item: 'i_warzone', rush: 'Air Raid',
    news: 'Mercenary convoy shells the waterfront',
    quote: 'We were paid to flatten it. So we flatten it.',
    rules: { crit: 0.1, pvpCash: 0.5, staminaRegen: 0.5, worldDamage: 0.25, jobCash: -0.15 },
    rulesText: ['+10% crit chance, +50% cash from fights, +25% boss damage', 'Stamina refills 50% faster', 'Business is bad: jobs pay 15% less'],
  },
]

// Six places the invaders attack. `lost` applies to everyone while the invaders control 50% or more.
export const FRONTS = [
  { id: 'docks', name: 'The Docks', place: 'docks', lost: { loot: -0.3 }, lostText: '30% less loot' },
  { id: 'bank', name: 'First City Bank', place: 'downtown', lost: { bankFeeCut: -0.05 }, lostText: 'Higher laundering fee' },
  { id: 'power', name: 'Power Station', place: 'eastend', lost: { energyRegen: -0.2 }, lostText: 'Energy refills slower' },
  { id: 'hospital', name: "St. Lucia's Hospital", place: 'jozi', lost: { healthRegen: -0.3 }, lostText: 'Health refills slower' },
  { id: 'casino', name: 'The Grand Casino', place: 'monaco', lost: { propertyIncome: -0.25 }, lostText: '25% less property income' },
  { id: 'cityhall', name: 'City Hall', place: 'skyline', lost: { jobCash: -0.1 }, lostText: '10% less job cash' },
]
export const LOST_AT = 50

export const DEFENSE = {
  quick: { energy: 8, units: 2 },
  shootout: { energy: 10, stamina: 2, units: 3, bonusUnits: 9, fullHits: 32, secs: 30 }, // 3 units for showing up, up to 9 more for good shooting
  frontPerUnit: 2.5, // how much a unit pushes the invaders back at that place (in %)
  growPerHour: 3, // the invaders take back this % an hour, more with more defenders
  savedWaves: 3, // the third wave is the leader himself: beat him and the city is saved
  waveBase: [45, 60, 90], waveGrow: 1.25, perDefender: 0.3,
  rushMinutes: 10,
  victory: { gold: 20, cash: 1500, minUnits: 10 }, // cash x level
  sacked: { gold: 5, minUnits: 10 },
}
export const WAVE_NAMES = ['The Scouts', 'The Heavy Crews', 'The Boss']

// Personal rewards. Cash is multiplied by your level. The last one gives the invasion's own item.
export const DEFENDER_GOALS = [
  { at: 50, gold: 3, cash: 150 },
  { at: 150, gold: 5, cash: 400 },
  { at: 350, gold: 8, cash: 900 },
  { at: 700, gold: 12, cash: 1800 },
  { at: 1200, gold: 15, cash: 3000, item: true },
]
export const REPEAT_GOLD = 30

// The jackpot weekend: chance and payout of each spin (average about 1.35x)
export const REELS = ['cherry', 'dice', 'ace', 'bar', 'seven']
export const SPINS = [
  { id: 'jackpot', chance: 0.01, mult: 10 },
  { id: 'three', chance: 0.06, mult: 4 },
  { id: 'pair', chance: 0.28, mult: 1.5 },
  { id: 'none', chance: 0.65, mult: 0.9 },
]

export const AMBUSH = { chance: 0.07, waitMinutes: 4, seconds: 90, stealPct: 0.03 }
const LINES = {
  whiteout: ['Two men in fur coats step out of the snow.', 'A black sled truck blocks the road. The doors open.'],
  jackpot: ['A man in a gold suit flips a coin at you. "Heads, you pay."', 'Three card sharks close the door behind you.'],
  blackout: ['You hear a gun cock somewhere in the dark.', 'A flashlight hits your face. Then another.'],
  warzone: ['A half-track smashes through the fence. Soldiers jump out.', 'Laser dots appear on your jacket.'],
}
export const ambushLines = (id) => LINES[id]

const item = (id, category, name, atk, def, sprite, inv) => ({ id, category, name, rarity: 'legendary', atk, def, price: 0, upkeep: 0, unique: true, event: true, sprite, source: `${inv} (weekend invasion)` })
export const INVASION_ITEMS = [
  item('i_whiteout', 'armor', "Volkov's Winter Coat", 34, 82, 'trench', 'Whiteout'),
  item('i_jackpot', 'weapon', 'The House Always Wins', 84, 26, 'pistol45', 'Jackpot'),
  item('i_blackout', 'vehicle', 'Midnight Getaway Car', 72, 52, 'musclecar', 'Blackout'),
  item('i_warzone', 'vehicle', 'Iron Convoy Half-Track', 58, 78, 'tank', 'Warzone'),
]
