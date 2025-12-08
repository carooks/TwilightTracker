# Twilight Imperium Tracker - Multiplayer Setup

## 🎮 Multiplayer Mode (Jackbox.tv-style)

The tracker now supports multiplayer mode where players can join from their own devices using QR codes or room codes, similar to Jackbox games!

### Architecture

- **Host Screen** (TV/Monitor): Displays the full game tracker with a room code
- **Player Devices** (Phones/Tablets): Join via QR code or room code
- **Backend Server**: WebSocket server for real-time synchronization

### Setup Instructions

#### 1. Start the Backend Server

```bash
cd server
npm install
npm start
```

The server will run on:
- HTTP API: `http://localhost:3001`
- WebSocket: `ws://localhost:3002`

#### 2. Start the Frontend

In a separate terminal:

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

#### 3. Choose Game Mode

You'll see three options:

1. **🖥️ Solo Mode** - Traditional single-device tracking
2. **🎮 Host Game** - Create a multiplayer room
3. **📱 Join Game** - Join an existing room

### How to Play Multiplayer

#### Host Setup:
1. Select "Host Game"
2. Share the room code or QR code with players
3. Wait for players to join and select their factions
4. Click "Start Game" when everyone is ready

#### Player Setup:
1. Scan QR code with phone camera OR enter room code manually
2. Select "Join Game" mode
3. Enter your name
4. Choose your faction
5. Wait for host to start

#### During Game:
- **Host**: Controls the game tracker as normal
- **Players**: 
  - See their own stats (VP, faction, etc.)
  - Get notifications when it's their turn
  - Can end their turn from their device
  - Receive browser notifications (if enabled)

### Features

✅ QR code generation for easy joining  
✅ Real-time state synchronization  
✅ Turn notifications with sound/vibration  
✅ Mobile-responsive player view  
✅ Automatic reconnection handling  
✅ Room cleanup after 4 hours of inactivity  

### Tech Stack

**Backend:**
- Express.js (HTTP API)
- WebSocket (ws library)
- UUID for unique IDs

**Frontend:**
- React + TypeScript
- react-qr-code for QR generation
- WebSocket client
- Browser Notification API

### Deployment

#### Backend (Render/Railway/Heroku):
1. Push `server/` directory
2. Set start command: `node server.js`
3. Note the deployed URL

#### Frontend (Netlify/Vercel):
1. Update `useMultiplayer.ts` with production URLs:
   ```typescript
   const WS_URL = 'wss://your-backend.com';
   const API_URL = 'https://your-backend.com';
   ```
2. Deploy with `npm run build`

### Troubleshooting

**"Failed to create room" error:**
- Make sure the backend server is running on port 3001
- Check that nothing else is using ports 3001/3002

**Players can't connect:**
- Ensure all devices are on the same network (for local testing)
- For production, use HTTPS/WSS with valid certificates

**Connection keeps dropping:**
- Check browser console for WebSocket errors
- Verify firewall isn't blocking ports 3001/3002

### Development Notes

**Room Codes:**
- 6-character alphanumeric codes (excluding confusing characters like O/0, I/1)
- Generated on server, unique per room

**State Sync:**
- Host broadcasts game state changes via WebSocket
- Players receive updates in real-time
- Optimistic updates with server validation

**Security Considerations:**
- No authentication (suitable for local/trusted networks)
- Room codes prevent random joining
- Add authentication for public deployment

### Future Enhancements

- [ ] Spectator mode (view-only access)
- [ ] Chat system between players
- [ ] Host migration if host disconnects
- [ ] Player avatars/icons
- [ ] Game history replay for reconnecting players
- [ ] Password-protected rooms
- [ ] Custom room codes

---

Built with ❤️ for Twilight Imperium enthusiasts
