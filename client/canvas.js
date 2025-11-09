// client/canvas.js
(function (global) {
  function scaleCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const parent = canvas.parentElement;
    
    // Use parent div dimensions instead of getBoundingClientRect
    canvas.width = Math.round(parent.clientWidth * dpr);
    canvas.height = Math.round(parent.clientHeight * dpr);
    
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function CanvasApp(committedId, localId) {
    this.committed = document.getElementById(committedId);
    this.local = document.getElementById(localId);

    // ensure sizes
    this.committed.style.width = '100%'; this.committed.style.height = '100%';
    this.local.style.width = '100%'; this.local.style.height = '100%';

    this.cctx = scaleCanvas(this.committed);
    this.lctx = scaleCanvas(this.local);

    this.tool = 'brush';
    this.color = '#000'; // This is the user's *drawing* color
    this.size = 4;

    this.isDrawing = false;
    this.currentPoints = [];

    // authoritative op history from server (stroke/undo/redo)
    this.ops = [];
    this.undoneOps = new Set(); // Track undone operations

    // remote in-progress strokes keyed by socketId
    this.remote = new Map();

    // cursors: userId -> {x,y,ts,visualColor}
    this.cursors = {};

    window.addEventListener('resize', () => {
      this.cctx = scaleCanvas(this.committed);
      this.lctx = scaleCanvas(this.local);
      this.redrawCommitted();
      this.redrawLocal(); // Redraw overlay too
    });
  }

  CanvasApp.prototype.setTool = function (t) { this.tool = t; };
  CanvasApp.prototype.setColor = function (c) { this.color = c; };
  CanvasApp.prototype.setSize = function (s) { this.size = s; };

  CanvasApp.prototype.beginLocal = function (x, y) {
    this.isDrawing = true;
    this.currentPoints = [{ x, y }];
    this.redrawLocal();
  };

  CanvasApp.prototype.addLocalPoint = function (x, y) {
    if (!this.isDrawing) return;
    this.currentPoints.push({ x, y });
    this.redrawLocal();
  };

  CanvasApp.prototype.endLocal = function () {
    if (!this.isDrawing) return null;
    this.isDrawing = false;
    const pts = this.currentPoints.slice();
    this.currentPoints = [];
    this.redrawLocal(); // Clear local preview
    return pts;
  };

  CanvasApp.prototype.clearLocal = function () {
    this.lctx.clearRect(0, 0, this.local.width, this.local.height);
  };

  CanvasApp.prototype.clearCommitted = function () {
    this.cctx.clearRect(0, 0, this.committed.width, this.committed.height);
  };

  CanvasApp.prototype.drawPath = function (ctx, pts, isEraser, color, size) {
    if (!pts || pts.length < 2) return;
    ctx.save();
    ctx.beginPath();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    // Eraser tool uses a larger width
    ctx.lineWidth = size * (isEraser ? 2.5 : 1); 
    if (isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)'; // Eraser just needs a color
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color || '#000';
    }
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  };

  // Draws all "ephemeral" things: local stroke, remote strokes, cursors
  CanvasApp.prototype.redrawLocal = function () {
    this.clearLocal();
    
    // draw current local stroke
    this.drawPath(this.lctx, this.currentPoints, this.tool === 'eraser', this.color, this.size);
    
    // draw remote in-progress strokes
    for (const entry of this.remote.values()) {
      this.drawPath(this.lctx, entry.points, entry.tool === 'eraser', entry.color, entry.width);
    }
    
    // draw cursors
    const now = Date.now();
    for (const uid in this.cursors) {
      const c = this.cursors[uid];
      if (now - c.ts > 5000) { // Clear cursors older than 5s
        delete this.cursors[uid];
        continue;
      }
      this.drawCursor(c.x, c.y, c.visualColor, uid);
    }
  };

  CanvasApp.prototype.drawCursor = function(x, y, color, userId) {
    const ctx = this.lctx;
    ctx.save();
    
    // Draw a pointer shape
    ctx.fillStyle = color || '#F00';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 14, y + 14);
    ctx.lineTo(x + 8, y + 16);
    ctx.lineTo(x, y);
    ctx.closePath();
    
    ctx.stroke();
    ctx.fill();

    // Draw user name
    ctx.fillStyle = 'black';
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 3;
    ctx.font = '12px Arial';
    ctx.strokeText(userId, x + 18, y + 18);
    ctx.fillText(userId, x + 18, y + 18);
    
    ctx.restore();
  }

  CanvasApp.prototype.drawStrokeCommitted = function (stroke) {
    this.drawPath(this.cctx, stroke.points, stroke.tool === 'eraser', stroke.color, stroke.width);
  };

  CanvasApp.prototype.redrawCommitted = function () {
    this.clearCommitted();
    this.undoneOps.clear(); // Reset undo state
    
    let lastClearIndex = -1;
    
    // Find the last clear operation
    for (let i = this.ops.length - 1; i >= 0; i--) {
      if (this.ops[i].type === 'clear') {
        lastClearIndex = i;
        break;
      }
    }
    
    // Only process operations after the last clear
    const relevantOps = this.ops.slice(lastClearIndex + 1);
    
    // First pass: build undo state
    for (const op of relevantOps) {
      if (op.type === 'undo') {
        this.undoneOps.add(op.targetOpId);
      } else if (op.type === 'redo') {
        this.undoneOps.delete(op.targetOpId);
      }
    }
    
    // Second pass: draw visible strokes
    for (const op of relevantOps) {
      if (op.type === 'stroke' && !this.undoneOps.has(op.opId)) {
        this.drawStrokeCommitted(op);
      }
    }
  };

  // apply server op (authoritative) or streaming op
  CanvasApp.prototype.applyOp = function (op) {
    if (!op) return;
    
    if (op.type === 'clear') {
      // Handle clear operation
      this.ops = [op];  // Reset operations to just the clear
      this.undoneOps.clear();  // Clear undo state
      this.clearCommitted();  // Clear the canvas
      this.clearLocal();      // Clear any in-progress drawings
      return;
    }
    
    if (op.type === 'stroke' || op.type === 'undo' || op.type === 'redo') {
      // Skip if we've already applied this op
      if (this.ops.find(o => o.opId === op.opId)) return;
      
      // Add the new operation
      this.ops.push(op);
      
      // Update the undo state
      if (op.type === 'undo') {
        this.undoneOps.add(op.targetOpId);
      } else if (op.type === 'redo') {
        this.undoneOps.delete(op.targetOpId);
      }
      
      // Redraw the canvas
      this.redrawCommitted();
    
    } else if (op.type === 'begin' || op.type === 'point' || op.type === 'end') {
      // Real-time streaming op
      const key = op.socketId || op.fromSocket || op.userId || 'remote';
      
      if (op.type === 'begin') {
        this.remote.set(key, { 
          points: (op.points || []).slice(), 
          color: op.color, // Use the drawing color from the op
          width: op.width, 
          tool: op.tool 
        });
      } else if (op.type === 'point') {
        const entry = this.remote.get(key);
        if (entry) {
          // Add all points from the batch
          if (op.points) {
            entry.points.push(...op.points);
          } else if (op.point) {
            entry.points.push(op.point);
          }
        }
      } else if (op.type === 'end') {
        this.remote.delete(key);
      }
      
      // redraw overlay (local canvas)
      this.redrawLocal();
    }
  };

  CanvasApp.prototype.updateCursor = function (userId, x, y, visualColor) {
    this.cursors[userId] = { x, y, ts: Date.now(), visualColor: visualColor || '#F00' };
    this.redrawLocal(); // Redraw overlay to show new cursor position
  };

  global.CanvasApp = CanvasApp;
})(window);