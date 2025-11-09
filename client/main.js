// client/main.js
(function () {
  const socket = window.socket; // from websocket.js

  const userId = 'u-' + Math.random().toString(36).slice(2, 9);
  const userName = userId; // You could prompt the user for a name here

  socket.emit('join', { roomId: 'default', userId, name: userName });

  const engine = new CanvasApp('committedCanvas', 'localCanvas');
  const brushTool = document.getElementById('brushTool');
  const eraserTool = document.getElementById('eraserTool');
  const colorInput = document.getElementById('colorInput');
  const sizeInput = document.getElementById('sizeInput');
  const undoBtn = document.getElementById('undoBtn');
  const redoBtn = document.getElementById('redoBtn');
  const clearBtn = document.getElementById('clearBtn');
  const usersList = document.getElementById('usersList');

  // Tool selection
  function setActiveTool(toolElement, toolName) {
    // Remove active class from all tools
    document.querySelectorAll('.tool-btn').forEach(btn => btn.classList.remove('active'));
    // Add active class to selected tool
    toolElement.classList.add('active');
    // Set the tool in the engine
    engine.setTool(toolName);
  }

  brushTool.addEventListener('click', () => setActiveTool(brushTool, 'brush'));
  eraserTool.addEventListener('click', () => setActiveTool(eraserTool, 'eraser'));
  
  // Color and size controls
  colorInput.addEventListener('input', (e) => engine.setColor(e.target.value));
  sizeInput.addEventListener('input', (e) => engine.setSize(parseInt(e.target.value, 10)));

  // Clear canvas functionality with confirmation
  clearBtn.addEventListener('click', () => {
    if (window.confirm('Are you sure you want to clear the entire canvas? This action cannot be undone and will affect all users.')) {
      socket.emit('clear');
    }
  });

  // pointer handling
  const localCanvas = document.getElementById('localCanvas');
  let isDown = false;
  let lastEmit = 0;
  let buffer = [];

  function getPos(e) {
    const canvasWrap = document.querySelector('.canvas-wrap');
    const r = localCanvas.getBoundingClientRect();
    // Handle touch and mouse events
    const clientX = e.clientX || (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
    const clientY = e.clientY || (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
    
    // Add scroll offset to the coordinates
    return {
      x: clientX - r.left + canvasWrap.scrollLeft,
      y: clientY - r.top + canvasWrap.scrollTop
    };
  }

  function onPointerDown(e) {
    e.preventDefault();
    isDown = true;
    if (e.pointerId) localCanvas.setPointerCapture(e.pointerId);
    
    const p = getPos(e);
    engine.beginLocal(p.x, p.y);
    buffer = [{ x: p.x, y: p.y, t: Date.now() }];
    
    // Send 'begin' with current tool settings, including the user's selected color
    socket.emit('begin', { 
        points: buffer.slice(), 
        color: engine.color, 
        width: engine.size, 
        tool: engine.tool 
    });
  }

  function onPointerMove(e) {
    e.preventDefault();
    const p = getPos(e);
    
    // We don't need to send our own cursor data, so we just update locally
    // engine.updateCursor(userId, p.x, p.y, engine.color); // This would show our own cursor
    
    const now = Date.now();
    // Throttle cursor network updates
    if (now - lastEmit > 40) {
      socket.emit('cursor', { x: p.x, y: p.y });
      lastEmit = now;
    }
    
    if (!isDown) return;
    
    engine.addLocalPoint(p.x, p.y);
    buffer.push({ x: p.x, y: p.y, t: Date.now() });
    
    // Send points more frequently for smoother real-time drawing
    if (now - lastEmit > 16) { // ~60fps throttle for points
      // Send all accumulated points since last emit
      const pointsToSend = buffer.slice(buffer.length - 2);  // Send last 2 points for smoother curves
      socket.emit('point', { 
          points: pointsToSend,
          color: engine.color, 
          width: engine.size, 
          tool: engine.tool 
      });
      lastEmit = now;
    }
  }

  function onPointerUp(e) {
    e.preventDefault();
    if (!isDown) return;
    isDown = false;
    
    if (e.pointerId) {
      try { localCanvas.releasePointerCapture(e.pointerId); } catch (e) {}
    }
    
    const pts = engine.endLocal();
    if (!pts || pts.length < 2) return;
    
    // Send final 'end' event with all points and current tool settings
    socket.emit('end', { 
        points: pts, 
        color: engine.color, 
        width: engine.size, 
        tool: engine.tool 
    });
  }
  
  // Mouse events
  localCanvas.addEventListener('pointerdown', onPointerDown);
  localCanvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  
  // Touch events
  localCanvas.addEventListener('touchstart', onPointerDown);
  localCanvas.addEventListener('touchmove', onPointerMove);
  window.addEventListener('touchend', onPointerUp);
  window.addEventListener('touchcancel', onPointerUp);


  // undo/redo
  undoBtn.addEventListener('click', () => socket.emit('undo'));
  redoBtn.addEventListener('click', () => socket.emit('redo'));

  // socket events
  socket.on('joined', (payload) => {
    if (payload && payload.ops) {
      // Initialize operations
      engine.ops = payload.ops.slice();
      
      // Initialize undone operations if provided by server
      if (payload.undoneOps) {
        engine.undoneOps = new Set(payload.undoneOps);
      }
      
      // Redraw with the complete state
      engine.redrawCommitted();
    }
  });

  socket.on('op', (op) => engine.applyOp(op));
  socket.on('stream', (s) => {
    // Don't apply our own stream events
    if (s.socketId === socket.id) return;
    engine.applyOp(s);
  });
  socket.on('cursor', (c) => {
    // Don't show our own cursor
    if (c.userId === userId) return;
    // Use the visualColor from the server for the cursor
    engine.updateCursor(c.userId, c.x, c.y, c.visualColor);
  });
  socket.on('presence', (list) => {
    usersList.innerHTML = '';
    (list || []).forEach(u => {
      const li = document.createElement('li');
      
      // Add color swatch using their visualColor
      const swatch = document.createElement('span');
      swatch.className = 'color-swatch';
      swatch.style.backgroundColor = u.visualColor || '#000';
      li.appendChild(swatch);
      
      const name = document.createTextNode(u.name || u.userId);
      li.appendChild(name);
      
      if (u.userId === userId) {
        li.style.fontWeight = 'bold';
      }
      
      usersList.appendChild(li);
    });
  });

})();