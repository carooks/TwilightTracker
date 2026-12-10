# Twilight Imperium Multiplayer Tracker

A comprehensive game tracker for Twilight Imperium 4th Edition with **Jackbox.tv-style multiplayer** support! Track your game sessions with timers, victory points, objectives, and player statistics. Features a dark space-themed UI with comprehensive analytics, battle tracking, and real-time multiplayer synchronization.

## Features

### Core Features (Phase 1)
- **Game Setup**: Configure 2-8 players with names, factions, and colors
- **Turn Tracking**: Start/End turn with automatic timing for each player
- **Victory Points**: Track VP totals with public and secret objectives
- **Objectives Log**: Record scored objectives with round numbers
- **Live Metrics**: View total game time, per-player statistics, and turn averages
- **LocalStorage Persistence**: Automatically saves game state and offers resume on reload

### Phase Tracking (Phase 2)
- **4 Game Phases**: Strategy, Action, Status, Agenda with color-coded buttons
- **Phase Timer**: Automatic time tracking per phase
- **Per-Player Phase Stats**: See how long each player spends in each phase
- **Phase Metrics**: View total time spent in each phase across the game

### Battle System (Phase 2)
- **Battle Logging**: Record all combats with location, attacker, defender, and winner
- **Fleet Information**: Optional fleet composition for both sides
- **Battle Statistics**: Per-player win/loss records and win rates
- **Battle History**: Full log of all battles with filtering by player

### Battle Details & Round Analysis (Phase 3)
- **Battle Detail View**: Comprehensive view of individual battles with:
  - Unit casualties tracking (before/after snapshots for attacker and defender)
  - Specific unit losses highlighted
  - Key battle events/notes
  - Winner banner with visual distinction
- **Round Summaries**: Per-round statistics showing:
  - Fastest and slowest turns with player attribution
  - Average turn duration
  - Most active player (turn count)
  - Battles fought in each round
  - Expandable details showing all turns and battles

### Analytics & Charts (Phase 2)
- **VP Progression Chart**: Line chart showing victory point progression over rounds
- **Time Per Player Chart**: Bar chart comparing total time spent by each player
- **Time by Phase Chart**: Global and per-player breakdown of time spent in each phase
- **Phase Time Summary**: Quick overview with color-coded phase cards

### Data Management (Phase 2)
- **Export to JSON**: Save complete game state for backup or sharing
- **Export to CSV**: Export turns, objectives, and battles as spreadsheets
- **Import from JSON**: Load a previously saved game
- **Game Statistics**: View current game metrics and data counts

### Dark Space Theme (Phase 3)
- **Space-Themed UI**: Dark blue/black backgrounds (#050814, #0b1020, #111827)
- **Color Palette**:
  - Primary text: Light gray (#e5e7eb)
  - Secondary text: Mid gray (#9ca3af)
  - Accent: Gold (#fbbf24), Cyan (#06b6d4), Blue (#2563eb)
- **Phase-Specific Colors**:
  - Strategy: Violet (#8b5cf6)
  - Action: Teal (#14b8a6)
  - Status: Gold (#fbbf24)
  - Agenda: Magenta (#d946ef)
- **Current Player Glow**: Active player row features colored border and glow effect
- **Smooth Transitions**: Hover effects and animations throughout
- **Asset Placeholders**: Ready for logo, starfield background, and phase/feature icons (see docs/ASSETS.md)

### 🎮 NEW: Multiplayer Mode (Jackbox.tv-style!)

**Host Screen (TV/Monitor):**
- Full game tracker interface
- Generate QR code + room code
- Real-time player status
- Sync game state to all devices

**Player Devices (Phones/Tablets):**
- Scan QR code or enter room code
- Select faction on your device
- Receive turn notifications (with sound/vibration)
- End turn from your device
- View your stats in real-time

### Enhanced UX
- ⌨️ **Keyboard Shortcuts**: Space, Tab, R, M, Ctrl+Z, F1, F2
- 📊 **Quick Stats Dashboard**: Leader, Top Warrior, Speed Demon, Deep Thinker
- 🔄 **Undo System**: 20-state history
- 🔔 **Toast Notifications**: Real-time feedback
- 📱 **Mobile Responsive**: Works on all devices

### Reference Materials
- 📚 **Integrated Rulebook Viewer** (F2): Core rules, clarifications
- 📖 **Quick Reference Card** (F1): Combat steps, unit stats, phases
- 🌟 **Discordant Stars Support**: 27 faction reference
- 🎨 **Space Background**: Custom generated artwork

## Tech Stack

**Frontend:**
- React 18 + TypeScript
- Vite
- Recharts (analytics)
- react-qr-code (QR generation)
- WebSocket client

**Backend:**
- ✨ **Supabase** - PostgreSQL + Real-time subscriptions
- No server to manage!
- Real-time state synchronization
- Room/session management
- Always-on (no cold starts)

## Getting Started

### Prerequisites

1. **Supabase Account** (free tier is perfect!)
   - Create account at [supabase.com](https://supabase.com)
   - Create a new project
   - Get your API credentials
   - 📖 **Detailed setup:** [SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md)

2. **Environment Configuration**
   - Copy `.env.example` to `.env`
   - Add your Supabase URL and anon key
   ```env
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```

### Quick Start

```bash
npm install
npm run dev
```

Open http://localhost:5173 and choose your mode:
- **Solo Mode** - Works offline, no Supabase needed
- **Host Game** - Creates multiplayer room (requires Supabase)
- **Join Game** - Connect from any device (requires Supabase)

📖 **First time setup:** [SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md)
📖 **Migration guide:** [MIGRATION_COMPLETE.md](./docs/MIGRATION_COMPLETE.md)

## 🎯 Game Modes

1. **🖥️ Solo Mode** - Traditional single-device tracking (works offline)
2. **🎮 Host Game** - Create multiplayer room with QR code
3. **📱 Join Game** - Connect as a player from your device

## Usage Guide

### 1. Game Setup
- **Solo**: Select players, factions, colors → Start Game
- **Host**: Create room → Wait for players → Start Game
- **Join**: Enter room code → Select faction → Wait for host

### 2. Tracker Tab - Main Game View
- **Phase Selector**: Click phase buttons to change current game phase (Strategy/Action/Status/Agenda)
- **Current Player Turn Box**: Shows whose turn it is
  - Click "Start Turn" to begin timing
  - Click "End Turn" to stop timer and advance to next player
- **Players Table**: View all player stats at a glance
  - Click "Objectives" to add scored objectives
  - Click "Set Active" to manually change current player
- **Metrics Toggle**: Click "Show Metrics" to see detailed statistics
- **Objectives Log**: View chronological history of all scored objectives

### 3. Battles Tab
- **Log Battle**: Click "+ Log Battle" to record a combat
  - Select round and phase
  - Enter battle location
  - Choose attacker and defender
  - Select winner (loser auto-calculated for 2-player battles)
  - **Advanced Fields** (optional toggle):
    - Unit counts before battle (attacker & defender)
    - Unit counts after battle
    - Specific unit losses
    - Key events/notes (comma-separated)
- **Battle Statistics**: View per-player battle records, wins, losses, and win rates
- **Battle History**: Table of all battles with View button for details
- **Battle Detail View**: Click "View" on any battle to see:
  - Full combatant panels with fleet composition
  - Unit casualties (before/after comparison)
  - Specific losses highlighted
  - Key battle events
  - Winner banner with visual distinction

### 4. Analytics Tab
- **VP Progression Chart**: Line graph showing how victory points evolved over rounds
- **Time Per Player Chart**: Bar chart comparing total time investment
- **Time by Phase Charts**: 
  - Global view of time spent in each phase
  - Per-player breakdown with stacked bars
- **Phase Time Summary**: Quick cards showing total time in each phase

### 5. Rounds Tab
- **Per-Round Analysis**: Collapsible sections for each round showing:
  - **Fastest Turn**: Player and duration with ⚡ indicator
  - **Slowest Turn** ("Tank of the Round"): Player and duration with 🐢 indicator
  - **Average Turn Duration**: Mean time across all turns in round
  - **Most Active Player**: Player with most turns in round
  - **Battles**: Count of battles fought in round
  - **Expandable Details**: Click to view all turns and battles for that round

### 6. Data Tab
- **Export Options**:
  - Complete game as JSON (for backup/sharing)
  - Turns as CSV (for spreadsheet analysis)
  - Objectives as CSV
  - Battles as CSV (includes casualties if logged)
- **Import**: Load a previously exported JSON game file (WARNING: overwrites current game)
- **Game Statistics**: View current counts and metrics

### 7. Game Management
- **Next Round**: Increment round counter (captures VP snapshot for charts)
- **New Game**: Clear current game and start fresh
- **Resume**: Automatically prompted if saved game exists on page load

## Project Structure

```
src/
├── components/
│   ├── GameSetup.tsx       # Initial setup form
│   ├── GameTracker.tsx     # Main game view with tabs
│   ├── PlayerRow.tsx       # Individual player row
│   ├── ObjectivesModal.tsx # Objectives scoring modal
│   ├── PhaseSelector.tsx   # Phase switching UI
│   ├── BattleForm.tsx      # Battle logging form
│   ├── BattlesPanel.tsx    # Battle history and stats
│   ├── ChartsPanel.tsx     # Data visualizations
│   └── DataExportPanel.tsx # Export/Import functionality
├── hooks/
│   └── useGameTimer.ts     # Timer logic and formatting
├── types.ts                # TypeScript interfaces
├── App.tsx                 # Root component with state
├── main.tsx                # Entry point
└── index.css               # Global styles
```

## Data Model

### GameState
- `players`: Array of Player objects
- `currentPlayerIndex`: Index of active player
- `currentRound`: Current round number
- `currentPhase`: Current game phase (Strategy/Action/Status/Agenda)
- `gameStartTime`: Timestamp when game began
- `phaseStartTime`: When current phase started
- `currentTurnStartTime`: When current turn started (or null)
- `objectives`: Array of scored objectives
- `turns`: Array of all completed turns (with phase tracking)
- `battles`: Array of all logged battles
- `timeByPhase`: Record of total time spent in each phase
- `vpHistory`: VP snapshots per round for charting
- `isGameActive`: Game status flag

### Player
- `id`, `name`, `faction`, `color`
- `victoryPoints`: Total VP
- `publicObjectivesScored`: Count of public objectives
- `secretObjectivesScored`: Count of secret objectives
- `totalTurns`: Number of turns taken
- `totalTimeMs`: Total time spent in milliseconds
- `timeByPhase`: Time spent in each phase (Record<Phase, number>)

### Objective
- `playerId`: Which player scored it
- `type`: 'public' or 'secret'
- `name`: Objective description
- `vpValue`: Victory points awarded
- `roundScored`: Round number when scored

### Turn
- `playerId`: Player who took the turn
- `roundNumber`: Which round
- `phase`: Game phase during turn
- `startTime`, `endTime`: Timestamps
- `durationMs`: Turn length in milliseconds

### Battle
- `roundNumber`: Which round
- `phase`: Game phase during battle
- `location`: Where the battle occurred
- `attackerPlayerId`, `defenderPlayerId`: Combatants
- `winnerPlayerId`, `loserPlayerId`: Battle outcome
- `attackerFleets`, `defenderFleets`: Optional fleet descriptions
- `notes`: Additional details

## Implemented Features ✅

**Core Tracking:**
- ✅ Phase Tracking (Strategy/Action/Status/Agenda)
- ✅ Battle Logging with casualties
- ✅ VP Progression Charts
- ✅ Time Analytics (per-player & per-phase)
- ✅ Export/Import (JSON/CSV)
- ✅ Turn History with complete records

**Enhanced UX:**
- ✅ Keyboard Shortcuts (8 commands)
- ✅ Toast Notifications
- ✅ Undo System (20-state history)
- ✅ Quick Stats Dashboard
- ✅ VP +/- Quick Adjust
- ✅ Turn Timer Warnings

**Reference:**
- ✅ Integrated Rulebook Viewer (3 documents)
- ✅ Quick Reference Card (8 sections)
- ✅ Discordant Stars Support
- ✅ Space-themed Background

**🎮 Multiplayer:**
- ✅ Jackbox.tv-style joining
- ✅ QR Code generation
- ✅ Real-time WebSocket sync
- ✅ Turn notifications
- ✅ Mobile player view
- ✅ Auto-reconnect

## ⌨️ Keyboard Shortcuts

- **Space** - Start/End turn
- **Tab/Arrows** - Navigate tabs
- **R** - Next round
- **M** - Toggle metrics
- **Ctrl+Z** - Undo
- **F1** - Quick Reference Card
- **F2** - Full Rulebook

## 📦 Deployment

### Frontend (Netlify/Vercel)
```bash
npm run build
# Deploy dist/ folder
```
Already configured with `netlify.toml`!

There is no backend server to deploy. Multiplayer rooms, saved games and the
wireless controllers all go through Supabase (see
[SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md) and
[HARDWARE_INTEGRATION.md](./docs/HARDWARE_INTEGRATION.md)).

## 📚 Documentation

- **[SUPABASE_SETUP.md](./docs/SUPABASE_SETUP.md)** - Multiplayer and database setup
- **[HARDWARE_INTEGRATION.md](./docs/HARDWARE_INTEGRATION.md)** - Wireless turn controllers (ESP32 / Raspberry Pi)
- **[ASSETS.md](./docs/ASSETS.md)** - Design assets and theme guide

## 🤝 Contributing

This is a passion project for the TI4 community! Contributions welcome:
- 🐛 Report bugs
- 💡 Suggest features
- 🔧 Submit pull requests

## Future Enhancement Ideas

- [ ] Spectator mode (view-only access)
- [ ] Player chat system
- [ ] Achievement system
- [ ] Game history archive
- [ ] Trade goods/command token tracking
- [ ] Technology tree tracking
- [ ] Planet control map
- [ ] Strategy card tracking
- [ ] Action card logging
- [ ] Custom objectives library

## 📜 License

MIT License - Feel free to use and modify!

## 🎲 Credits

Built for the Twilight Imperium community with ❤️

**Supports:**
- TI4 Base Game
- Prophecy of Kings Expansion
- Discordant Stars Fan Expansion (27 factions)

---

**Note:** This is an unofficial tracker tool. Twilight Imperium is © Fantasy Flight Games.

**Ready to dominate the galaxy?** 🚀
