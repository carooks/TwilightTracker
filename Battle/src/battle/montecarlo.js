import { simulateBattle } from './simulator'

export async function runMonteCarlo(attackerCounts, defenderCounts, trials = 1000) {
  let attackerWins = 0
  let defenderWins = 0
  let draws = 0
  let totalRemainingA = 0
  let totalRemainingD = 0

  for (let i = 0; i < trials; i++) {
    const res = simulateBattle(attackerCounts, defenderCounts)
    if (res.winner === 'attacker') attackerWins++
    else if (res.winner === 'defender') defenderWins++
    else draws++

    totalRemainingA += res.final.attackers
    totalRemainingD += res.final.defenders
  }

  return {
    trials,
    attackerWins,
    defenderWins,
    draws,
    attackerWinRate: attackerWins / trials,
    defenderWinRate: defenderWins / trials,
    drawRate: draws / trials,
    avgRemainingA: totalRemainingA / trials,
    avgRemainingD: totalRemainingD / trials
  }
}
