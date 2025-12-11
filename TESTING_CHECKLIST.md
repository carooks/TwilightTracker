# Phase Flow Testing Checklist

## Quick Start Testing

Run your dev server:
```powershell
npm run dev
```

Then visit: http://localhost:5173 (or your configured address)

---

## ✅ Test Scenario 1: Complete Phase Cycle

### Setup
- [ ] Start new game (solo mode is fine for testing)
- [ ] Create 4+ players with different factions

### Strategy Phase
- [ ] Verify Strategy Phase panel appears (gold theme)
- [ ] Assign strategy cards to each player (e.g., "1", "2", "3", "4")
- [ ] Verify "Begin Action Phase" button is disabled until all cards assigned
- [ ] Assign all cards
- [ ] Click "Begin Action Phase"
- [ ] Verify transition to Action Phase

### Action Phase
- [ ] Verify turn order follows strategy card numbers (lowest first)
- [ ] Start turn for Player 1
- [ ] End turn - verify next player is correct
- [ ] Start turn for Player 2
- [ ] Click "Pass" button
- [ ] Verify Player 2 shows "PASSED" badge in player table
- [ ] Verify Player 2 shows "✓ PASSED" in current player panel
- [ ] End turn - verify Player 3 is next (Player 2 skipped)
- [ ] Have all remaining players pass
- [ ] Verify blue "All players have passed!" banner appears
- [ ] Click "Proceed to Status Phase"

### Status Phase
- [ ] Verify Status Phase panel appears (green theme)
- [ ] Try clicking "Objectives Scored This Phase" - should open existing modal
- [ ] Score an objective for a player
- [ ] Close modal
- [ ] Verify Mecatol/Custodians checkbox is OFF
- [ ] Verify only "Next Round (Strategy Phase)" button is visible
- [ ] Toggle Mecatol/Custodians checkbox ON
- [ ] Verify "Proceed to Agenda Phase" button appears
- [ ] Click "Proceed to Agenda Phase"

### Agenda Phase
- [ ] Verify Agenda Phase panel appears (purple theme)
- [ ] Add first agenda:
  - Title: "Classified Document Leaks"
  - Type: Law
  - Result: "For - Trade Goods given to X player"
- [ ] Verify agenda appears in "Resolved Agendas This Round" list
- [ ] Add second agenda:
  - Title: "Shard of the Throne"
  - Type: Directive
  - Result: "Elected: Player Y - gained VP"
- [ ] Verify both agendas shown
- [ ] Click "End Agenda Phase / Start Round 2 (Strategy Phase)"
- [ ] Verify Round 2 starts
- [ ] Verify Strategy Phase panel appears again
- [ ] Verify all "PASSED" badges cleared
- [ ] Verify Mecatol/Custodians reset to OFF

---

## ✅ Test Scenario 2: Skip Agenda Phase

### Setup
- [ ] Start from Action Phase (from Scenario 1 or new game)

### Action Phase
- [ ] Have all players pass normally

### Status Phase
- [ ] Open objectives modal and score an objective
- [ ] DO NOT toggle Mecatol/Custodians checkbox (leave OFF)
- [ ] Verify only "Next Round (Strategy Phase)" button visible
- [ ] Click "Next Round (Strategy Phase)"
- [ ] Verify Round increments
- [ ] Verify Strategy Phase panel appears
- [ ] Verify passed flags reset
- [ ] Verify no agendas were added (skipped Agenda Phase correctly)

---

## ✅ Test Scenario 3: Pass Mechanics Edge Cases

### Test 3a: All Pass Immediately
- [ ] Start Action Phase
- [ ] Have Player 1 pass without taking turn
- [ ] Have all other players pass without taking turn
- [ ] Verify "Proceed to Status Phase" button appears
- [ ] Verify turn timer never started

### Test 3b: Single Active Player
- [ ] Start Action Phase with 4 players
- [ ] Have Players 1, 2, 3 pass
- [ ] Take multiple turns with Player 4
- [ ] Verify turn always returns to Player 4
- [ ] Have Player 4 pass
- [ ] Verify "Proceed to Status Phase" appears

### Test 3c: Start Turn Then Pass
- [ ] Start a player's turn
- [ ] Let timer run for ~10 seconds
- [ ] Click "Pass" (NOT "End Turn")
- [ ] Verify turn time is recorded
- [ ] Verify player stats updated (totalTurns, totalTimeMs)
- [ ] Verify next non-passed player is selected

---

## ✅ Test Scenario 4: Data Persistence

### Test 4a: Mid-Phase Save/Load
- [ ] Play through to middle of Action Phase
- [ ] Have 2 players pass
- [ ] Refresh the page (F5)
- [ ] Click "Resume Game"
- [ ] Verify correct phase (Action)
- [ ] Verify passed players still show "PASSED" badges
- [ ] Verify turn order preserved
- [ ] Verify can continue game normally

### Test 4b: Full Round Save/Load
- [ ] Play through complete round including Agenda Phase
- [ ] Add 3+ agendas
- [ ] Start Round 2 Strategy Phase
- [ ] Refresh page
- [ ] Resume game
- [ ] Go to Rounds tab
- [ ] Verify Round 1 summary includes all data
- [ ] Verify agendas from Round 1 are in game state

### Test 4c: Backwards Compatibility
- [ ] If you have an old save (pre-phase-flow), click "Resume Game"
- [ ] Verify game loads without errors
- [ ] Verify defaults applied:
  - Phase: Strategy
  - All players: hasPassed = false, no strategy cards
  - Mecatol/Custodians: false
  - Agendas: empty array

---

## ✅ Test Scenario 5: Multiplayer Sync

### Setup
- [ ] Start game in host mode
- [ ] Join from phone as player

### Phase Transitions
- [ ] Host: Assign strategy cards and start Action Phase
- [ ] Player: Verify phase updates on phone
- [ ] Host: Have a player pass
- [ ] Player: Verify that player's view shows "waiting" or passed state
- [ ] Host: Proceed to Status Phase
- [ ] Player: Verify phase updates
- [ ] Host: Toggle Mecatol/Custodians
- [ ] Player: Verify status updates (if visible)
- [ ] Host: Add agendas in Agenda Phase
- [ ] Host: Start next round
- [ ] Player: Verify round increments

### Reconnection
- [ ] Player: Close browser tab
- [ ] Host: Continue game, change phase
- [ ] Player: Reopen same URL
- [ ] Verify player reconnects to correct phase
- [ ] Verify game state syncs properly

---

## ✅ Test Scenario 6: Existing Features Still Work

### Timers
- [ ] Start turn
- [ ] Verify timer counts up
- [ ] End turn
- [ ] Verify time recorded in player stats

### Victory Points
- [ ] Use +/- buttons in player table
- [ ] Verify VP changes
- [ ] Verify VP history updated

### Objectives
- [ ] Click "📜 Objectives" button (or any player's objectives)
- [ ] Score public objective
- [ ] Score secret objective
- [ ] Verify objectives appear in "Objectives Log"
- [ ] Verify VP updated correctly

### Battles
- [ ] Switch to "Battles" tab
- [ ] Add a battle
- [ ] Fill out attacker, defender, location
- [ ] Save battle
- [ ] Verify battle appears in list

### Analytics
- [ ] Switch to "Analytics" tab
- [ ] Verify VP progression chart renders
- [ ] Verify turn time pie chart renders

### Data Export
- [ ] Switch to "Data" tab
- [ ] Click "Export Game State"
- [ ] Verify JSON downloads
- [ ] Open JSON and verify all new fields present:
  - agendas array
  - player.hasPassed
  - player.strategyCard
  - turnOrder array
  - mecaxTaken, custodiansClaimed, agendaUnlocked

---

## ✅ Test Scenario 7: Edge Cases

### Empty Strategy Cards
- [ ] Try to click "Begin Action Phase" without assigning any cards
- [ ] Verify button stays disabled

### Partial Strategy Cards
- [ ] Assign cards to 3 out of 4 players
- [ ] Verify button stays disabled
- [ ] Assign card to 4th player
- [ ] Verify button enables

### Manual Phase Change
- [ ] Use PhaseSelector dropdown in header to manually change phase
- [ ] Verify phase changes work
- [ ] Verify state resets don't trigger (manual changes bypass handlers)
- [ ] Change back using proper flow buttons

### Undo Functionality
- [ ] Make a phase transition
- [ ] Click "Undo" button
- [ ] Verify reverts to previous phase
- [ ] Verify state restored correctly

### Multiple Rounds
- [ ] Play through 3+ complete rounds
- [ ] Verify Round counter increments correctly
- [ ] Verify agendas separated by round
- [ ] Verify VP history tracks each round
- [ ] Verify metrics accumulate across rounds

---

## 🐛 Common Issues to Check

### Visual Issues
- [ ] PASSED badges don't overlap other UI elements
- [ ] Phase panels fit within mobile screens
- [ ] Colors don't clash (gold/green/purple/orange)
- [ ] Buttons have proper hover states

### Logic Issues
- [ ] Turn order respects strategy card sorting
- [ ] Pass button disabled after clicking once
- [ ] Proceed buttons only appear when conditions met
- [ ] Phase resets happen at correct times

### Data Issues
- [ ] No data loss on phase transitions
- [ ] Agendas persist across rounds
- [ ] Turn history includes all phases
- [ ] Export includes all new fields

---

## 📋 Quick Bug Report Template

If you find issues, note:

**Issue**: [Brief description]
**Steps to Reproduce**:
1. [Step 1]
2. [Step 2]
3. [Step 3]

**Expected**: [What should happen]
**Actual**: [What actually happened]
**Phase**: [Which phase were you in?]
**Console Errors**: [Any errors in browser console? F12 → Console tab]

---

## ✅ Success Criteria

The implementation is working correctly if:
- ✅ All 7 test scenarios pass
- ✅ No TypeScript compile errors
- ✅ No console errors during gameplay
- ✅ Multiplayer sync works smoothly
- ✅ Old save games load without errors
- ✅ All existing features still functional
- ✅ Phase flow feels natural and intuitive

---

## 🚀 Ready to Test!

Start with **Test Scenario 1** to verify the full happy path, then work through the others to cover edge cases.

Good luck! 🎲
