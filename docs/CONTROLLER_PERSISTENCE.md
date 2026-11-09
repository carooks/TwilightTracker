# Persistent Controller Bindings

Controller bindings are now automatically saved and restored across sessions!

## 🎮 Features

### Automatic Persistence
- **localStorage Integration**: Bindings saved automatically to browser storage
- **Instant Save**: Every binding change is immediately persisted
- **Auto-Restore**: Bindings load automatically when hardware is enabled
- **Context-Aware**: Separate bindings for local games vs multiplayer rooms

### Storage Keys
```
controller-bindings-local           # For local single-player games
controller-bindings-room-{roomId}   # For multiplayer rooms
```

This ensures multiplayer games don't interfere with local bindings!

### Import/Export System
- **Export to JSON**: Save bindings as a backup or share with others
- **Import from JSON**: Restore previously saved bindings
- **Validation**: Imported files are validated for correct format
- **Timestamp**: Export files include timestamp for version tracking

### UI Controls

The **Hardware Controller Panel** now includes 4 buttons:

1. **➕ Add Controller** - Bind a new controller (existing feature)
2. **💾 Export** - Download bindings as JSON file
3. **📂 Import** - Load bindings from JSON file
4. **🗑️ Clear** - Remove all bindings (with confirmation)

## 🔧 Technical Implementation

### Hook: `useControllerBindings()`

New hook in [src/hooks/useControllerBindings.ts](src/hooks/useControllerBindings.ts):

```typescript
const { bindings, updateBinding, exportBindings, importBindings, clearBindings } = 
  useControllerBindings({ roomId, enabled });
```

**Methods:**
- `saveBindings(bindings)` - Replace all bindings
- `updateBinding(controllerId, slot, playerId)` - Update single binding
- `clearBindings()` - Remove all bindings
- `exportBindings()` - Download as JSON
- `importBindings(file)` - Load from JSON file
- `getControllerBindings(controllerId)` - Get bindings for specific controller
- `getPlayerSlot(controllerId, playerId)` - Find player's bound slot
- `isSlotAvailable(controllerId, slot)` - Check if slot is free

### Integration

**GameTracker** ([src/components/GameTracker.tsx](src/components/GameTracker.tsx)):
```typescript
const controllerBindingsHook = useControllerBindings({ enabled: hardwareEnabled });
const controllerBindings = controllerBindingsHook.bindings;

// Pass to HardwareControllerPanel
<HardwareControllerPanel
  controllerBindings={controllerBindings}
  onBindController={handleBindController}
  onExportBindings={controllerBindingsHook.exportBindings}
  onImportBindings={controllerBindingsHook.importBindings}
  onClearBindings={controllerBindingsHook.clearBindings}
/>
```

**HardwareControllerPanel** ([src/components/HardwareControllerPanel.tsx](src/components/HardwareControllerPanel.tsx)):
- Added export/import/clear props
- File input with JSON validation
- Confirmation dialog for clear operation
- User-friendly success/error alerts

## 📦 Export Format

Exported JSON structure:

```json
{
  "controller-1": {
    "0": "player-id-abc123",
    "1": "player-id-def456"
  },
  "controller-2": {
    "0": "player-id-ghi789",
    "1": "player-id-jkl012"
  }
}
```

**Filename format:** `controller-bindings-{context}-{timestamp}.json`
- Example: `controller-bindings-local-1702166400000.json`
- Example: `controller-bindings-room-abc123-1702166400000.json`

## 🚀 Usage

### Basic Workflow

1. **Enable Hardware** → Toggle "Enabled" button
2. **Bind Controllers** → Click "➕ Add Controller", fill form, save
3. **Bindings Auto-Save** → Stored in localStorage immediately
4. **Refresh Page** → Bindings automatically restored
5. **Export Backup** → Click "💾 Export" to save JSON file
6. **Import Later** → Click "📂 Import", select JSON file
7. **Clear All** → Click "🗑️ Clear" to start fresh

### Sharing Bindings

1. Player A exports bindings: `💾 Export`
2. Player A sends JSON file to Player B
3. Player B imports: `📂 Import` → select file
4. Both players have identical bindings!

### Multiplayer Rooms

Each room gets its own bindings storage:
- Room `ABC123` bindings don't affect room `XYZ789`
- Local game bindings stay separate from multiplayer
- Switch between rooms without losing configurations

## 🛡️ Error Handling

### Import Validation
- ✅ Checks file is valid JSON
- ✅ Validates structure (object with controller IDs)
- ✅ Shows clear error messages
- ✅ Doesn't overwrite on error

### localStorage Limits
- Most browsers: ~5-10MB per origin
- Controller bindings: ~1-2KB typical usage
- Well below any practical limit

### Fallback Behavior
- If localStorage fails: bindings work in-memory only
- Logs errors to console for debugging
- Gracefully degrades without crashing

## 📊 Storage Size

Typical storage usage:
```
2 controllers × 2 slots × 40 char player ID = ~160 bytes
+ JSON overhead = ~200 bytes per game
```

You can store thousands of bindings before hitting browser limits!

## 🔄 Migration

**Upgrading from in-memory bindings:**
1. Old bindings are lost on refresh (no persistence before)
2. After update: create new bindings
3. They will auto-save going forward
4. No migration needed (nothing to migrate from)

## 🎯 Future Enhancements

Potential improvements:
- **Cloud Sync**: Save to Supabase for cross-device access
- **Binding Profiles**: Save multiple named configurations
- **Quick Switch**: Toggle between binding sets
- **Auto-Discovery**: Detect controllers and suggest bindings
- **Binding Templates**: Pre-configured setups for common scenarios
- **Server-Side Storage**: Persist bindings on hardware bridge server

## 🐛 Troubleshooting

**Bindings not saving?**
- Check browser console for localStorage errors
- Verify private/incognito mode allows localStorage
- Check available storage space

**Import fails?**
- Ensure file is valid JSON
- Check file wasn't corrupted during transfer
- Try exporting new bindings to verify format

**Bindings from wrong room?**
- Each room has separate storage
- Check you're in the correct room
- Export/import to transfer between rooms

## Files Modified

1. **src/hooks/useControllerBindings.ts** (NEW) - Persistence hook
2. **src/components/GameTracker.tsx** - Integrated hook
3. **src/components/HardwareControllerPanel.tsx** - Added UI controls

Total lines added: ~200
