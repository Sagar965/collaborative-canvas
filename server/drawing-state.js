// server/drawing-state.js
const roomsOps = new Map(); // roomId -> { seq: number, ops: [], undoneOps: Set }

function ensure(roomId = 'default') {
  if (!roomsOps.has(roomId)) {
    roomsOps.set(roomId, {
      seq: 1,
      ops: [],
      undoneOps: new Set(),  // Track undone operations
      undoStack: []          // Track undo order
    });
  }
  return roomsOps.get(roomId);
}

function appendStroke(roomId, { userId, tool, color, width, points }) {
  const room = ensure(roomId);
  const opId = String(room.seq++);
  const op = {
    type: 'stroke',
    opId,
    userId,
    tool,
    color,
    width,
    points,
    ts: Date.now()
  };
  room.ops.push(op);
  return op;
}

/**
 * Finds the last visible stroke that can be undone
 */
function findLastVisibleStroke(ops, undoneOps) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i];
    if (op.type === 'stroke' && !undoneOps.has(op.opId)) {
      return op;
    }
  }
  return null;
}

function performUndo(roomId, byUserId) {
  const room = ensure(roomId);
  const strokeToUndo = findLastVisibleStroke(room.ops, room.undoneOps);
  
  if (strokeToUndo) {
    const undoOp = {
      type: 'undo',
      opId: String(room.seq++),
      userId: byUserId,
      targetOpId: strokeToUndo.opId,
      ts: Date.now()
    };
    room.undoneOps.add(strokeToUndo.opId);
    room.undoStack.push(strokeToUndo.opId); // Add to undo stack
    room.ops.push(undoOp);
    return undoOp;
  }
  
  return null;
}

function performRedo(roomId, byUserId) {
  const room = ensure(roomId);
  
  // Get the last undone stroke from the stack
  while (room.undoStack.length > 0) {
    const lastUndoneId = room.undoStack[room.undoStack.length - 1];
    
    // If this stroke is still undone, we can redo it
    if (room.undoneOps.has(lastUndoneId)) {
      const strokeToRedo = room.ops.find(op => op.opId === lastUndoneId);
      if (strokeToRedo) {
        const redoOp = {
          type: 'redo',
          opId: String(room.seq++),
          userId: byUserId,
          targetOpId: lastUndoneId,
          ts: Date.now()
        };
        room.undoneOps.delete(lastUndoneId);
        room.undoStack.pop(); // Remove from undo stack
        room.ops.push(redoOp);
        return redoOp;
      }
    }
    room.undoStack.pop(); // Clean up invalid entries
  }
  
  return null;
}

function clearCanvas(roomId, byUserId) {
  const room = ensure(roomId);
  const clearOp = {
    type: 'clear',
    opId: String(room.seq++),
    userId: byUserId,
    ts: Date.now()
  };
  
  // Reset room state
  room.ops.length = 0;        // Clear all operations
  room.undoneOps.clear();     // Clear undo state
  room.undoStack.length = 0;  // Clear undo stack
  room.ops.push(clearOp);     // Add the clear operation
  room.seq = 1;               // Reset sequence
  
  return clearOp;
}

function getRoomState(roomId) {
  const room = ensure(roomId);
  return {
    ops: room.ops.slice(),
    undoneOps: Array.from(room.undoneOps)
  };
}

module.exports = {
  appendStroke,
  performUndo,
  performRedo,
  clearCanvas,
  getRoomState
};