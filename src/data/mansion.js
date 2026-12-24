// The Mansion: rooms filled with luxury pieces. A finished room gives a small permanent bonus.
// The first three pieces of a room cost cash, the last one costs Gold. Art: public/art/mansion/<id>.jpg
const p = (id, name, text, cost) => ({ id, name, text, ...cost })
const cash = (n) => ({ cash: n })
const gold = (n) => ({ gold: n })
export const MANSION_ROOMS = [
  { id: 'lounge', name: 'The Lounge', level: 5, perks: { energyRegen: 0.03 }, bonusText: '+3% Energy regen', pieces: [
    p('nightcap', 'The Last Nightcap', 'Poured for a guest who never finished it.', cash(4000)),
    p('ashtray', 'Crystal Ashtray', 'Every big deal in this city started over it.', cash(6000)),
    p('poker', 'High-Stakes Poker Table', 'The house always wins. This is the house.', cash(9000)),
    p('armchair', 'The Don\'s Armchair', 'Nobody else sits here. Nobody asks.', gold(10)),
  ] },
  { id: 'cabinet', name: 'Curiosity Cabinet', level: 12, perks: { loot: 0.04 }, bonusText: '+4% loot chance', pieces: [
    p('voodoo', 'Voodoo Doll', 'It looks a bit like your last landlord.', cash(12000)),
    p('luckycat', 'Golden Lucky Cat', 'It waves at money until money waves back.', cash(16000)),
    p('graffiti', 'The Crown on the Wall', 'You had the whole brick wall shipped home.', cash(22000)),
    p('teddy', 'Teddy "The Enforcer"', 'Stuffed. Suited. Never talked.', gold(15)),
  ] },
  { id: 'study', name: 'The Study', level: 20, perks: { jobXp: 0.03 }, bonusText: '+3% job XP', pieces: [
    p('deck', 'Marked Deck', 'Fifty-two cards and every one owes you.', cash(35000)),
    p('hourglass', 'The Debtor\'s Hourglass', 'Turn it over and watch them sweat.', cash(50000)),
    p('safe', 'Walk-In Safe', 'Three keys, two codes, one owner.', cash(70000)),
    p('cashcase', 'Rainy Day Suitcase', 'Cash on the left, bullion on the right.', gold(20)),
  ] },
  { id: 'garage', name: 'Garage and Runway', level: 30, perks: { vehicle: 0.03 }, bonusText: '+3% vehicle stats', pieces: [
    p('cruiser', 'Black Label Cruiser', 'Loud enough to wake a judge.', cash(110000)),
    p('classic', '1930s Town Car', 'Bullet holes filled in, stories left in.', cash(160000)),
    p('supercar', 'Red-Eye Supercar', 'Zero to alibi in three seconds.', cash(240000)),
    p('jet', 'Private Jet', 'No tickets. No customs. No questions.', gold(30)),
  ] },
  { id: 'gallery', name: 'The Gallery', level: 40, perks: { defense: 0.02 }, bonusText: '+2% Defense', pieces: [
    p('eagle', 'Golden Eagle Statue', 'It used to belong to a museum.', cash(280000)),
    p('stallion', 'Golden Stallion Statue', 'Solid gold, solid muscle, solid investment.', cash(360000)),
    p('angel', 'Avenging Angel Statue', 'She watches the door so you don\'t have to.', cash(480000)),
    p('shrine', 'The Crowned Skull', 'A monument to the boss before you.', gold(40)),
  ] },
  { id: 'household', name: 'The Household', level: 50, perks: { pvpCash: 0.04 }, bonusText: '+4% cash stolen in fights', pieces: [
    p('drone', 'Eyes in the Sky', 'It saw them coming before they set off.', cash(500000)),
    p('bodyguard', 'Marcus, Head of Security', 'He says four words a day. Two are "leave now".', cash(650000)),
    p('singer', 'Ruby Vale, House Singer', 'She knows every secret in the room.', cash(900000)),
    p('gunmen', 'The Night Shift', 'Five men who never blink.', gold(50)),
  ] },
  { id: 'throne', name: 'The Throne Room', level: 60, perks: { attack: 0.02, defense: 0.01 }, bonusText: '+2% Attack, +1% Defense', pieces: [
    p('hologram', 'The Living Map', 'The whole city, one touch away.', cash(1000000)),
    p('chest', 'The Founder\'s Chest', 'Rings, coins and a few old grudges.', cash(1400000)),
    p('cube', 'The Lion Vault', 'It opens for one hand only. Yours.', cash(2000000)),
    p('throne', 'The Lion Throne', 'Sit down. The city is waiting.', gold(80)),
  ] },
]
export const MANSION_PIECES = MANSION_ROOMS.flatMap((r) => r.pieces.map((x) => ({ ...x, room: r.id, level: r.level })))

// A party once a day: guests bring cash for every piece on show, plus 1 Gold for every finished room.
export const PARTY = { pieces: 4, everyHours: 20, cashPerLevel: 25 }
export const PARTY_LINES = [
  'The mayor danced on the poker table.',
  'Three rival captains shook hands at midnight.',
  'The fireworks were seen on the other side of the river.',
  'Someone drove a sports car into the fountain. Nobody saw a thing.',
  'The band played until the police asked for one more song.',
  'A judge lost his watch at cards and thanked you for it.',
]
