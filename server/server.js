const express = require('express');
const http = require('http');
const path = require('path');
const cors = require('cors');
const { Server } = require('socket.io');

const { initDB } = require('./rethinkdb');
const routes = require('./routes');
const { initLiveLeaderboard } = require('./liveLeaderboard');
const { createRoom, roomExists, addPlayer, removePlayer, updatePlayerPosition, startMultiplayerLoop } = require('./multiplayerLogic');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*', // For development, allow all
    }
});

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));

// API Routes
app.use('/api', routes);

// Fallback to index.html for single-page style serving (if needed)
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Socket.io connection handling
io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);
    
    socket.on('create_room', (name, difficulty) => {
        const roomId = createRoom(difficulty);
        socket.join(roomId);
        const p = addPlayer(roomId, socket.id, name);
        socket.emit('room_created', roomId, p.x, p.y);
    });

    socket.on('join_room', (roomId, name) => {
        const upperId = roomId.toUpperCase();
        if (roomExists(upperId)) {
            socket.join(upperId);
            const p = addPlayer(upperId, socket.id, name);
            socket.emit('room_joined', upperId, p.x, p.y);
        } else {
            socket.emit('room_error', 'Invalid Room Code');
        }
    });

    socket.on('player_moved', (data) => {
        updatePlayerPosition(socket.id, data.x, data.y);
    });

    socket.on('leave_room', () => {
        removePlayer(socket.id);
    });

    socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);
        removePlayer(socket.id);
    });
});

// Initialize Database and Start Server
initDB()
    .then(() => {
        // Start changefeed listener
        initLiveLeaderboard(io);
        
        // Start Multiplayer Loop
        startMultiplayerLoop(io);

        // Start listening
        server.listen(PORT, () => {
            console.log(`Server is running on http://localhost:${PORT}`);
        });
    })
    .catch(err => {
        console.error('Failed to initialize database, shutting down server.');
        process.exit(1);
    });
