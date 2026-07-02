const { v4: uuidv4 } = require('uuid');

const ROOMS = {};
const SOCKET_ROOM_MAP = {}; // socket.id -> roomId

const ROUND_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const ROUND_INTERMISSION_MS = 10 * 1000; // 10 seconds

function createRoomState(difficulty = 'MEDIUM') {
    return {
        players: {},
        enemies: [],
        arenaWidth: 800,
        arenaHeight: 600,
        playerRadius: 15,
        enemyRadius: 12,
        baseEnemySpeed: 50,
        enemySpawnRate: 1500,
        lastSpawnTime: 0,
        difficultyTimer: 0,
        scoreTimer: 0,
        
        difficulty: difficulty,
        roundState: 'WAITING',
        roundEndTime: 0,
        roundHighScores: {}
    };
}

function generateRoomCode() {
    let code;
    do {
        code = Math.random().toString(36).substring(2, 6).toUpperCase();
    } while (ROOMS[code]);
    return code;
}

function createRoom(difficulty = 'MEDIUM') {
    const roomId = generateRoomCode();
    ROOMS[roomId] = createRoomState(difficulty);
    return roomId;
}

function roomExists(roomId) {
    return !!ROOMS[roomId];
}

function distance(x1, y1, x2, y2) {
    return Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
}

function addPlayer(roomId, socketId, name) {
    if (!ROOMS[roomId]) return;
    
    // Find safe spawn location farthest from enemies
    let safeX = ROOMS[roomId].arenaWidth / 2;
    let safeY = ROOMS[roomId].arenaHeight / 2;
    
    if (ROOMS[roomId].enemies.length > 0) {
        let maxClosestDist = -1;
        // Test 20 random points and pick the one furthest from its nearest enemy
        for (let i = 0; i < 20; i++) {
            const rx = Math.random() * (ROOMS[roomId].arenaWidth - 100) + 50;
            const ry = Math.random() * (ROOMS[roomId].arenaHeight - 100) + 50;
            
            let closestEnemyDist = Infinity;
            ROOMS[roomId].enemies.forEach(e => {
                const d = distance(rx, ry, e.x, e.y);
                if (d < closestEnemyDist) {
                    closestEnemyDist = d;
                }
            });
            
            if (closestEnemyDist > maxClosestDist) {
                maxClosestDist = closestEnemyDist;
                safeX = rx;
                safeY = ry;
            }
        }
    }
    
    ROOMS[roomId].players[socketId] = {
        id: socketId,
        name: name,
        x: safeX,
        y: safeY,
        color: 0x3b82f6,
        alive: true,
        score: 0,
        speed: 300
    };
    SOCKET_ROOM_MAP[socketId] = roomId;
    return ROOMS[roomId].players[socketId];
}

function removePlayer(socketId) {
    const roomId = SOCKET_ROOM_MAP[socketId];
    if (roomId && ROOMS[roomId]) {
        delete ROOMS[roomId].players[socketId];
        // If room is empty, we could delete it, but let's keep it simple for now
        // if (Object.keys(ROOMS[roomId].players).length === 0) { delete ROOMS[roomId]; }
    }
    delete SOCKET_ROOM_MAP[socketId];
}

function updatePlayerPosition(socketId, x, y) {
    const roomId = SOCKET_ROOM_MAP[socketId];
    if (roomId && ROOMS[roomId] && ROOMS[roomId].players[socketId] && ROOMS[roomId].players[socketId].alive) {
        ROOMS[roomId].players[socketId].x = x;
        ROOMS[roomId].players[socketId].y = y;
    }
}

function spawnEnemy(roomState) {
    const edge = Math.floor(Math.random() * 4);
    let x, y;
    if (edge === 0) { x = Math.random() * roomState.arenaWidth; y = -30; }
    else if (edge === 1) { x = roomState.arenaWidth + 30; y = Math.random() * roomState.arenaHeight; }
    else if (edge === 2) { x = Math.random() * roomState.arenaWidth; y = roomState.arenaHeight + 30; }
    else { x = -30; y = Math.random() * roomState.arenaHeight; }

    const speed = roomState.baseEnemySpeed + (Math.random() * 30 - 10);
    
    roomState.enemies.push({
        id: uuidv4(),
        x, y,
        speed
    });
}

function resetRoundState(roomState, now) {
    if (roomState.difficulty === 'EASY') {
        roomState.baseEnemySpeed = 30;
        roomState.enemySpawnRate = 2500;
    } else if (roomState.difficulty === 'HARD') {
        roomState.baseEnemySpeed = 70;
        roomState.enemySpawnRate = 1000;
    } else {
        // MEDIUM
        roomState.baseEnemySpeed = 50;
        roomState.enemySpawnRate = 1500;
    }
    roomState.enemies = [];
    roomState.roundHighScores = {};
    roomState.lastSpawnTime = now + 3000;
    roomState.difficultyTimer = now + 3000;
    roomState.scoreTimer = now + 3000;
}

function updateRoom(roomId, roomState, deltaTime, io) {
    const now = Date.now();
    const alivePlayers = Object.values(roomState.players).filter(p => p.alive);

    if (roomState.roundState === 'WAITING') {
        if (alivePlayers.length > 0) {
            roomState.roundState = 'IN_PROGRESS';
            roomState.roundEndTime = now + ROUND_DURATION_MS;
            resetRoundState(roomState, now);
        }
    } else if (roomState.roundState === 'IN_PROGRESS') {
        const remaining = roomState.roundEndTime - now;
        
        if (remaining <= 0) {
            roomState.roundState = 'ROUND_END';
            roomState.enemies = []; 
            
            const leaderboard = Object.entries(roomState.roundHighScores)
                .map(([name, score]) => ({ name, score }))
                .sort((a, b) => b.score - a.score);
                
            io.to(roomId).emit('round_end', leaderboard);
            
            setTimeout(() => {
                if (ROOMS[roomId]) {
                    ROOMS[roomId].roundState = 'WAITING';
                    Object.values(ROOMS[roomId].players).forEach(p => p.alive = false);
                }
            }, ROUND_INTERMISSION_MS);
            
            return;
        }
        
        // Difficulty scaling over time
        if (roomState.difficulty === 'MEDIUM') {
            if (now - roomState.difficultyTimer > 15000) {
                roomState.baseEnemySpeed += 10;
                roomState.enemySpawnRate = Math.max(400, roomState.enemySpawnRate - 50);
                roomState.difficultyTimer = now;
            }
        } else if (roomState.difficulty === 'HARD') {
            if (now - roomState.difficultyTimer > 10000) {
                roomState.baseEnemySpeed += 15;
                roomState.enemySpawnRate = Math.max(300, roomState.enemySpawnRate - 100);
                roomState.difficultyTimer = now;
            }
        }
        // EASY has no difficulty scaling over time

        if (now - roomState.scoreTimer > 1000) {
            alivePlayers.forEach(p => {
                p.score += 1;
                const currentHighest = roomState.roundHighScores[p.name] || 0;
                roomState.roundHighScores[p.name] = Math.max(currentHighest, p.score);
            });
            roomState.scoreTimer = now;
        }

        if (now - roomState.lastSpawnTime > roomState.enemySpawnRate && alivePlayers.length > 0) {
            spawnEnemy(roomState);
            roomState.lastSpawnTime = now;
        }

        roomState.enemies.forEach(enemy => {
            if (alivePlayers.length === 0) return; 
            
            let nearestPlayer = alivePlayers[0];
            let minDist = distance(enemy.x, enemy.y, nearestPlayer.x, nearestPlayer.y);

            for (let i = 1; i < alivePlayers.length; i++) {
                const d = distance(enemy.x, enemy.y, alivePlayers[i].x, alivePlayers[i].y);
                if (d < minDist) {
                    minDist = d;
                    nearestPlayer = alivePlayers[i];
                }
            }

            const dx = nearestPlayer.x - enemy.x;
            const dy = nearestPlayer.y - enemy.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            if (dist > 0) {
                enemy.x += (dx / dist) * enemy.speed * (deltaTime / 1000);
                enemy.y += (dy / dist) * enemy.speed * (deltaTime / 1000);
            }
        });

        for (let i = roomState.enemies.length - 1; i >= 0; i--) {
            const enemy = roomState.enemies[i];
            for (const p of alivePlayers) {
                const dist = distance(enemy.x, enemy.y, p.x, p.y);
                if (dist < roomState.playerRadius + roomState.enemyRadius) {
                    p.alive = false;
                    const currentHighest = roomState.roundHighScores[p.name] || 0;
                    roomState.roundHighScores[p.name] = Math.max(currentHighest, p.score);

                    io.to(p.id).emit('player_died', { score: p.score });
                    roomState.enemies.splice(i, 1);
                    break;
                }
            }
        }
    }

    let remainingTime = 0;
    if (roomState.roundState === 'IN_PROGRESS') {
        remainingTime = Math.max(0, Math.ceil((roomState.roundEndTime - now) / 1000));
    }
    
    const broadcastState = {
        roundState: roomState.roundState,
        remainingTime: remainingTime,
        difficulty: roomState.difficulty,
        players: Object.values(roomState.players).map(p => ({
            id: p.id, x: p.x, y: p.y, name: p.name, alive: p.alive, score: p.score
        })),
        enemies: roomState.enemies.map(e => ({ id: e.id, x: e.x, y: e.y }))
    };

    io.to(roomId).emit('game_state', broadcastState);
}

function startMultiplayerLoop(io) {
    const TICK_RATE = 30; // FPS
    const TICK_INTERVAL = 1000 / TICK_RATE;
    let lastTime = Date.now();

    setInterval(() => {
        const now = Date.now();
        const deltaTime = now - lastTime;
        lastTime = now;
        
        for (const [roomId, roomState] of Object.entries(ROOMS)) {
            updateRoom(roomId, roomState, deltaTime, io);
        }
    }, TICK_INTERVAL);
}

module.exports = {
    createRoom,
    roomExists,
    addPlayer,
    removePlayer,
    updatePlayerPosition,
    startMultiplayerLoop
};
