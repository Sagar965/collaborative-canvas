// server/rooms.js
const rooms = new Map();

// Palette of distinct, nice colors for user identification
const USER_VISUAL_COLORS = [
  '#E53935', // Red
  '#3949AB', // Indigo
  '#039BE5', // Light Blue
  '#00897B', // Teal
  '#43A047', // Green
  '#FDD835', // Yellow
  '#FB8C00', // Orange
  '#8E24AA', // Purple
  '#D81B60', // Pink
  '#6D4C41'  // Brown
];

class Room {
  constructor(id) {
    this.id = id;
    this.clients = new Map(); // socketId -> { userId, name, visualColor }
    this.nextColorIndex = 0;
  }
  addClient(socketId, userId, name) {
    const visualColor = USER_VISUAL_COLORS[this.nextColorIndex % USER_VISUAL_COLORS.length];
    this.nextColorIndex++;
    
    const clientInfo = { userId, name, visualColor };
    this.clients.set(socketId, clientInfo);
    return clientInfo;
  }
  removeClient(socketId) {
    this.clients.delete(socketId);
  }
  getClientsList() {
    return Array.from(this.clients.values());
  }
  getClient(socketId) {
    return this.clients.get(socketId);
  }
}

function getOrCreateRoom(id = 'default') {
  if (!rooms.has(id)) rooms.set(id, new Room(id));
  return rooms.get(id);
}
function getRoom(id = 'default') { return rooms.get(id); }

module.exports = {
  getOrCreateRoom,
  getRoom
};