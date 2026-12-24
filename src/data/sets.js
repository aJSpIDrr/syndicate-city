// 4-piece boss sets: one per faction, dropped by that faction's World Enemy gang.
// Owning all four pieces switches on a permanent bonus, an aura and an achievement.
export const PIECES = ['weapon', 'armor', 'vehicle', 'relic']
export const SET_MIN_LEVEL = 15 // pieces start dropping here, so they don't make the early game too easy
export const SET_DROP = { leader: 0.5, lieutenant: 0.03 } // chance of a piece you don't have yet

const set = (id, name, aura, perks, bonusText, names) => ({ id, name, aura, perks, bonusText, names })
export const BOSS_SETS = [
  set('families', "The Godfather's Regalia", { name: 'Lion Gold', color: '#F5C542' }, { defense: 0.04, maxHealth: 0.06 }, '+4% Defense, +6% Max Health',
    ['Gilded Drum Tommy', "Godfather's Brocade Suit", 'Family Crest Limousine', 'Golden Lion Medallion']),
  set('firm', "The Kingpin's Collection", { name: 'London Frost', color: '#7DB7FF' }, { pvpCash: 0.1, defense: 0.03 }, '+10% cash stolen in fights, +3% Defense',
    ['Stormglass Silencer', "Guv'nor's Tweed", 'Crimson Saloon', 'Silver Lion Seal']),
  set('yakuza', "The Oni's Oath", { name: 'Oni Crimson', color: '#FF3355' }, { attack: 0.04, crit: 0.02 }, '+4% Attack, +2% crit chance',
    ['Blood Oath Blade', 'Oni War Armor', 'Sakura Street Racer', 'Golden Oni Mask']),
  set('triad', "The Dragon Head's Fortune", { name: 'Dragon Jade', color: '#2EE6A6' }, { propertyIncome: 0.08, loot: 0.06 }, '+8% property income, +6% loot chance',
    ['Dragon Fire Rifle', 'Imperial Dragon Silk', 'Dragon Flame Coupe', 'Dragon Pearl']),
  set('syndicate', "The Grootbaas' Hoard", { name: 'Highveld Amber', color: '#FF9F2E' }, { jobCash: 0.06, vehicle: 0.06 }, '+6% job cash, +6% vehicle stats',
    ['Engraved Bush Shotgun', 'Bushveld Battle Vest', 'Gold Convoy Truck', 'Golden Rhino']),
  set('sinaloa', "The Scorpion's Tribute", { name: 'Desert Violet', color: '#B26BFF' }, { energyRegen: 0.06, weapon: 0.05 }, '+6% Energy regen, +5% weapon stats',
    ['Gilded Desert Carbine', 'Golden Skull Plate', 'Scorpion Gunship', 'Golden Scorpion']),
]
const STATS = { weapon: [85, 35], armor: [32, 92], vehicle: [76, 74], relic: [0, 0] }
export const pieceId = (setId, piece) => `s_${setId}_${piece}`
export const SET_ITEMS = BOSS_SETS.flatMap((b) => PIECES.map((p, i) => ({
  id: pieceId(b.id, p), category: p, name: b.names[i], rarity: 'legendary', atk: STATS[p][0], def: STATS[p][1],
  price: 0, upkeep: 0, unique: true, set: b.id, sprite: { weapon: 'shotgun', armor: 'tacsuit', vehicle: 'armoredsedan', relic: 'bat' }[p],
})))
export const getSet = (id) => BOSS_SETS.find((b) => b.id === id)

// ---- Extra contraband and collections ----
const c = (id, name, rarity) => ({ id, name, rarity })
export const EXTRA_CONTRABAND = [
  c('cards', 'Marked Aces', 'common'), c('roulette', 'Rigged Roulette Wheel', 'uncommon'), c('chess', 'Golden Chess Set', 'rare'),
  c('cigars', 'Humidor of Cigars', 'common'), c('decanter', 'Crystal Decanter', 'uncommon'), c('gramophone', 'Brass Gramophone', 'rare'),
  c('fedora', 'Rose Fedora', 'uncommon'), c('watch', 'Gold Wristwatch', 'rare'), c('medallion', 'Lion Medallion', 'epic'),
  c('handprint', 'Bloody Handprint', 'uncommon'), c('photograph', 'Old Gang Photograph', 'rare'), c('mask', 'Cracked Porcelain Mask', 'epic'),
  c('glassrose', 'Rose Under Glass', 'epic'), c('goldlion', 'Golden Lion Statue', 'epic'), c('crown', 'Stolen Crown', 'legendary'),
]
export const EXTRA_COLLECTIONS = [
  { id: 'highroller', name: 'High Roller Set', parts: ['cards', 'roulette', 'chess'], reward: { maxStamina: 1 }, rewardText: '+1 Max Stamina' },
  { id: 'smokingroom', name: 'Smoking Room Set', parts: ['cigars', 'decanter', 'gramophone'], reward: { maxHealth: 20 }, rewardText: '+20 Max Health' },
  { id: 'gentleman', name: "Gentleman's Set", parts: ['fedora', 'watch', 'medallion'], reward: { attack: 10, defense: 10 }, rewardText: '+10 Attack, +10 Defense' },
  { id: 'coldcase', name: 'Cold Case Set', parts: ['handprint', 'photograph', 'mask'], reward: { defense: 20 }, rewardText: '+20 Defense' },
  { id: 'crownjewels', name: 'Crown Jewels Set', parts: ['glassrose', 'goldlion', 'crown'], reward: { attack: 20, defense: 20, maxEnergy: 5 }, rewardText: '+20 Attack, +20 Defense, +5 Max Energy' },
]
// Second loot drop on each district's extra jobs (in job order).
export const EXTRA_JOB_LOOT = {
  docks: ['cards', 'cards', 'cigars', 'cards', 'cigars'],
  midtown: ['cards', 'decanter', 'fedora', 'cards', 'cigars'],
  eastend: ['cigars', 'fedora', 'roulette', 'decanter', 'handprint'],
  downtown: ['handprint', 'photograph', 'watch', 'chess', 'fedora'],
  shinjuku: ['roulette', 'watch', 'handprint', 'gramophone', 'chess'],
  kowloon: ['roulette', 'gramophone', 'fedora', 'medallion', 'photograph'],
  jozi: ['watch', 'photograph', 'medallion', 'glassrose', 'chess'],
  border: ['photograph', 'mask', 'medallion', 'goldlion', 'mask'],
  miami: ['gramophone', 'mask', 'glassrose', 'medallion', 'goldlion'],
  monaco: ['roulette', 'chess', 'glassrose', 'goldlion', 'crown'],
  dubai: ['watch', 'medallion', 'goldlion', 'glassrose', 'crown'],
  skyline: ['mask', 'glassrose', 'goldlion', 'crown', 'crown'],
}
export const LOOT_CHANCE = { common: 0.07, uncommon: 0.06, rare: 0.05, epic: 0.04, legendary: 0.03 }
