import React from 'react'
import BattleSimulator from './components/BattleSimulator'

export default function App() {
  return (
    <div className="app">
      <header>
        <h1>Twilight Imperium — Battle Simulator (basic)</h1>
      </header>
      <main>
        <BattleSimulator />
      </main>
      <footer>
        <small>Simple, configurable ruleset for quick simulations.</small>
      </footer>
    </div>
  )
}
