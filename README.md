# Collaborative Canvas

Collaborative Canvas is a shared drawing space where multiple users can sketch together in real time. It works like a digital whiteboard — open it in a browser, invite others on your network, and everyone can draw simultaneously.

## Quick Start 

1. Clone the repository:
```bash
git clone https://github.com/Sagar965/collaborative-canvas.git
```

2. Move into the project directory:
```bash
cd collaborative-canvas
```

3. Install the required packages:
```bash
npm install
```

4. Start the application:
```bash
npm start
```

5. Open the app in your browser:
```
http://localhost:3000
```

## Testing with Multiple Users

You can simulate or involve several users in different ways:

1. **Multiple Browsers**
   - Open the app in different browsers (Chrome, Firefox, Edge). Each browser runs its own session, making it useful for quick testing.

2. **Incognito Windows**
   - Pop open a few incognito windows
   - Each one gets its own session - like having different users

3. **Mobile Devices**
   - Access the app from a phone or tablet by using your computer’s local network IP: `http://192.168.1.x:3000`
   - This also helps verify touch interactions.

4. **Invite Others**
   - Anyone connected to the same network can join by using your local IP. This provides the most realistic multi-user experience.
## Features

- Real-time collaborative drawing
- Brush and eraser tools
- Color selection and adjustable stroke width
- Undo and redo functionality shared across all users
- Indicator showing active participants
- Live cursor positions
- Full-canvas clearing option

## Important Things to Know 

1. **About Performance**

    The application may slow down after extended or very dense drawing sessions. Large groups (around 20+ users) can cause noticeable lag depending on network conditions.

2. **Browser Stuff**

    Designed for modern browsers. Touch input works on most devices, though behavior may vary slightly across platforms.

3. **Internet Reliability**

    A steady internet or LAN connection provides the best experience. Short disconnections can cause brief delays or desyncs.

4. **Canvas Size**

    The canvas spans `3000 × 2000` pixels. Scrolling is required to view the entire area.

5. **Undo/Redo Quirks**

    Undo and redo actions affect the shared state, so all users will see the result. Individual undo history is not supported.

## Project Timeline 

I spent about 13 hours building this! Here's how it went:

- Day 1 (2 hours): Implemented the core drawing functionality
- Day 2 (3 hours): Built and integrated the real-time multiplayer features
- Day 3 (2 hours): Added shared undo/redo handling and synced state logic
- Day 4 (1 hours): Made it look nice and feel smooth
- Day 5 (1 hours): Performed debugging and minor fixes
- Final hour: Uploaded the project to GitHub and deployed a live demo using Render

Hope you have fun drawing together! 🎨
