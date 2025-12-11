# Twilight Imperium — Battle Simulator (basic)

This is a minimal React + Vite web app that implements a Twilight Imperium-inspired battle simulator.

Features
- Simple ship types with attack/defense thresholds.
- Round-by-round dice rolls and casualty assignment.
- Small UI to configure fleets and inspect rounds.

Getting started (PowerShell)

```powershell
cd "c:/Users/Chad Rooks/Project"
npm install
npm run dev
```

Open the provided local dev URL in your browser.

Notes
- This implements a simplified ruleset intended for quick simulations and experimentation.
- You can extend `src/battle/simulator.js` to add more advanced rules.

Additional features implemented
- Basic sustained-damage (HP) for units and casualty assignment priority.
- Carrier capacity modeled in `src/battle/ti_units.js` (carrier has `capacity`).
- Monte Carlo runner in `src/battle/montecarlo.js` and UI controls to run many trials.

Next steps you might want
- Tune unit stats in `src/battle/ti_units.js` to match a specific TI edition.
- Add special abilities (anti-fighter barrage, bombardment, retreat rules).
- Add animations and richer visuals for the UI.
