// Families with real members: joining, the shared treasury and co-op Family bosses.
// A member's own Family is parked (state.clanParked) while they serve in someone else's, and comes back when they leave.
import * as E from '../src/game/engine.js'
import { CLAN, REAL, realSlots, FAMILY_BOSS, FAMILY_BOSSES } from '../src/data/clan.js'
import { clanLevel, addClanXp, feed, comeHome } from '../src/game/clan.js'
import { scoreEvent } from '../src/game/events.js'
import { loadOther, saveOther, findPlayer, leaderOf } from './world.mjs'

const note = (s, text, kind) => { E.log(s, text, kind); s.unread = (s.unread || 0) + 1 }
const count = async (t, leader) => (await t.query('SELECT count(*)::int AS n FROM family_members WHERE leader_id = $1', [leader])).rows[0].n
const atWar = async (t, id) => (await t.query('SELECT 1 FROM family_wars WHERE (a = $1 AND NOT settled_a) OR (b = $1 AND NOT settled_b)', [id])).rows.length > 0

/** Ask to join (or take the request back if you already asked). */
export async function requestJoin(t, me, s, username) {
  if (s.level < REAL.joinLevel) return { error: `You can join a Family from Level ${REAL.joinLevel}.` }
  if (s.membership) return { error: 'Leave your current Family first.' }
  if ((s.familyCooldown || 0) > Date.now()) return { error: `You left a Family less than ${REAL.rejoinHours} hours ago. Wait a little before joining another.` }
  if (await count(t, me)) return { error: 'You lead a Family with real members, so you can\'t join another.' }
  const f = await findPlayer(t, username)
  if (!f || f.id === me) return { error: 'Pick another Family.' }
  if ((await t.query('DELETE FROM family_requests WHERE account_id = $1 AND leader_id = $2 RETURNING 1', [me, f.id])).rows.length) { E.toast(s, 'Request taken back.', 'info'); return { ok: true } }
  if (await leaderOf(t, f.id) !== f.id) return { error: 'That boss no longer leads a Family.' }
  if ((await t.query('SELECT count(*)::int AS n FROM family_requests WHERE account_id = $1', [me])).rows[0].n >= REAL.maxRequests) return { error: `You can ask ${REAL.maxRequests} Families at a time.` }
  const os = await loadOther(t, f.id)
  if (!os.clan) return { error: 'That boss no longer leads a Family.' }
  await t.query('INSERT INTO family_requests (account_id, leader_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [me, f.id])
  note(os, `${s.bossName} (Level ${s.level}) wants to join ${os.clan.name}. Answer in the Family tab.`, 'info')
  await saveOther(t, f.id, os)
  E.toast(s, `Request sent to ${os.clan.name}.`, 'win')
  return { ok: true }
}

export async function answerRequest(t, me, s, username, accept) {
  if (!s.clan) return { error: 'You don\'t lead a Family.' }
  const p = await findPlayer(t, username)
  const asked = p && (await t.query('SELECT 1 FROM family_requests WHERE account_id = $1 AND leader_id = $2', [p.id, me])).rows.length
  if (!asked) return { error: 'That request is gone.' }
  if (!accept) {
    await t.query('DELETE FROM family_requests WHERE account_id = $1 AND leader_id = $2', [p.id, me])
    E.toast(s, 'Request declined.', 'info')
    return { ok: true }
  }
  if (await count(t, me) >= realSlots(clanLevel(s.clan).level)) return { error: 'No free places for real members. Raise your family level.' }
  const os = await loadOther(t, p.id) // locks their save, so nothing below can change under us
  if (await leaderOf(t, p.id) !== p.id || await count(t, p.id)) return { error: 'They already belong to another Family.' }
  if (await atWar(t, p.id)) return { error: 'Their own Family is in the middle of a war. Try again when it ends.' }
  await t.query('INSERT INTO family_members (account_id, leader_id) VALUES ($1, $2)', [p.id, me])
  await t.query('DELETE FROM family_requests WHERE account_id = $1 OR leader_id = $1', [p.id])
  await t.query("UPDATE zones SET owner = NULL WHERE map = 'family' AND owner = $1", [p.id])
  if (os.clan) { os.clanParked = os.clan; os.clan = null }
  note(os, `Welcome to ${s.clan.name} [${s.clan.tag}]! ${s.bossName} accepted you.${os.clanParked ? ' Your own Family is on hold and comes back if you leave.' : ''}`, 'level')
  await saveOther(t, p.id, os)
  feed(s, null, `${os.bossName} joined the Family.`, 'join')
  E.toast(s, `${os.bossName} is now part of ${s.clan.name}.`, 'level')
  return { ok: true }
}

export async function removeMember(t, me, s, username) {
  if (!s.clan) return { error: 'You don\'t lead a Family.' }
  const p = await findPlayer(t, username)
  if (!p || !(await t.query('DELETE FROM family_members WHERE account_id = $1 AND leader_id = $2 RETURNING 1', [p.id, me])).rows.length) return { error: 'They are not in your Family.' }
  const os = await loadOther(t, p.id)
  comeHome(os)
  note(os, `${s.bossName} removed you from ${s.clan.name}.`, 'loss')
  await saveOther(t, p.id, os)
  feed(s, null, `${os.bossName} was sent away.`, 'leave')
  E.toast(s, `${os.bossName} is no longer in the Family.`, 'info')
  return { ok: true }
}

export async function leaveFamily(t, me, s) {
  const r = (await t.query('DELETE FROM family_members WHERE account_id = $1 RETURNING leader_id', [me])).rows[0]
  if (!r) return { error: 'You are not in another boss\'s Family.' }
  const os = await loadOther(t, r.leader_id)
  if (os?.clan) { feed(os, null, `${s.bossName} left the Family.`, 'leave'); note(os, `${s.bossName} left your Family.`, 'info'); await saveOther(t, r.leader_id, os) }
  comeHome(s)
  s.familyCooldown = Date.now() + REAL.rejoinHours * 3600000
  E.toast(s, s.clan ? `You left. ${s.clan.name} is yours again.` : 'You left the Family.', 'info')
  return { ok: true }
}

/** A member puts cash into the shared treasury. */
export async function contribute(t, me, s, rawAmount) {
  if (!s.membership) return { error: 'You are not in another boss\'s Family.' }
  const amount = Math.min(Math.floor(Number(rawAmount)), s.cash)
  if (!(amount >= 1)) return { error: 'Enter an amount.' }
  const leader = s.membership.leaderId
  const os = await loadOther(t, leader)
  s.cash -= amount
  os.clan.treasury += amount
  addClanXp(os, amount / CLAN.donationPerXp)
  feed(os, null, `${s.bossName} put ${E.money(amount)} in the treasury.`, 'system')
  await saveOther(t, leader, os)
  await t.query('UPDATE family_members SET contributed = contributed + $2 WHERE account_id = $1', [me, amount])
  E.toast(s, `You put ${E.money(amount)} in the Family treasury.`, 'win')
  return { ok: true }
}

// ---------- Family bosses ----------
export async function startFamilyBoss(t, me, s, bossId) {
  const b = FAMILY_BOSSES.find((x) => x.id === bossId)
  if (!s.clan) return { error: 'Only the head of the Family can call out a boss.' }
  if (!b) return { error: 'Unknown boss.' }
  if (clanLevel(s.clan).level < b.familyLevel) return { error: `Needs family level ${b.familyLevel}.` }
  const last = (await t.query('SELECT *, (defeated_at IS NULL AND ends > now()) AS live FROM family_bosses WHERE leader_id = $1 ORDER BY id DESC LIMIT 1', [me])).rows[0]
  if (last?.live) return { error: 'Your Family is already fighting a boss.' }
  if (last && Date.now() < new Date(last.started).getTime() + FAMILY_BOSS.cooldownHours * 3600000) return { error: 'The next Family boss is not ready yet.' }
  if (s.clan.treasury < b.cost) return { error: `Calling out ${b.name} costs ${E.money(b.cost)} from the treasury.` }
  s.clan.treasury -= b.cost
  // Health grows with the strength of everyone in the Family, so it is a fair fight for any size
  const members = (await t.query('SELECT p.state FROM family_members m JOIN players p ON p.account_id = m.account_id WHERE m.leader_id = $1', [me])).rows
  const power = members.reduce((n, r) => n + E.derive(E.migrate(r.state)).pAtk, E.derive(s).pAtk)
  const hp = Math.round(Math.max(60, power) * b.hits)
  await t.query(`INSERT INTO family_bosses (leader_id, boss, hp, max_hp, ends) VALUES ($1, $2, $3, $3, now() + interval '${FAMILY_BOSS.hours} hours')`, [me, b.id, hp])
  feed(s, null, `${b.name} has been called out! ${FAMILY_BOSS.hours} hours to finish the job.`, 'war')
  E.toast(s, `${b.name} is here. Everyone in the Family can attack.`, 'level')
  return { ok: true }
}

export async function hitFamilyBoss(t, me, s) {
  const leader = s.membership?.leaderId || me
  const row = (await t.query('SELECT * FROM family_bosses WHERE leader_id = $1 AND defeated_at IS NULL AND ends > now() ORDER BY id DESC LIMIT 1 FOR UPDATE', [leader])).rows[0]
  if (!row) return { error: 'There is no Family boss to fight right now.' }
  if (s.energy < FAMILY_BOSS.energy || s.stamina < FAMILY_BOSS.stamina) return { error: `Each hit costs ${FAMILY_BOSS.energy} Energy and ${FAMILY_BOSS.stamina} Stamina.` }
  if (s.health < E.HOSPITAL_THRESHOLD) return { error: 'You are too injured. Visit the Street Doctor.' }
  const b = FAMILY_BOSSES.find((x) => x.id === row.boss)
  const d = E.derive(s)
  s.energy -= FAMILY_BOSS.energy; s.stamina -= FAMILY_BOSS.stamina
  const crit = Math.random() < d.crit
  const dmg = Math.min(row.hp, Math.max(1, Math.round(d.pAtk * E.rand(0.8, 1.2) * (crit ? 1.5 : 1) * (1 + (d.perks.worldDamage || 0)))))
  const left = row.hp - dmg
  const taken = E.randInt(4, 10)
  s.health = Math.max(0, s.health - taken)
  await t.query('UPDATE family_bosses SET hp = $2, defeated_at = CASE WHEN $2::float8 <= 0 THEN now() END WHERE id = $1', [row.id, left])
  await t.query(`INSERT INTO family_boss_hits (boss_id, account_id, damage, hits) VALUES ($1, $2, $3, 1)
    ON CONFLICT (boss_id, account_id) DO UPDATE SET damage = family_boss_hits.damage + $3, hits = family_boss_hits.hits + 1`, [row.id, me, dmg])
  scoreEvent(s, 'boss')
  if (left <= 0) {
    const done = (os) => { addClanXp(os, b.reward.xp); feed(os, null, `${s.bossName} finished ${b.name}! Everyone who fought can collect a reward.`, 'war') }
    if (s.clan) done(s)
    else { const os = await loadOther(t, leader); if (os?.clan) { done(os); note(os, `${b.name} is finished! Collect your reward in the Family tab.`, 'level'); await saveOther(t, leader, os) } }
    E.toast(s, `You finished ${b.name}! Collect your reward.`, 'level')
  } else E.toast(s, `${crit ? 'CRITICAL! ' : ''}You hit ${b.name} for ${E.fmt(dmg)}. -${taken} HP.`, 'win')
  E.gainXp(s, 6 + Math.floor(s.level / 2))
  return { ok: true }
}

export async function claimFamilyBoss(t, me, s) {
  const row = (await t.query(
    `UPDATE family_boss_hits h SET claimed = true FROM family_bosses b WHERE h.boss_id = b.id AND h.account_id = $1 AND b.defeated_at IS NOT NULL AND NOT h.claimed AND h.hits >= $2 RETURNING b.boss`, [me, FAMILY_BOSS.minHits])).rows
  if (!row.length) return { error: 'No reward to collect.' }
  let gold = 0, cash = 0
  for (const r of row) { const b = FAMILY_BOSSES.find((x) => x.id === r.boss); gold += b.reward.gold; cash += b.reward.cash * s.level }
  s.gold += gold; s.cash += cash; s.stats.cashEarned += cash
  const msg = `Family boss reward: +${gold} Gold, +${E.money(cash)}.`
  E.toast(s, msg, 'level'); E.log(s, msg, 'level')
  return { ok: true }
}
