# Hardware Controller Integration

This document describes the hardware controller integration for physical turn progression in Nightfall Sovereigns (Twilight Imperium Tracker).

## Architecture Overview

The hardware controller system allows physical buttons to trigger turn progression in the web app. The architecture consists of three main components:

```
nRF App (Rust + RF) → Node Bridge Server → React Web App
```

### Components

1. **nRF Application** (Rust firmware)
   - Controls nRF24L01+ transceivers
   - Each physical controller supports TWO players (2 buttons)
   - Sends HTTP POST requests to the bridge server

2. **Node Bridge Server** (`server/server.js`)
   - Runs on `localhost:3001` (HTTP API)
   - Runs on `localhost:4000` (Hardware WebSocket)
   - Maintains controller→player bindings
   - Broadcasts button events to web clients

3. **React Web App**
   - Connects to bridge via WebSocket
   - Listens for hardware events
   - Maps button presses to game actions

## Event Flow

### 1. Controller Registration

The host must register which players are assigned to each controller:

**HTTP POST** to `http://localhost:3001/api/register-controller`

```json
{
  "controllerId": "controller-1",
  "playerBindings": {
    "0": "player-chad",
    "1": "player-cam"
  }
}
```

This binding is stored on the server and broadcast to all connected clients.

### 2. Button Press Events

When a player presses their button, the nRF app sends:

**HTTP POST** to `http://localhost:3001/api/button`

```json
{
  "controllerId": "controller-1",
  "playerSlot": 0,
  "action": "ADVANCE_TURN",
  "timestamp": 1733680000
}
```

**Actions:**
- `ADVANCE_TURN` - Start or end the current player's turn
- `PASS` - Mark the current player as passed in the Action Phase
- `START_TURN` - (Future) Explicitly start a turn
- `END_TURN` - (Future) Explicitly end a turn

### 3. WebSocket Broadcast

The bridge server broadcasts the event to all connected web clients:

```json
{
  "type": "ADVANCE_TURN",
  "controllerId": "controller-1",
  "playerSlot": 0,
  "playerId": "player-chad",
  "timestamp": 1733680000
}
```

### 4. React Handler

The web app validates:
1. Is this button press from the currently active player?
2. If yes, execute the action (advance turn, pass, etc.)
3. If no, ignore (prevent non-active players from advancing)

## Setup Instructions

### 1. Start the Bridge Server

```bash
cd server
npm install
node server.js
```

You should see:
```
[HTTP] Server running on http://localhost:3001
[WS] WebSocket server running on ws://localhost:3002
[HARDWARE WS] Hardware bridge WebSocket running on ws://localhost:4000
[HARDWARE API] Hardware REST endpoints available on http://localhost:3001
Ready for multiplayer connections! 🎮
Ready for hardware controllers! 🕹️
```

### 2. Enable Hardware in Web App

1. Start the web app (normally with `npm run dev`)
2. Navigate to the game tracker
3. Toggle **Hardware Controllers** to "Enabled"
4. Connection status indicator will show green when connected

### 3. Bind Controllers to Players

1. Click **"+ Add Controller Binding"**
2. Enter Controller ID (e.g., `controller-1`)
3. Select Player for Slot 0 (first button)
4. Select Player for Slot 1 (second button)
5. Click **"Save Binding"**

The binding is sent to the bridge server and will persist across refreshes (as long as the server is running).

### 4. Configure nRF App

Your nRF/Rust app should send POST requests to:
- `http://localhost:3001/api/button` (or your game laptop's local IP)

Example payload:
```json
{
  "controllerId": "controller-1",
  "playerSlot": 0,
  "action": "ADVANCE_TURN"
}
```

## API Endpoints

### Bridge Server (localhost:3001)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check, returns `{ status: "ok" }` |
| `/api/register-controller` | POST | Register player bindings for a controller |
| `/api/button` | POST | Receive button press from nRF app |
| `/api/bindings` | GET | Debug - view all registered bindings |

### WebSocket (localhost:4000/ws)

Clients connect to receive real-time hardware events.

**Event Types:**
- `CONTROLLER_BOUND` - Controller was registered
- `ADVANCE_TURN` - Button press to advance turn
- `PASS` - Button press to pass
- `HELLO` - Initial connection acknowledgment

## Code Structure

```
src/
├── types/
│   └── hardware.ts          # TypeScript types for hardware events
├── hooks/
│   └── useHardwareBridge.ts # React hook for WebSocket connection
├── components/
│   ├── HardwareControllerPanel.tsx  # UI for managing bindings
│   └── GameTracker.tsx      # Integrated hardware handlers
server/
└── server.js                # Node/Express bridge with WebSocket
```

## Security Considerations

- The bridge server runs **locally only** (localhost)
- No authentication required (assumes trusted LAN environment)
- Controller bindings are in-memory only (cleared on server restart)
- For production/online use, add authentication and HTTPS

## Deploying to Netlify

The hardware controller system works perfectly with Netlify deployment! Here's the architecture:

**Deployed Setup:**
```
Players' Browsers (Netlify) ← WebSocket → Bridge Server (Game Laptop) ← HTTP → nRF Controllers
```

### Configuration Steps

1. **On your game laptop, update `.env`:**

```bash
# Find your laptop's local IP (ipconfig on Windows)
# Example: 192.168.1.91

VITE_HARDWARE_BRIDGE_URL=ws://192.168.1.91:4000/ws
VITE_HARDWARE_BRIDGE_API=http://192.168.1.91:3001
```

2. **In Netlify environment variables, add:**
   - `VITE_HARDWARE_BRIDGE_URL` = `ws://192.168.1.91:4000/ws`
   - `VITE_HARDWARE_BRIDGE_API` = `http://192.168.1.91:3001`
   - (Replace with your actual game laptop IP)

3. **Start the bridge server on your game laptop:**
   ```bash
   cd server
   node server.js
   ```
   
   Server now listens on `0.0.0.0` (all network interfaces)

4. **Players connect to your Netlify site**
   - They'll connect via WebSocket to your laptop's IP
   - Hardware controllers work seamlessly!

### Important Notes

- **All players must be on the same local network** as your game laptop
- Your laptop's IP should be static (or use DHCP reservation)
- If using a router, no port forwarding needed (same LAN)
- Bridge server must be running before players enable hardware controllers

### Testing Deployment

1. Deploy to Netlify with environment variables set
2. Start bridge server on laptop: `node server/server.js`
3. Open Netlify URL on phone (same WiFi)
4. Enable hardware controllers
5. Should show "Connected" if laptop is reachable

## Security Considerations

- The bridge server runs **locally only** (localhost)
- No authentication required (assumes trusted LAN environment)
- Controller bindings are in-memory only (cleared on server restart)
- For production/online use, add authentication and HTTPS

## Troubleshooting

### Hardware disconnected?
1. Check bridge server is running (`node server/server.js`)
2. Verify WebSocket connection in browser console
3. Check firewall isn't blocking port 4000

### Button presses not working?
1. Verify controller is registered (`/api/bindings`)
2. Check browser console for `[Hardware]` logs
3. Ensure button press is from **active player**
4. Confirm nRF app is sending to correct endpoint

### Multiple players on same controller?
- This is expected! Each controller has **2 slots**
- Use different `playerSlot` values (0 and 1)
- Each player gets their own button

## Future Enhancements

- Persistent bindings (save to database)
- Support for 3+ players per controller
- Haptic feedback / LED confirmation
- Battle dice rolling via hardware
- Custom action mapping per phase
- Remote controller support (networked)

## Testing Without Hardware

You can test the system using `curl`:

```bash
# Register a controller
curl -X POST http://localhost:3001/api/register-controller \
  -H "Content-Type: application/json" \
  -d '{"controllerId":"test-1","playerBindings":{"0":"player-1","1":"player-2"}}'

# Simulate button press
curl -X POST http://localhost:3001/api/button \
  -H "Content-Type: application/json" \
  -d '{"controllerId":"test-1","playerSlot":0,"action":"ADVANCE_TURN"}'

# Update player lobby fields (faction/color/isReady/isHost)
curl -X POST http://localhost:3001/api/rooms/ABC123/players/update \
  -H "Content-Type: application/json" \
  -d '{"playerId":"player-1","faction":"Sol","color":"blue","isReady":true,"isHost":false}'

# Same endpoint, using playerName fallback
curl -X POST http://localhost:3001/api/rooms/ABC123/players/update \
  -H "Content-Type: application/json" \
  -d '{"playerName":"Alice","faction":"Sol","color":"blue","isReady":true}'

# Un-pass a player (unset hasPassed)
curl -X POST http://localhost:3001/api/rooms/ABC123/pass/unset \
  -H "Content-Type: application/json" \
  -d '{"playerId":"player-1"}'

# Same endpoint, using playerName fallback
curl -X POST http://localhost:3001/api/rooms/ABC123/pass/unset \
  -H "Content-Type: application/json" \
  -d '{"playerName":"Alice"}'
```

The web app should respond to these simulated button presses just like real hardware.
