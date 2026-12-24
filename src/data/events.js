// Weekly events: one runs every week, Monday to Sunday (UTC), the same one for every player.
// `bonus` is active for everyone all week. `points` = how much each activity scores.
const BASE_POINTS = { job: 1, fight: 6, world: 6, boss: 6, turf: 6 } // job = per Energy spent, others = per win / hit
const ev = (id, name, blurb, color, bonus, bonusText, focus, item) => ({ id, name, blurb, color, bonus, bonusText, focus, item, points: { ...BASE_POINTS, [focus]: BASE_POINTS[focus] * 3 } })
export const EVENTS = [
  ev('bigscore', 'The Big Score', 'Every crew in the city is pulling jobs this week. Get your cut.', '#4ADE80', { jobCash: 0.25 }, '+25% job cash', 'job', 'e_dagger'),
  ev('bloodweek', 'Blood Week', 'Old grudges are being settled in every alley.', '#F87171', { pvpCash: 0.25, crit: 0.03 }, '+25% cash stolen in fights, +3% crit chance', 'fight', 'e_bat'),
  ev('manhunt', 'The Manhunt', 'There is a price on every gang leader in town.', '#C084FC', { worldDamage: 0.2 }, '+20% damage to World Enemies and bosses', 'world', 'e_coil'),
  ev('smugglers', "Smugglers' Moon", 'No patrols on the water. Everything is moving tonight.', '#60A5FA', { loot: 0.4 }, '+40% loot chance', 'job', 'e_bike'),
  ev('turfstorm', 'Turf Storm', 'The map is being redrawn. Take what you can hold.', '#FB923C', { turfAtk: 0.2, clanPower: 0.2 }, '+20% power in Turf Wars and turf pushes', 'turf', 'e_humvee'),
  ev('fastmoney', 'Fast Money', 'Nobody sleeps this week, and neither do you.', '#FACC15', { energyRegen: 0.25, staminaRegen: 0.25 }, 'Energy and Stamina refill 25% faster', 'fight', 'e_exo'),
]
export const ACTIVITY_TEXT = { job: 'per Energy spent on jobs', fight: 'per fight won', world: 'per World Enemy hit', boss: 'per district boss hit', turf: 'per turf attack' }

// Rewards at each point goal. Cash is multiplied by your level. The last goal gives the event's own item.
export const EVENT_GOALS = [
  { at: 200, gold: 3, cash: 100 },
  { at: 800, gold: 5, cash: 300 },
  { at: 2000, gold: 8, cash: 800 },
  { at: 4000, gold: 12, cash: 1500 },
  { at: 7000, gold: 15, cash: 3000, item: true },
]
export const EVENT_REPEAT_GOLD = 25 // paid instead of the item if you already own it

const item = (id, category, name, atk, def, sprite, source) => ({ id, category, name, rarity: 'legendary', atk, def, price: 0, upkeep: 0, unique: true, event: true, sprite, source: `${source} (weekly event)` })
export const EVENT_ITEMS = [
  item('e_dagger', 'weapon', 'Red Smoke Karambit', 54, 20, 'switchblade', 'The Big Score'),
  item('e_bat', 'weapon', 'Barbed Wire Slugger', 57, 16, 'bat', 'Blood Week'),
  item('e_coil', 'weapon', 'Prototype Coil Gun', 60, 22, 'pistol45', 'The Manhunt'),
  item('e_bike', 'vehicle', 'Hellfire Superbike', 62, 30, 'motorcycle', "Smugglers' Moon"),
  item('e_humvee', 'vehicle', 'Riot Breaker', 40, 64, 'armoredsedan', 'Turf Storm'),
  item('e_exo', 'armor', 'Red Line Exosuit', 26, 68, 'tacsuit', 'Fast Money'),
]
