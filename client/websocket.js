// client/websocket.js
window.socket = io();
window.socket.on('connect', () => {
  console.log('socket connected', window.socket.id);
});