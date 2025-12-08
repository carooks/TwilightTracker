# 🎮 Multiplayer Flow Demo

## Visual Guide to Jackbox.tv-Style Multiplayer

### Step 1: Mode Selection 🎯

When you open the app, you see three beautiful cards:

```
┌──────────────────────────────────────────────────────┐
│      TWILIGHT IMPERIUM TRACKER                       │
│      Choose your game mode                           │
├──────────────────────────────────────────────────────┤
│                                                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │
│  │ 🖥️ Solo     │  │ 🎮 Host     │  │ 📱 Join     │ │
│  │   Mode      │  │   Game      │  │   Game      │ │
│  ├─────────────┤  ├─────────────┤  ├─────────────┤ │
│  │ Track your  │  │ Create a    │  │ Join an     │ │
│  │ game on     │  │ multiplayer │  │ existing    │ │
│  │ this device │  │ room with   │  │ room with   │ │
│  │ only        │  │ QR code     │  │ a code      │ │
│  └─────────────┘  └─────────────┘  └─────────────┘ │
└──────────────────────────────────────────────────────┘
```

### Step 2a: Host Creates Room 🎮

Click "Host Game" → Room created instantly!

```
┌─────────────────────────────────────────────────────┐
│        🎮 MULTIPLAYER LOBBY                         │
│        Scan the QR code or enter the room code      │
├─────────────────────────────────────────────────────┤
│                                                     │
│   ┌─────────────┐        Room Code                 │
│   │             │        ┌──────────────┐          │
│   │   QR CODE   │        │   ABC123     │          │
│   │             │        └──────────────┘          │
│   │   [Scan]    │        📋 Copy Code              │
│   └─────────────┘                                  │
│   Scan with phone                                  │
│                                                     │
│   ┌─── Players (3) ──────────────── 3/3 ready ───┐│
│   │ ✅ Chad - The Arborec (#22c55e)              ││
│   │ ✅ Sarah - Barony of Letnev (#dc2626)        ││
│   │ ✅ Mike - Federation of Sol (#3b82f6)        ││
│   └──────────────────────────────────────────────┘│
│                                                     │
│   [Cancel]                    [🚀 Start Game]      │
└─────────────────────────────────────────────────────┘
```

### Step 2b: Players Join 📱

Scan QR or enter code manually:

```
┌──────────────────────────────────┐
│     📱 JOIN GAME                 │
│     Enter the room code          │
├──────────────────────────────────┤
│                                  │
│  Room Code                       │
│  ┌────────────────────────────┐ │
│  │        ABC123              │ │
│  └────────────────────────────┘ │
│                                  │
│  Your Name                       │
│  ┌────────────────────────────┐ │
│  │  Sarah                     │ │
│  └────────────────────────────┘ │
│                                  │
│  [Back]     [Join Game]          │
└──────────────────────────────────┘
```

### Step 3: Players Select Factions 🌟

Each player sees faction grid on their device:

```
┌──────────────────────────────────────┐
│   SELECT YOUR FACTION                │
│   Room: ABC123 • Sarah               │
├──────────────────────────────────────┤
│                                      │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐        │
│ │🟢  │ │🔴  │ │🔵  │ │🟣  │        │
│ │Arb │ │Let │ │Sol │ │Cre │        │
│ │Tak │ │    │ │    │ │    │        │
│ └────┘ └────┘ └────┘ └────┘        │
│                                      │
│ ┌────┐ ┌────┐ ┌────┐ ┌────┐        │
│ │🟠  │ │🟡  │ │🟢  │ │⚫  │        │
│ │Mua │ │Hac │ │Naa │ │L1Z │        │
│ │    │ │    │ │    │ │Tak │        │
│ └────┘ └────┘ └────┘ └────┘        │
│                                      │
│ ✓ Barony of Letnev Selected          │
│ Waiting for host to start...         │
└──────────────────────────────────────┘
```

Host sees everyone's choices update in real-time!

### Step 4: Game Starts! 🚀

**Host Screen (TV):**
Shows full game tracker with all features

**Player Screens (Phones):**
```
┌──────────────────────────────────────┐
│   Barony of Letnev                   │
│   Sarah • Room: ABC123               │
├──────────────────────────────────────┤
│                                      │
│   ┌──────────┐  ┌──────────┐        │
│   │    3     │  │    2     │        │
│   │ Victory  │  │  Round   │        │
│   │ Points   │  │          │        │
│   └──────────┘  └──────────┘        │
│                                      │
│   ┌────────────────────────────┐    │
│   │ ⏳ Waiting for your turn   │    │
│   │ Current: Chad              │    │
│   └────────────────────────────┘    │
│                                      │
│   [Leave]                            │
└──────────────────────────────────────┘
```

### Step 5: Turn Notification! 🔔

When it's your turn:

```
┌──────────────────────────────────────┐
│   ┌─────────────────────────────┐   │
│   │  🔔 IT'S YOUR TURN!         │   │
│   └─────────────────────────────┘   │
│                                      │
│   Barony of Letnev                   │
│   Sarah • Room: ABC123               │
├──────────────────────────────────────┤
│                                      │
│   ┌──────────┐  ┌──────────┐        │
│   │    3     │  │    2     │        │
│   │ Victory  │  │  Round   │        │
│   │ Points   │  │          │        │
│   └──────────┘  └──────────┘        │
│                                      │
│   ┌────────────────────────────┐    │
│   │    🎯 YOUR TURN            │    │
│   │                            │    │
│   │    [End Turn]              │    │
│   └────────────────────────────┘    │
│                                      │
└──────────────────────────────────────┘
```

**Notification appears as:**
- Browser notification (desktop/mobile)
- Visual banner at top
- Vibration (if supported)
- Sound (optional)

### Technical Flow Diagram

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Host      │◄───────►│   Backend    │◄───────►│   Player    │
│   (TV)      │         │   Server     │         │   (Phone)   │
└─────────────┘         └──────────────┘         └─────────────┘
      │                        │                         │
      │ 1. Create Room         │                         │
      ├───────────────────────►│                         │
      │◄─── Room Code          │                         │
      │                        │                         │
      │                        │ 2. Join Room            │
      │                        │◄────────────────────────┤
      │                        ├────── Player ID ───────►│
      │                        │                         │
      │ 3. Register WS         │                         │
      ├───────────────────────►│                         │
      │                        │ 4. Register WS          │
      │                        │◄────────────────────────┤
      │                        │                         │
      │ 5. Select Faction      │                         │
      │◄───────────────────────┼─────────────────────────┤
      │                        │                         │
      │ 6. Start Game          │                         │
      ├───────────────────────►│                         │
      │                        ├────── Game State ──────►│
      │                        │                         │
      │ 7. End Turn            │                         │
      │                        │◄────────────────────────┤
      │◄─── Turn Ended ────────┤                         │
      │                        ├────── Next Turn ───────►│
```

## Key Features

✨ **QR Code Magic**: Point phone → Instant join  
🔄 **Real-time Sync**: Changes appear on all devices instantly  
🔔 **Smart Notifications**: Browser + vibration + sound  
📱 **Mobile Optimized**: Works perfectly on phones/tablets  
🔌 **Auto-Reconnect**: Handles network hiccups gracefully  
🎨 **Beautiful UI**: Dark space theme, smooth animations  

## Testing Tips

**Single Device Testing:**
1. Open normal browser window (Host)
2. Open incognito/private window (Player)
3. Both connect to same room code

**Multi-Device Testing:**
1. Start both servers
2. Find your computer's IP: `ipconfig` or `ifconfig`
3. Update `useMultiplayer.ts` with IP instead of localhost
4. Connect phones to same WiFi
5. Navigate to `http://YOUR_IP:5173`

## Common Issues & Fixes

❌ **"Failed to create room"**  
✅ Start backend server first: `cd server && npm start`

❌ **Players can't join**  
✅ Check all devices on same network  
✅ Use IP address instead of localhost

❌ **Connection drops**  
✅ App auto-reconnects in 3 seconds  
✅ Check firewall settings

---

**Built with the Jackbox.tv experience in mind!** 🎮✨
