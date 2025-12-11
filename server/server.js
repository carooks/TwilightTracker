import express from 'express';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import cors from 'cors';

const app = express();
const httpServer = createServer(app);

// CORS configuration for production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? [
        /\.netlify\.app$/, // Allow all Netlify deploy URLs
        'https://twilighttracker.netlify.app', // Your main Netlify URL (update this after deployment)
        'http://localhost:5173', // Local development
      ]
    : '*', // Allow all origins in development
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Root endpoint for Railway to detect the service
app.get('/', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Twilight Tracker API',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      rooms: '/api/rooms/*',
      hardware: '/api/button, /api/register-controller'
    }
  });
});

// Store active game rooms
const rooms = new Map();
// Map connection to room and player
const connections = new Map();
// Hardware controller bindings: controllerId -> { [playerSlot: number]: playerId }
const controllerBindings = new Map();

// Generate a simple 6-character room code
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

// Create a new game room
app.post('/api/rooms/create', (req, res) => {
  const roomCode = generateRoomCode();
  const roomId = uuidv4();
  
  const room = {
    id: roomId,
    code: roomCode,
    hostId: null,
    players: [],
    gameState: null,
    createdAt: Date.now(),
  };
  
  rooms.set(roomCode, room);
  
  console.log(`[ROOM CREATED] Code: ${roomCode}, ID: ${roomId}`);
  
  res.json({ roomCode, roomId });
});

// Join a room
app.post('/api/rooms/join', (req, res) => {
  const { roomCode, playerName } = req.body;
  
  const room = rooms.get(roomCode.toUpperCase());
  
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  
  // Check if player already exists
  const existingPlayer = room.players.find(p => p.name === playerName);
  if (existingPlayer) {
    return res.json({ 
      success: true, 
      playerId: existingPlayer.id,
      roomId: room.id 
    });
  }
  
  const playerId = uuidv4();
  const player = {
    id: playerId,
    name: playerName,
    faction: null,
    isReady: false,
    joinedAt: Date.now(),
  };
  
  room.players.push(player);
  
  console.log(`[PLAYER JOINED] ${playerName} joined room ${roomCode}`);
  
  // Broadcast update to all connections in this room
  broadcastToRoom(roomCode, {
    type: 'PLAYER_JOINED',
    player,
    players: room.players,
  });
  
  res.json({ success: true, playerId, roomId: room.id });
});

// Get room info
app.get('/api/rooms/:roomCode', (req, res) => {
  const room = rooms.get(req.params.roomCode.toUpperCase());
  
  if (!room) {
    return res.status(404).json({ error: 'Room not found' });
  }
  
  res.json({
    code: room.code,
    players: room.players,
    gameState: room.gameState,
  });
});

// WebSocket server (multiplayer) - mounted on /ws path
const wss = new WebSocketServer({ 
  server: httpServer,
  path: '/ws'
});

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      handleWebSocketMessage(ws, data);
    } catch (error) {
      console.error('[WS] Error parsing message:', error);
    }
  });
  
  ws.on('close', () => {
    const connection = connections.get(ws);
    if (connection) {
      console.log(`[WS] Client disconnected from room ${connection.roomCode}`);
      connections.delete(ws);
    }
  });
});

function handleWebSocketMessage(ws, data) {
  const { type, roomCode, playerId, payload } = data;
  
  switch (type) {
    case 'REGISTER':
      // Register this connection to a room
      connections.set(ws, { roomCode: roomCode.toUpperCase(), playerId });
      console.log(`[WS] Registered player ${playerId} in room ${roomCode}`);
      
      // Send current room state
      const room = rooms.get(roomCode.toUpperCase());
      if (room) {
        ws.send(JSON.stringify({
          type: 'ROOM_STATE',
          room,
        }));
      }
      break;
      
    case 'UPDATE_GAME_STATE':
      // Host updates game state
      const updateRoom = rooms.get(roomCode.toUpperCase());
      if (updateRoom) {
        updateRoom.gameState = payload;
        broadcastToRoom(roomCode.toUpperCase(), {
          type: 'GAME_STATE_UPDATED',
          gameState: payload,
        });
      }
      break;
      
    case 'PLAYER_ACTION':
      // Player performs an action (end turn, etc.)
      broadcastToRoom(roomCode.toUpperCase(), {
        type: 'PLAYER_ACTION',
        playerId,
        action: payload,
      }, ws);
      break;
      
    case 'SELECT_FACTION':
      // Player selects their faction
      const factionRoom = rooms.get(roomCode.toUpperCase());
      if (factionRoom) {
        const player = factionRoom.players.find(p => p.id === playerId);
        if (player) {
          player.faction = payload.faction;
          player.color = payload.color;
          player.isReady = true;
          
          broadcastToRoom(roomCode.toUpperCase(), {
            type: 'PLAYER_UPDATED',
            player,
            players: factionRoom.players,
          });
        }
      }
      break;
  }
}

function broadcastToRoom(roomCode, message, exclude = null) {
  connections.forEach((connection, ws) => {
    if (connection.roomCode === roomCode && ws !== exclude) {
      ws.send(JSON.stringify(message));
    }
  });
}

// ============================================================================
// HARDWARE BRIDGE ENDPOINTS
// ============================================================================

// Store connected hardware bridge WebSocket clients
const hardwareClients = new Set();

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// Register controller bindings (called by host UI)
app.post('/api/register-controller', (req, res) => {
  const { controllerId, playerBindings } = req.body;

  if (!controllerId || typeof controllerId !== 'string') {
    return res.status(400).json({ error: 'controllerId must be a non-empty string' });
  }

  if (!playerBindings || typeof playerBindings !== 'object') {
    return res.status(400).json({ error: 'playerBindings must be an object' });
  }

  // Store the bindings
  controllerBindings.set(controllerId, playerBindings);
  
  console.log(`[HARDWARE] Registered controller ${controllerId}:`, playerBindings);

  // Broadcast to hardware clients
  broadcastToHardwareClients({
    type: 'CONTROLLER_BOUND',
    controllerId,
    playerBindings,
    timestamp: Date.now(),
  });

  res.json({ ok: true, controllerId, playerBindings });
});

// Receive button presses from nRF app
app.post('/api/button', (req, res) => {
  const { controllerId, playerSlot, action, timestamp } = req.body;

  if (!controllerId) {
    return res.status(400).json({ error: 'controllerId is required' });
  }

  if (playerSlot === undefined || playerSlot === null) {
    return res.status(400).json({ error: 'playerSlot is required' });
  }

  if (!action) {
    return res.status(400).json({ error: 'action is required' });
  }

  // Look up player bindings for this controller
  const playerBindings = controllerBindings.get(controllerId) || {};
  const playerId = playerBindings[playerSlot] || null;

  console.log(`[HARDWARE] Button press: controller=${controllerId}, slot=${playerSlot}, action=${action}, player=${playerId}`);

  // Broadcast to all hardware bridge clients
  broadcastToHardwareClients({
    type: action, // e.g. "ADVANCE_TURN" or "PASS"
    controllerId,
    playerSlot,
    playerId,
    timestamp: timestamp || Date.now(),
  });

  res.json({ ok: true });
});

// Debug endpoint - view all bindings
app.get('/api/bindings', (req, res) => {
  const bindings = {};
  controllerBindings.forEach((value, key) => {
    bindings[key] = value;
  });
  res.json({ bindings, count: controllerBindings.size });
});

// Broadcast message to all hardware bridge WebSocket clients
function broadcastToHardwareClients(message) {
  const messageStr = JSON.stringify(message);
  let sent = 0;
  
  hardwareClients.forEach((ws) => {
    if (ws.readyState === 1) { // WebSocket.OPEN
      ws.send(messageStr);
      sent++;
    }
  });
  
  console.log(`[HARDWARE WS] Broadcast to ${sent} clients:`, message.type);
}

// ============================================================================
// HARDWARE BRIDGE WEBSOCKET SERVER (on /hardware-ws path)
// ============================================================================

const hardwareWss = new WebSocketServer({ 
  server: httpServer,
  path: '/hardware-ws'
});

hardwareWss.on('connection', (ws) => {
  console.log('[HARDWARE WS] Client connected');
  hardwareClients.add(ws);

  // Send hello message
  ws.send(JSON.stringify({ type: 'HELLO', message: 'Hardware bridge connected', timestamp: Date.now() }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      console.log('[HARDWARE WS] Received:', data);
      
      // Echo back for testing, or handle specific messages
      if (data.type === 'HELLO') {
        ws.send(JSON.stringify({ type: 'HELLO', message: 'PONG', timestamp: Date.now() }));
      }
    } catch (error) {
      console.error('[HARDWARE WS] Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    console.log('[HARDWARE WS] Client disconnected');
    hardwareClients.delete(ws);
  });

  ws.on('error', (error) => {
    console.error('[HARDWARE WS] WebSocket error:', error);
    hardwareClients.delete(ws);
  });
});

// ============================================================================
// START SERVERS
// ============================================================================

// Start HTTP server
httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`[HTTP] Server running on http://localhost:${PORT}`);
  console.log(`[WS] WebSocket server running on ws://localhost:${PORT}/ws`);
  console.log(`[HARDWARE WS] Hardware bridge WebSocket running on ws://localhost:${PORT}/hardware-ws`);
  console.log(`[HARDWARE API] Hardware REST endpoints available on http://localhost:${PORT}`);
  console.log('');
  console.log('💡 For networked access, players can connect to:');
  console.log(`   Multiplayer WS: ws://<YOUR-IP>:${PORT}/ws`);
  console.log(`   Hardware WS: ws://<YOUR-IP>:${PORT}/hardware-ws`);
  console.log(`   Hardware API: http://<YOUR-IP>:${PORT}`);
  console.log('');
  console.log('Ready for multiplayer connections! 🎮');
  console.log('Ready for hardware controllers! 🕹️');
});

// Cleanup old rooms every hour
const hourMs = 60 * 60 * 1000;
setInterval(() => {
  const now = Date.now();
  
  rooms.forEach((room, code) => {
    if (now - room.createdAt > hourMs * 4) { // 4 hours
      rooms.delete(code);
      console.log(`[CLEANUP] Removed old room ${code}`);
    }
  });
}, hourMs);
