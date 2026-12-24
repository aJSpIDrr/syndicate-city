// Fights between real players, and bounties (online only).
export const PVP = {
  minLevel: 5, // new-player protection below this
  perDay: 5, // fights against the same boss per 24 hours
  maxBelow: 10, // you can't attack someone more than this many levels below you...
  maxBelowBounty: 25, // ...unless there is a bounty on them (or they beat you first)
  listAbove: 15, listSize: 8,
  maxSteal: 0.25, // never more than this share of their unbanked cash
}
export const BOUNTY = { minLevel: 10, minPerLevel: 1000, feePct: 0.1, maxOpen: 3 }
