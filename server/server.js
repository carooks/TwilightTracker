import express from 'express';
import { WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3001;
const WS_PORT = 3002;

// Store active game rooms
const rooms = new Map();
// Map connection to room and player
const connections = new Map();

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

// WebSocket server
const wss = new WebSocketServer({ port: WS_PORT });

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

// Start HTTP server
app.listen(PORT, () => {
  console.log(`[HTTP] Server running on http://localhost:${PORT}`);
  console.log(`[WS] WebSocket server running on ws://localhost:${WS_PORT}`);
  console.log('Ready for multiplayer connections! 🎮');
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
