// Simple twilight-imperium-like battle simulator
// Rules (simplified):
// - Each ship type has an attack and defense threshold (1-10). Roll d10 for each ship.
// - A roll <= threshold is a hit.
// - All hits are applied simultaneously each round.
// - Casualties are removed immediately (no sustained damage, no capacities, no retreat).

import { DEFAULT_UNIT_SET } from './ti_units'

export const SHIP_TYPES = DEFAULT_UNIT_SET


function rollDie() {
  return Math.floor(Math.random() * 10) + 1
}

function expandFleet(counts) {
  const ships = []
  Object.keys(counts).forEach((key) => {
    const count = Number(counts[key] || 0)
    for (let i = 0; i < count; i++) {
      const stats = SHIP_TYPES[key]
      ships.push({ id: `${key}-${i + 1}`, type: key, stats, hp: stats.hp })
    }
  })
  return ships
}

function rollMany(count, threshold) {
  let hits = 0
  for (let i = 0; i < count; i++) {
    const roll = rollDie()
    if (roll <= threshold) hits += 1
  }
  return hits
}

function applyBombard(sourceShips, targetShips, casualtyPriority) {
  let hits = 0
  sourceShips.forEach((s) => {
    const b = s.stats.bombard
    if (!b || !b.dice || !b.threshold) return
    hits += rollMany(b.dice, b.threshold)
  })
  if (hits === 0 || targetShips.length === 0) return { removed: [], hits: 0 }
  // reuse allocation logic: apply hits respecting casualty priority
  const removed = []
  const pri = casualtyPriority || ['fighter', 'destroyer', 'cruiser', 'carrier', 'battleship']
  function takeHit() {
    let idx = -1
    for (let t of pri) {
      idx = targetShips.findIndex((s) => s.type === t)
      if (idx !== -1) break
    }
    if (idx === -1) idx = 0
    targetShips[idx].hp -= 1
    if (targetShips[idx].hp <= 0) removed.push(targetShips.splice(idx, 1)[0])
  }
  for (let i = 0; i < hits && targetShips.length > 0; i++) takeHit()
  return { removed, hits }
}

export function simulateBattle(attackerCounts, defenderCounts, options = {}) {
  const maxRounds = options.maxRounds || 20
  const casualtyPriority = options.casualtyPriority || ['fighter', 'destroyer', 'cruiser', 'carrier', 'battleship']

  let attackers = expandFleet(attackerCounts)
  let defenders = expandFleet(defenderCounts)

  const rounds = []

  function applyBarrage(sourceShips, targetShips) {
    const removed = []
    if (!targetShips.length) return removed
    let totalHits = 0
    sourceShips.forEach((s) => {
      const b = s.stats.barrage
      if (!b || !b.dice || !b.threshold) return
      totalHits += rollMany(b.dice, b.threshold)
    })
    if (totalHits === 0) return removed
    // barrage targets fighters first (or any if none)
    const priority = ['fighter']
    while (totalHits > 0 && targetShips.length > 0) {
      let idx = -1
      for (let t of priority) {
        idx = targetShips.findIndex((s) => s.type === t)
        if (idx !== -1) break
      }
      if (idx === -1) idx = 0
      const target = targetShips[idx]
      target.hp -= 1
      if (target.hp <= 0) removed.push(targetShips.splice(idx, 1)[0])
      totalHits -= 1
    }
    return removed
  }

  function allocateHits(sideShips, hits) {
    const removed = []
    // Apply hits one-by-one prioritizing cheaper/smaller units first according to casualtyPriority
    while (hits > 0 && sideShips.length > 0) {
      // find index of a target based on priority
      let idx = -1
      for (let t of casualtyPriority) {
        idx = sideShips.findIndex((s) => s.type === t)
        if (idx !== -1) break
      }
      if (idx === -1) idx = 0

      // apply one hit to target
      sideShips[idx].hp -= 1
      if (sideShips[idx].hp <= 0) {
        removed.push(sideShips.splice(idx, 1)[0])
      }
      hits -= 1
    }
    return removed
  }

  for (let r = 0; r < maxRounds; r++) {
    if (attackers.length === 0 || defenders.length === 0) break

    const barrageOnDef = applyBarrage(attackers, defenders)
    const barrageOnAtk = applyBarrage(defenders, attackers)

    const attackRolls = attackers.map((s) => {
      const roll = rollDie()
      const isHit = roll <= (s.stats.attack || 0)
      return { shipId: s.id, type: s.type, roll, isHit }
    })

    const defendRolls = defenders.map((s) => {
      const roll = rollDie()
      const isHit = roll <= (s.stats.defense || 0)
      return { shipId: s.id, type: s.type, roll, isHit }
    })

    const attackerHits = attackRolls.filter((rr) => rr.isHit).length
    const defenderHits = defendRolls.filter((rr) => rr.isHit).length

    const removedDefenders = allocateHits(defenders, attackerHits)
    const removedAttackers = allocateHits(attackers, defenderHits)

    // Bombardment step (simplified: applies to remaining opposing fleet)
    const bombardOnDef = applyBombard(attackers, defenders, casualtyPriority)
    const bombardOnAtk = applyBombard(defenders, attackers, casualtyPriority)

    rounds.push({
      round: r + 1,
      barrage: {
        attackerRemoved: barrageOnDef.map((s) => ({ id: s.id, type: s.type })),
        defenderRemoved: barrageOnAtk.map((s) => ({ id: s.id, type: s.type }))
      },
      attackRolls,
      defendRolls,
      attackerHits,
      defenderHits,
      bombard: {
        attackerRemoved: bombardOnDef.removed.map((s) => ({ id: s.id, type: s.type })),
        defenderRemoved: bombardOnAtk.removed.map((s) => ({ id: s.id, type: s.type })),
        attackerHits: bombardOnDef.hits,
        defenderHits: bombardOnAtk.hits
      },
      removedAttackers: removedAttackers.map((s) => ({ id: s.id, type: s.type })),
      removedDefenders: removedDefenders.map((s) => ({ id: s.id, type: s.type })),
      remaining: { attackers: attackers.length, defenders: defenders.length }
    })

    if (attackers.length === 0 || defenders.length === 0) break
  }

  let winner = 'draw'
  if (attackers.length > 0 && defenders.length === 0) winner = 'attacker'
  else if (defenders.length > 0 && attackers.length === 0) winner = 'defender'

  return { rounds, final: { attackers: attackers.length, defenders: defenders.length }, winner }
}
