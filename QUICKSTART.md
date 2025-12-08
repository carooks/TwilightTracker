# 🚀 Quick Start Guide - Multiplayer Mode

## Prerequisites
- Node.js installed
- Two terminal windows

## Start in 2 Steps

### Terminal 1 - Backend Server
```bash
cd server
npm install  # first time only
npm start
```
You should see:
```
[HTTP] Server running on http://localhost:3001
[WS] WebSocket server running on ws://localhost:3002
Ready for multiplayer connections! 🎮
```

### Terminal 2 - Frontend App
```bash
npm install  # first time only
npm run dev
```
Open: http://localhost:5173

## Play Modes

### 🎮 Host a Game (TV/Computer)
1. Click "Host Game"
2. Show the QR code to players
3. Wait for players to join and select factions
4. Click "Start Game"

### 📱 Join as Player (Phone/Tablet)
1. Scan QR code OR navigate to app and click "Join Game"
2. Enter room code (e.g., "ABC123")
3. Enter your name
4. Select your faction
5. Wait for host to start

### 🖥️ Solo Mode
- Traditional single-device tracking
- No server needed (works offline)

## Testing Multiplayer Locally

**Option 1: Same Device**
- Host: Regular browser window
- Player: Open incognito/private window

**Option 2: Multiple Devices**
- Ensure all devices on same WiFi
- Get your computer's IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)
- Update `useMultiplayer.ts` with your IP instead of `localhost`
- Players navigate to: `http://YOUR_IP:5173`

## Features

✅ Real-time game sync  
✅ Turn notifications  
✅ QR code joining  
✅ Mobile responsive  
✅ Auto-reconnect  

## Troubleshooting

**Server won't start:**
- Port 3001/3002 already in use? Close other apps
- Run: `netstat -ano | findstr :3001` to find process
- Kill it: `taskkill /PID [number] /F`

**Can't create room:**
- Backend server must be running first
- Check Terminal 1 for errors

**Players can't join:**
- All devices must be on same network
- Firewall blocking? Temporarily disable
- Use IP address instead of localhost for remote devices

**Lost connection:**
- Check if backend server is still running
- App will auto-reconnect in 3 seconds
- Refresh page as last resort

---

Enjoy your multiplayer Twilight Imperium game! 🌌
