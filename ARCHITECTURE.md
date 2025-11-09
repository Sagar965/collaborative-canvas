# Architecture Documentation

## Data Flow Diagram

User -> Canvas Input -> Point Processing -> WebSocket -> Server -> Broadcast -> Other Clients

1. User interacts with canvas (mouse/touch events)
2. Canvas captures points and tool properties
3. Points are buffered and throttled
4. WebSocket sends data to server
5. Server processes and validates
6. Updates are broadcast to all connected clients
7. Clients update their canvases

Ever wonder what happens when you draw something? Here's the fun journey your doodle takes:

## How Clients and Server Communicate 

### Messages Sent by the Client

1. **Join Room**
```javascript
{
  type: 'join',
  roomId: string,
  userId: string,
  name: string
}
```

2. **Begin Stroke**
```javascript
{
  type: 'begin',
  points: [{x: number, y: number, t: number}],
  color: string,
  width: number,
  tool: 'brush' | 'eraser'
}
```

3. **Add Point**
```javascript
{
  type: 'point',
  points: [{x: number, y: number, t: number}],
  color: string,
  width: number,
  tool: string
}
```

4. **End Stroke**
```javascript
{
  type: 'end',
  points: [{x: number, y: number, t: number}],
  color: string,
  width: number,
  tool: string
}
```

5. **Cursor Update**
```javascript
{
  type: 'cursor',
  x: number,
  y: number
}
```

6. **Operations**
```javascript
{
  type: 'undo' | 'redo' | 'clear'
}
```

### Messages from Server to Client

1. **Initial State**
```javascript
{
  type: 'joined',
  ops: Array<Operation>,
  undoneOps: Array<string>
}
```

2. **Real-time Updates**
```javascript
{
  type: 'stream',
  socketId: string,
  userId: string,
  points?: Array<Point>,
  color?: string,
  width?: number,
  tool?: string
}
```

3. **Operation Broadcast**
```javascript
{
  type: 'op',
  opId: string,
  userId: string,
  targetOpId?: string,
  ts: number
}
```

## How Undo/Redo Works

The application uses a global undo/redo system so that everyone shares the same drawing history.

### Operation Tracking

1. **Operation Log**
   - Every stroke is stored with its own operation ID
   - Operations are recorded in the order they were created
   - Undone operations are tracked using a Set for quick lookup

2. **State Management**
   - Server maintains authoritative operation log
   - Clients stay in sync by mirroring this list
   - Visibility of strokes is determined by whether their IDs are in the undone Set

### Operation Flow

1. **Undo Process**
   - Identify most recent visible operation
   - Add to undone operations Set
   - All clients are told to hide the stroke

2. **Redo Process**
   - Locate most recent undone operation
   - Remove from undone operations Set
   - Broadcast redo operation and all clients can see the stroke

3. **State Synchronization**
   - Global operation ordering
   - Consistent state across all clients
   - Authoritative server state

## Performance Architecture

To keep the app responsive, several optimizations are used

### Canvas Architecture

1. **Dual Canvas Implementation**
   - Primary canvas for committed strokes
   - Secondary canvas for in-progress operations
   - Optimized rendering pipeline
   - Separation of concerns for better performance

2. **Point Processing**
   - Point buffering system
   - 16ms throttling interval (60fps)
   - Batch processing for network efficiency
   - Optimized point interpolation

3. **Network Optimization**
   - Point batching for reduced network load
   - WebSocket message compression
   - Efficient binary protocols
   - Optimized payload structure

4. **State Management**
   - Incremental state updates
   - Operation-based reconstruction
   - Efficient serialization
   - Memory-optimized data structures

## Handling Simultaneous Drawing 

The system implements robust conflict resolution strategies:

### Drawing Conflicts

1. **Operation Ordering**
   - Sequential operation IDs
   - Server-enforced operation order
   - Consistent layering system
   - Atomic operation handling

2. **State Consistency**
   - Server as source of truth
   - Guaranteed operation ordering
   - Deterministic rendering
   - Conflict-free state resolution

### Synchronization Mechanism

1. **Real-time Updates**
   - Strokes are streamed as they happen
   - Server validates the updates before broadcasting
   - All clients receive the same event in the same order

2. **Concurrent Operation Handling**
   - Even if many users send events simultaneously, the server sequences them
   - No two operations conflict because ordering is enforced
   - The system eventually brings every client into the same consistent state