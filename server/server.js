// server/server.js
const express = require('express');
const http = require('http');
const path = require('path');
const { Server } = require('socket.io');

const rooms = require('./rooms');
const drawingState = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

const PORT = process.env.PORT || 3000;

// static serve client dir
app.use(express.static(path.join(__dirname, '..', 'client')));

// socket handling
io.on('connection', (socket) => {
  console.log('connect', socket.id);
  let clientInfo = {}; // To store user's visualColor, name, etc.

  // join event: { roomId, userId, name }
  socket.on('join', ({ roomId = 'default', userId, name } = {}) => {
    socket.join(roomId);
    socket.roomId = roomId;
    socket.userId = userId || socket.id;
    socket.displayName = name || socket.userId;

    const room = rooms.getOrCreateRoom(roomId);
    // Add client and get their assigned info (including visualColor)
    clientInfo = room.addClient(socket.id, socket.userId, socket.displayName);

    // send snapshot (ops) to new client to catch up
    const snapshot = drawingState.getRoomState(roomId);
    socket.emit('joined', snapshot); // Client no longer needs visualColor sent here

    // notify presence (sends full list with visualColors)
    io.to(roomId).emit('presence', room.getClientsList());
    console.log(`socket ${socket.id} (user ${socket.userId}) joined ${roomId} with visual color ${clientInfo.visualColor}`);
  });

  // live streaming: begin/point/end
  socket.on('begin', (payload) => {
    const roomId = socket.roomId || 'default';
    // broadcast so others can render in-progress stroke
    // We use the color from the payload (what the user selected)
    socket.to(roomId).emit('stream', Object.assign({ 
        type: 'begin', 
        socketId: socket.id, 
        userId: socket.userId 
    }, payload));
  });

  socket.on('point', (payload) => {
    const roomId = socket.roomId || 'default';
    // Forward the points immediately to all other clients
    socket.to(roomId).emit('stream', {
        type: 'point', 
        socketId: socket.id, 
        userId: socket.userId,
        points: payload.points || [payload.point],
        color: payload.color,
        width: payload.width,
        tool: payload.tool
    });
  });

  socket.on('end', (payload) => {
    const roomId = socket.roomId || 'default';
    // convert to authoritative stroke op, assign opId
    // We use the color from the payload
    const op = drawingState.appendStroke(roomId, {
      userId: socket.userId || socket.id,
      tool: payload.tool,
      color: payload.color, // Use client's selected color
      width: payload.width,
      points: payload.points
    });
    // broadcast authoritative op to all clients
    io.to(roomId).emit('op', op);

    // Also send an 'end' stream event to clear remote preview
     socket.to(roomId).emit('stream', {
      type: 'end',
      socketId: socket.id,
      userId: socket.userId
    });
  });

  // undo: server chooses last stroke globally (policy)
  socket.on('undo', () => {
    const roomId = socket.roomId || 'default';
    const op = drawingState.performUndo(roomId, socket.userId || socket.id);
    if (op) io.to(roomId).emit('op', op);
  });

  // redo: server re-applies last undone target
  socket.on('redo', () => {
    const roomId = socket.roomId || 'default';
    // Note: The original `redo` sent a payload, but main.js calls it with no payload.
    // The new performRedo doesn't need it.
    const op = drawingState.performRedo(roomId, socket.userId || socket.id);
    if (op) io.to(roomId).emit('op', op);
  });

  // Clear canvas
  socket.on('clear', () => {
    const roomId = socket.roomId || 'default';
    const clearOp = drawingState.clearCanvas(roomId, socket.userId || socket.id);
    if (clearOp) {
      // Broadcast clear operation to all clients in the room
      io.to(roomId).emit('op', clearOp);
      console.log(`Canvas cleared by ${socket.userId} in room ${roomId}`);
    }
  });

  // cursor updates
  socket.on('cursor', (p) => {
    const roomId = socket.roomId || 'default';
    socket.to(roomId).emit('cursor', { 
      userId: socket.userId || socket.id, 
      x: p.x, 
      y: p.y,
      visualColor: clientInfo.visualColor // Send visual ID color
    });
  });

  socket.on('disconnect', () => {
    const roomId = socket.roomId || 'default';
    const room = rooms.getRoom(roomId);
    if (room) {
      room.removeClient(socket.id);
      io.to(roomId).emit('presence', room.getClientsList());
    }
    console.log('disconnect', socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`Server listening http://localhost:${PORT}`);
});