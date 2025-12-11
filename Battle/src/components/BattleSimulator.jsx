import React, { useState } from 'react'
import { SHIP_TYPES, simulateBattle } from '../battle/simulator'
import { runMonteCarlo } from '../battle/montecarlo'
import ship1 from '../assets/ships/ship-1.png'
import ship2 from '../assets/ships/ship-2.png'
import ship3 from '../assets/ships/ship-3.png'

const defaultCounts = {
  attacker: { fighter: 4, destroyer: 2, cruiser: 1, battleship: 0, carrier: 0 },
  defender: { fighter: 3, destroyer: 1, cruiser: 1, battleship: 0, carrier: 0 }
}

const SHIP_ICON = {
  fighter: ship1,
  destroyer: ship2,
  cruiser: ship3,
  battleship: ship1,
  carrier: ship2
}

function PriorityControls({ order, setOrder }) {
  function move(idx, dir) {
    const target = idx + dir
    if (target < 0 || target >= order.length) return
    const next = [...order]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    setOrder(next)
  }
  return (
    <div className="priority-card">
      <div className="fleet-card-title">Casualty Priority</div>
      <div className="priority-list">
        {order.map((k, i) => (
          <div key={k} className="priority-row">
            <span className="ship-emoji">{SHIP_ICON[k] || '⬤'}</span>
            <span className="ship-label">{SHIP_TYPES[k]?.name || k}</span>
            <div className="priority-buttons">
              <button onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
              <button onClick={() => move(i, 1)} disabled={i === order.length - 1}>↓</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function FleetControls({ side, counts, setCounts }) {
  return (
    <div className="fleet-controls">
      <h3>{side}</h3>
      {Object.keys(SHIP_TYPES).map((key) => (
        <label key={key} className="ship-row">
          <span className="ship-name">{SHIP_TYPES[key].name}</span>
          <input
            type="number"
            min="0"
            value={counts[key] || 0}
            onChange={(e) => setCounts({ ...counts, [key]: Math.max(0, Number(e.target.value)) })}
          />
        </label>
      ))}
    </div>
  )
}

function FleetVisual({ title, counts }) {
  const entries = Object.keys(SHIP_TYPES)
    .map((k) => ({
      key: k,
      name: SHIP_TYPES[k].name,
      count: Number(counts[k] || 0)
    }))
    .filter((e) => e.count > 0)

  if (entries.length === 0) {
    return (
      <div className="fleet-card empty">
        <div className="fleet-card-title">{title}</div>
        <div className="fleet-empty">No ships</div>
      </div>
    )
  }

  return (
    <div className="fleet-card">
      <div className="fleet-card-title">{title}</div>
      <div className="fleet-icons">
        {entries.map((e) => (
          <div key={e.key} className={`ship-pill ship-${e.key}`}>
            <span className="ship-emoji" style={{backgroundImage:`url(${SHIP_ICON[e.key]})`}} />
            <span className="ship-label">{e.name}</span>
            <span className="ship-count">×{e.count}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function BattleSimulator() {
  const [attackerCounts, setAttackerCounts] = useState(defaultCounts.attacker)
  const [defenderCounts, setDefenderCounts] = useState(defaultCounts.defender)
  const [result, setResult] = useState(null)
  const [step, setStep] = useState(0)
  const [mcTrials, setMcTrials] = useState(1000)
  const [mcResult, setMcResult] = useState(null)
  const [mcRunning, setMcRunning] = useState(false)
  const [casualtyOrder, setCasualtyOrder] = useState(Object.keys(SHIP_TYPES))

  function runSimulation() {
    const res = simulateBattle(attackerCounts, defenderCounts, { casualtyPriority: casualtyOrder })
    setResult(res)
    setStep(0)
  }

  function reset() {
    setAttackerCounts(defaultCounts.attacker)
    setDefenderCounts(defaultCounts.defender)
    setResult(null)
    setStep(0)
  }

  async function runMC() {
    setMcRunning(true)
    setMcResult(null)
    // run in microtask so UI updates
    const res = await runMonteCarlo(attackerCounts, defenderCounts, Number(mcTrials || 1000))
    setMcResult(res)
    setMcRunning(false)
  }

  const rounds = (result && result.rounds) || []

  function deriveRemaining(sideCounts, roundsToStep, side) {
    const remaining = { ...sideCounts }
    roundsToStep.forEach((rd) => {
      const losses = []
      if (side === 'attacker') {
        losses.push(...(rd.removedAttackers || []))
        losses.push(...(rd.barrage?.defenderRemoved || []))
        losses.push(...(rd.bombard?.defenderRemoved || []))
      } else {
        losses.push(...(rd.removedDefenders || []))
        losses.push(...(rd.barrage?.attackerRemoved || []))
        losses.push(...(rd.bombard?.attackerRemoved || []))
      }
      losses.forEach((s) => {
        const key = s.type
        remaining[key] = Math.max(0, (remaining[key] || 0) - 1)
      })
    })
    return remaining
  }

  const roundsUpToStep = rounds.slice(0, step + 1)
  const remainingA = result ? deriveRemaining(attackerCounts, roundsUpToStep, 'attacker') : attackerCounts
  const remainingD = result ? deriveRemaining(defenderCounts, roundsUpToStep, 'defender') : defenderCounts

  return (
    <div className="simulator">
      <div className="controls">
        <FleetControls side="Attacker" counts={attackerCounts} setCounts={setAttackerCounts} />
        <div className="center-controls">
          <button onClick={runSimulation}>Simulate</button>
          <button onClick={reset}>Reset</button>
        </div>
        <FleetControls side="Defender" counts={defenderCounts} setCounts={setDefenderCounts} />
      </div>

      <div className="fleet-visuals">
        <FleetVisual title="Attacker Fleet" counts={remainingA} />
        <FleetVisual title="Defender Fleet" counts={remainingD} />
        <PriorityControls order={casualtyOrder} setOrder={setCasualtyOrder} />
      </div>

      <div className="results">
        {!result && <p>Configure fleets and press "Simulate".</p>}

        {result && (
          <div>
            <p>
              Winner: <strong>{result.winner}</strong> — Remaining: A:{result.final.attackers} D:{result.final.defenders}
            </p>

            <div className="round-controls">
              <button onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step <= 0}>
                Prev
              </button>
              <span>Round {Math.min(rounds.length, Math.max(1, step + 1))} / {rounds.length}</span>
              <button onClick={() => setStep((s) => Math.min(rounds.length - 1, s + 1))} disabled={step >= rounds.length - 1}>
                Next
              </button>
            </div>

            <div className="montecarlo">
              <h4>Monte Carlo</h4>
              <div style={{display:'flex',gap:8,alignItems:'center'}}>
                <label>Trials: <input type="number" value={mcTrials} onChange={(e)=>setMcTrials(Math.max(1, Number(e.target.value)))} /></label>
                <button onClick={runMC} disabled={mcRunning}>{mcRunning? 'Running...' : 'Run Monte Carlo'}</button>
              </div>
              {mcResult && (
                <div style={{marginTop:8}}>
                  <div>Attacker win %: {(mcResult.attackerWinRate*100).toFixed(1)}%</div>
                  <div>Defender win %: {(mcResult.defenderWinRate*100).toFixed(1)}%</div>
                  <div>Draw %: {(mcResult.drawRate*100).toFixed(1)}%</div>
                  <div>Avg remaining — A: {mcResult.avgRemainingA.toFixed(2)} D: {mcResult.avgRemainingD.toFixed(2)}</div>
                </div>
              )}
            </div>

            <div className="round-view">
              {rounds.length === 0 && <div>No rounds</div>}
              {rounds[step] && (
                <div>
                  <h4>Round {rounds[step].round}</h4>
                  <div className="dice-row">
                    <div>
                      <strong>Attacker Rolls</strong>
                      <div className="dice-list">
                        {rounds[step].attackRolls.map((r, i) => (
                          <div key={i} className={`die ${r.isHit ? 'hit' : ''}`}>{r.roll}</div>
                        ))}
                      </div>
                      <div>Hits: {rounds[step].attackerHits}</div>
                      <div>Lost: {rounds[step].removedAttackers.length}</div>
                    </div>

                    <div>
                      <strong>Defender Rolls</strong>
                      <div className="dice-list">
                        {rounds[step].defendRolls.map((r, i) => (
                          <div key={i} className={`die ${r.isHit ? 'hit' : ''}`}>{r.roll}</div>
                        ))}
                      </div>
                      <div>Hits: {rounds[step].defenderHits}</div>
                      <div>Lost: {rounds[step].removedDefenders.length}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
