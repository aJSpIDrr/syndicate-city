// Late-game districts (after The Border), their jobs, bosses and trophies, and the top Gold Exclusives.
export const LATE_DISTRICTS = [
  { id: 'miami', name: 'Palm Coast', city: 'Miami', level: 50, tint: '#0F4C5C' },
  { id: 'monaco', name: 'Harbour of Kings', city: 'Monaco', level: 70, tint: '#1B2A49' },
  { id: 'dubai', name: 'The Private Airfield', city: 'Dubai', level: 90, tint: '#5C3D1E' },
  { id: 'skyline', name: 'The Commission', city: 'New York', level: 110, tint: '#3A1C4A' },
]
const con = (id, chance) => [{ kind: 'contraband', id, chance }]
// [id, district, name, energy, cashMin, cashMax, xp, req, drops, mastery]
export const LATE_JOBS = [
  ['velvetrope', 'miami', 'Take Over the Velvet Rope Club', 54, 24000, 34000, 162, { family: 45 }, con('decanter', 0.1), 'attack'],
  ['yachtparty', 'miami', 'Rob a Yacht Party', 57, 26000, 36500, 172, { items: { speedboat: 15 } }, con('jewels', 0.12), 'defense'],
  ['villa', 'miami', 'Storm a Rival\'s Villa', 60, 28000, 39000, 182, { family: 60, items: { swatvest: 20 } }, con('firearms', 0.12), 'energy'],
  ['baccarat', 'monaco', 'Rig the High-Limit Baccarat Table', 58, 38000, 54000, 188, { family: 70 }, con('roulette', 0.12), 'attack'],
  ['regatta', 'monaco', 'Fix the Royal Regatta', 61, 40000, 58000, 199, { items: { sportscar: 25 } }, con('plates', 0.12), 'defense'],
  ['vaultmonaco', 'monaco', 'Empty the Casino Vault', 64, 43000, 62000, 210, { family: 85, items: { lmg: 25 } }, con('bullion', 0.14), 'energy'],
  ['goldflight', 'dubai', 'Land a Midnight Gold Flight', 62, 62000, 88000, 218, { family: 100 }, con('bullion', 0.15), 'attack'],
  ['towerheist', 'dubai', 'Crack a Penthouse Safe Room', 65, 66000, 93000, 230, { items: { helicopter: 25 } }, con('jewels', 0.15), 'defense'],
  ['armsfair', 'dubai', 'Hijack the Arms Fair', 68, 70000, 99000, 242, { family: 120, items: { armoredtruck: 40 } }, con('firearms', 0.15), 'energy'],
  ['senator', 'skyline', 'Put a Senator on the Payroll', 66, 98000, 140000, 252, { family: 140 }, con('evidence', 0.15), 'attack'],
  ['stockex', 'skyline', 'Shake Down the Stock Exchange', 69, 104000, 148000, 265, { items: { tacsuit: 60 } }, con('plates', 0.15), 'defense'],
  ['commission', 'skyline', 'Call a Sit-Down of the Five Bosses', 72, 110000, 158000, 279, { family: 170, items: { tank: 30 } }, con('briefcase', 0.15), 'energy'],
]
export const LATE_EXTRA_JOBS = {
  miami: ['Collect From the Beach Bars', 'Swap a Shipment of Luxury Cars', 'Raid a Smuggler\'s Boathouse', 'Skim the Hotel Tills', 'Hit the Art Fair'],
  monaco: ['Shadow a Diamond Courier', 'Bribe the Harbour Master', 'Fence a Stolen Necklace', 'Race for Pink Slips', 'Board a Billionaire\'s Yacht'],
  dubai: ['Smuggle Gold in Spare Parts', 'Tap a Tycoon\'s Phone', 'Steal a Supercar Fleet', 'Forge Customs Papers', 'Take the Control Tower'],
  skyline: ['Buy a Judge', 'Plant a Man in the Mayor\'s Office', 'Empty an Evidence Locker', 'Seize a Newspaper', 'Settle an Old Commission Debt'],
}
export const LATE_EXTRA_DROPS = { miami: 'jewels', monaco: 'plates', dubai: 'bullion', skyline: 'firearms' }

export const LATE_BOSSES = {
  miami: { name: 'Rosalind Vane, the Red Duchess', level: 75, energy: 56, reward: { gold: 40, cash: 1500000, item: 't_fur' } },
  monaco: { name: 'The Croupier', level: 92, energy: 60, reward: { gold: 50, cash: 3000000, item: 't_yacht' } },
  dubai: { name: 'Mr. Sterling, Head of Security', level: 108, energy: 64, reward: { gold: 60, cash: 6000000, item: 't_fighter' } },
  skyline: { name: 'The Chairman of the Commission', level: 124, energy: 70, reward: { gold: 100, cash: 12000000, item: 't_chicago' } },
}
// id, category, name, attack, defense, built-in drawing
export const LATE_TROPHIES = [
  ['t_fur', 'armor', "The Duchess's Golden Fur", 44, 100, 'trench'],
  ['t_yacht', 'vehicle', "The Croupier's Superyacht", 105, 95, 'speedboat'],
  ['t_fighter', 'vehicle', 'Decommissioned Fighter Jet', 140, 90, 'helicopter'],
  ['t_chicago', 'weapon', "The Chairman's Tommy Gun", 135, 60, 'shotgun'],
]
// id, category, name, attack, defense, Gold, level, built-in drawing
export const LATE_EXCLUSIVES = [
  ['x_silencer', 'weapon', 'Ivory Silencer', 120, 45, 80, 50, 'pistol45'],
  ['x_rifle', 'weapon', 'Red Dot Royal Rifle', 160, 60, 130, 85, 'sniper'],
  ['x_rose', 'armor', 'Black Rose Jacket', 45, 140, 80, 50, 'leather'],
  ['x_skull', 'armor', 'Gold Skull Battle Armor', 60, 190, 130, 85, 'tacsuit'],
  ['x_hyper', 'vehicle', 'Midnight Hypercar', 135, 105, 85, 50, 'musclecar'],
  ['x_goldheli', 'vehicle', 'Gold Crest Helicopter', 170, 150, 140, 85, 'helicopter'],
  // Heavy gear (update 1.30)
  ['x_skullgun', 'weapon', 'Black Skull Shotgun', 108, 40, 65, 40, 'shotgun'],
  ['x_shark', 'weapon', 'Shark-Mouth Launcher', 138, 52, 105, 65, 'sniper'],
  ['x_minigun', 'weapon', 'Boardwalk Minigun', 200, 72, 190, 100, 'ak47'],
  ['x_midnight', 'armor', 'Midnight Trench and Fedora', 40, 126, 65, 40, 'trench'],
  ['x_goldsuit', 'armor', 'Golden Wedding Suit', 52, 163, 105, 65, 'trench'],
  ['x_crimson', 'armor', 'Crimson Power Armor', 75, 230, 190, 100, 'tacsuit'],
  ['x_hotrod', 'vehicle', 'Skull Hot Rod', 118, 97, 70, 40, 'musclecar'],
  ['x_goldyacht', 'vehicle', 'Golden Empress Yacht', 152, 126, 112, 65, 'speedboat'],
  ['x_streettank', 'vehicle', 'Crimson Street Tank', 205, 185, 200, 100, 'helicopter'],
]
