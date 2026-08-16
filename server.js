const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());

// Store settings per player key
const playerSettings = new Map();
const connectedClients = new Map();

// Rate limiting to prevent flooding
const messageTimestamps = new Map();
const RATE_LIMIT_MS = 100; // Max 1 message per 100ms per client

// HTTP GET endpoint for settings polling
app.get('/settings', (req, res) => {
  const { key } = req.query;
  if (!key) {
    return res.status(400).json({ error: 'Missing key parameter' });
  }
  
  const settings = playerSettings.get(key) || {};
  res.json({ settings });
});

// HTTP POST endpoint for updating settings (from frontend)
app.post('/settings', (req, res) => {
  const { key, settings } = req.body;
  if (!key || !settings) {
    return res.status(400).json({ error: 'Missing key or settings' });
  }
  
  playerSettings.set(key, settings);
  
  // Broadcast to connected WebSocket client if exists
  const ws = connectedClients.get(key);
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({
      type: 'UPDATE_SETTINGS',
      data: settings
    }));
  }
  
  res.json({ success: true });
});

// WebSocket connection handler
wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const clientType = url.searchParams.get('client');
  const key = url.searchParams.get('key');
  
  if (!key) {
    ws.close();
    return;
  }
  
  console.log(`WebSocket connected: ${key} (${clientType})`);
  
  // Initialize rate limiting for this client
  messageTimestamps.set(key, Date.now());
  
  if (clientType === 'roblox') {
    connectedClients.set(key, ws);
    
    // Send initial settings if available
    const settings = playerSettings.get(key);
    if (settings) {
      ws.send(JSON.stringify({
        type: 'INITIAL_SYNC',
        data: settings
      }));
    }
    
    // Set up heartbeat interval for Roblox clients (every 30 seconds)
    const heartbeatInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'PING' }));
      } else {
        clearInterval(heartbeatInterval);
      }
    }, 30000);
    
    ws.on('close', () => {
      clearInterval(heartbeatInterval);
    });
  }
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      const key = url.searchParams.get('key');
      const now = Date.now();
      const lastMessage = messageTimestamps.get(key) || 0;
      
      // Rate limit check
      if (now - lastMessage < RATE_LIMIT_MS) {
        return; // Skip message if too frequent
      }
      messageTimestamps.set(key, now);
      
      if (data.type === 'PING') {
        ws.send(JSON.stringify({ type: 'PONG' }));
      } else if (data.type === 'REQUEST_MAP_DATA') {
        // Handle map data request if needed
        ws.send(JSON.stringify({ type: 'MAP_DATA_RESPONSE', data: {} }));
      } else if (data.type === 'UPDATE_SETTINGS' && data.data && key) {
        // Handle settings update from frontend
        playerSettings.set(key, data.data);
        
        // Broadcast to connected Roblox client if exists
        const robloxWs = connectedClients.get(key);
        if (robloxWs && robloxWs.readyState === WebSocket.OPEN && robloxWs !== ws) {
          robloxWs.send(JSON.stringify({
            type: 'UPDATE_SETTINGS',
            data: data.data
          }));
        }
        
        console.log(`Settings updated for ${key} via WebSocket`);
      }
    } catch (err) {
      console.error('WebSocket message error:', err);
    }
  });
  
  ws.on('close', () => {
    console.log(`WebSocket disconnected: ${key}`);
    connectedClients.delete(key);
    messageTimestamps.delete(key);
  });
  
  ws.on('error', (error) => {
    console.error(`WebSocket error for ${key}:`, error);
    connectedClients.delete(key);
    messageTimestamps.delete(key);
  });
});

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // Listen on all interfaces
server.listen(PORT, HOST, () => {
  console.log(`Sync Bridge Server running on port ${PORT}`);
});
