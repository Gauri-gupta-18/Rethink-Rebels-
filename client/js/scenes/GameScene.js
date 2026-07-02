import { socket } from '../api.js';

export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    init(data) {
        this.playerName = data.playerName || 'Unknown';
        this.roomId = data.roomId;
        this.spawnX = data.spawnX;
        this.spawnY = data.spawnY;
        this.playerProfile = { highScore: 0, achievements: [] };
    }

    create() {
        const lbContainer = document.getElementById('leaderboard-container');
        if (lbContainer) {
            lbContainer.style.display = 'block';
            const h2 = lbContainer.querySelector('h2');
            if (h2) h2.innerText = 'Room Leaderboard';
        }

        this.cameras.main.setBackgroundColor('#0f172a');
        const { width, height } = this.scale;
        
        // Let server know we joined
        socket.emit('join_game', this.playerName);

        // Fetch player profile for achievements
        fetch(`/api/player/${this.playerName}`)
            .then(res => res.json())
            .then(data => {
                this.playerProfile = data;
            })
            .catch(err => console.error("Could not load profile", err));

        // Graphics groups for rendering others
        this.otherPlayers = {}; // id: { circle, nameText, targetX, targetY }
        this.enemies = {}; // id: { circle, targetX, targetY }

        // Local Player Physics (Client-Side Prediction)
        const playerRadius = 15;
        const initialX = this.spawnX !== undefined ? this.spawnX : width / 2;
        const initialY = this.spawnY !== undefined ? this.spawnY : height / 2;
        
        this.player = this.add.circle(initialX, initialY, playerRadius, 0x3b82f6);
        this.physics.add.existing(this.player);
        this.player.body.setCollideWorldBounds(true);
        this.player.body.setCircle(playerRadius);
        this.playerSpeed = 300;

        // Inputs (WASD)
        this.keys = this.input.keyboard.addKeys({
            w: Phaser.Input.Keyboard.KeyCodes.W,
            a: Phaser.Input.Keyboard.KeyCodes.A,
            s: Phaser.Input.Keyboard.KeyCodes.S,
            d: Phaser.Input.Keyboard.KeyCodes.D
        });

        // UI Texts
        this.scoreText = this.add.text(20, 20, 'Score: 0', {
            fontFamily: 'Outfit', fontSize: '24px', color: '#ffffff'
        });
        
        // Difficulty Text (Top Left below Score)
        this.difficultyText = this.add.text(20, 50, 'Difficulty: -', {
            fontFamily: 'Outfit', fontSize: '18px', color: '#94a3b8'
        });
        
        // Room Code Text (Top Right)
        this.add.text(width - 20, 20, `Room: ${this.roomId}`, {
            fontFamily: 'Outfit', fontSize: '20px', color: '#64748b'
        }).setOrigin(1, 0);
        
        // Round Timer Text (Top Center)
        this.roundTimerText = this.add.text(width / 2, 20, 'Waiting for players...', {
            fontFamily: 'Outfit', fontSize: '24px', color: '#f59e0b', fontStyle: 'bold'
        }).setOrigin(0.5, 0);

        // Leave Button
        const leaveBtn = this.add.text(20, height - 20, '← LEAVE', {
            fontFamily: 'Outfit',
            fontSize: '18px',
            color: '#ef4444',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            padding: { x: 15, y: 8 }
        }).setOrigin(0, 1).setInteractive();

        leaveBtn.on('pointerdown', () => {
            if (this.isDead) return;
            this.isDead = true;
            this.physics.pause();
            
            socket.emit('leave_room');
            socket.off('game_state');
            socket.off('player_died');
            socket.off('round_end');
            
            document.getElementById('leaderboard-container').style.display = 'none';
            this.scene.start('TitleScene');
        });

        this.isDead = false;
        this.lastScore = -1;
        
        // Cache for leaderboard html to avoid excessive DOM updates
        this.lastLbHtml = '';
        
        // Listen to server game state
        socket.on('game_state', (state) => {
            this.updateStateTargets(state);
        });

        // Listen for death
        socket.on('player_died', (data) => {
            if (this.isDead) return;
            this.isDead = true;
            this.physics.pause();
            this.player.setFillStyle(0xff0000);

            // Remove listeners so they don't stack if we rejoin
            socket.off('game_state');
            socket.off('player_died');
            socket.off('round_end');

            this.tweens.add({
                targets: this.player,
                scale: 3,
                alpha: 0,
                duration: 500,
                onComplete: () => {
                    this.scene.start('GameOverScene', { 
                        playerName: this.playerName, 
                        score: data.score,
                        roomId: this.roomId
                    });
                }
            });
        });

        // Listen for round end
        socket.on('round_end', (leaderboard) => {
            if (this.isDead) return; // If dead, GameOverScene is handling it
            this.isDead = true; // Prevent further movement
            this.physics.pause();
            
            socket.off('game_state');
            socket.off('player_died');
            socket.off('round_end');
            
            this.scene.start('RoundEndScene', {
                leaderboard: leaderboard,
                playerName: this.playerName,
                roomId: this.roomId
            });
        });

        // Loop to emit our predicted position to the server frequently
        this.time.addEvent({
            delay: 1000 / 30, // 30 FPS network tick
            callback: () => {
                if (!this.isDead) {
                    socket.emit('player_moved', { x: this.player.x, y: this.player.y });
                }
            },
            loop: true
        });
    }

    update() {
        if (this.isDead) return;

        // 1. Local Player Movement (Instantly Responsive)
        let velocityX = 0;
        let velocityY = 0;

        if (this.keys.a.isDown) velocityX = -1;
        if (this.keys.d.isDown) velocityX = 1;
        if (this.keys.w.isDown) velocityY = -1;
        if (this.keys.s.isDown) velocityY = 1;

        if (velocityX !== 0 && velocityY !== 0) {
            const length = Math.sqrt(velocityX * velocityX + velocityY * velocityY);
            velocityX /= length;
            velocityY /= length;
        }

        this.player.body.setVelocity(velocityX * this.playerSpeed, velocityY * this.playerSpeed);

        // 2. Smooth Interpolation for other players
        Object.values(this.otherPlayers).forEach(p => {
            p.circle.x = Phaser.Math.Linear(p.circle.x, p.targetX, 0.3);
            p.circle.y = Phaser.Math.Linear(p.circle.y, p.targetY, 0.3);
            p.nameText.x = p.circle.x;
            p.nameText.y = p.circle.y - 25;
        });

        // 3. Smooth Interpolation for enemies
        Object.values(this.enemies).forEach(e => {
            e.circle.x = Phaser.Math.Linear(e.circle.x, e.targetX, 0.3);
            e.circle.y = Phaser.Math.Linear(e.circle.y, e.targetY, 0.3);
        });
    }

    updateStateTargets(state) {
        // --- 0. ROUND TIMER & DIFFICULTY ---
        if (state.difficulty) {
            this.difficultyText.setText(`Difficulty: ${state.difficulty}`);
            if (state.difficulty === 'EASY') this.difficultyText.setColor('#10b981');
            if (state.difficulty === 'MEDIUM') this.difficultyText.setColor('#f59e0b');
            if (state.difficulty === 'HARD') this.difficultyText.setColor('#ef4444');
        }

        if (state.roundState === 'WAITING') {
            this.roundTimerText.setText('Waiting for players...');
        } else if (state.roundState === 'IN_PROGRESS') {
            const mins = Math.floor(state.remainingTime / 60);
            const secs = state.remainingTime % 60;
            this.roundTimerText.setText(`Time Left: ${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
        } else {
            this.roundTimerText.setText('ROUND OVER');
        }

        // --- 1. PLAYERS & ROOM LEADERBOARD ---
        const activePlayerIds = new Set();
        let lbHtml = '';
        
        // Sort players by score for the leaderboard
        const sortedPlayers = [...state.players].sort((a, b) => b.score - a.score);
        sortedPlayers.forEach(p => {
            if (p.alive) {
                lbHtml += `<li><span class="lb-name">${p.name}</span> <span class="lb-score">${p.score}s</span></li>`;
            }
        });
        
        const newLbHtml = lbHtml || '<li>No players alive</li>';
        const lbList = document.getElementById('leaderboard-list');
        if (lbList && this.lastLbHtml !== newLbHtml) {
            lbList.innerHTML = newLbHtml;
            this.lastLbHtml = newLbHtml;
        }

        state.players.forEach(p => {
            if (!p.alive) return;

            // Update my own score UI if this is me
            // We DO NOT update our own position from the server, we trust local prediction!
            if (p.id === socket.id) {
                if (this.lastScore !== p.score) {
                    this.scoreText.setText(`Score: ${p.score}`);
                    this.checkAchievements(p.score);
                    this.lastScore = p.score;
                }
                return;
            }

            activePlayerIds.add(p.id);

            if (!this.otherPlayers[p.id]) {
                // Create new player graphic
                const circle = this.add.circle(p.x, p.y, 15, 0x10b981);
                const nameText = this.add.text(p.x, p.y - 25, p.name, {
                    fontFamily: 'Outfit', fontSize: '14px', color: '#ffffff'
                }).setOrigin(0.5);

                this.otherPlayers[p.id] = { circle, nameText, targetX: p.x, targetY: p.y };
            } else {
                // Update target for interpolation
                this.otherPlayers[p.id].targetX = p.x;
                this.otherPlayers[p.id].targetY = p.y;
            }
        });

        // Remove disconnected/dead players
        Object.keys(this.otherPlayers).forEach(id => {
            if (!activePlayerIds.has(id)) {
                this.otherPlayers[id].circle.destroy();
                this.otherPlayers[id].nameText.destroy();
                delete this.otherPlayers[id];
            }
        });

        // --- 2. ENEMIES ---
        const activeEnemyIds = new Set();
        
        state.enemies.forEach(e => {
            activeEnemyIds.add(e.id);

            if (!this.enemies[e.id]) {
                // Create new enemy
                const circle = this.add.circle(e.x, e.y, 12, 0xef4444);
                this.enemies[e.id] = { circle, targetX: e.x, targetY: e.y };
            } else {
                // Update target for interpolation
                this.enemies[e.id].targetX = e.x;
                this.enemies[e.id].targetY = e.y;
            }
        });

        // Remove destroyed enemies
        Object.keys(this.enemies).forEach(id => {
            if (!activeEnemyIds.has(id)) {
                this.enemies[id].circle.destroy();
                delete this.enemies[id];
            }
        });
    }

    checkAchievements(score) {
        if (!this.playerProfile) return;
        const achievements = this.playerProfile.achievements;

        const unlock = (id, icon, title, desc) => {
            achievements.push(id);
            // Show popup
            const popup = document.getElementById('achievement-popup');
            document.getElementById('achieve-icon').innerText = icon;
            document.getElementById('achieve-title').innerText = title;
            document.getElementById('achieve-desc').innerText = desc;
            
            popup.classList.add('show');
            setTimeout(() => {
                popup.classList.remove('show');
            }, 4000);

            // Save to DB
            fetch(`/api/player/${this.playerName}/achievement`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ achievementId: id })
            }).catch(console.error);
        };

        if (score >= 20 && !achievements.includes('survivor')) {
            unlock('survivor', '🥉', 'Survivor', 'Survive for 20 seconds!');
        }
        if (score >= 40 && !achievements.includes('endurance_master')) {
            unlock('endurance_master', '🥈', 'Endurance Master', 'Survive for 40 seconds!');
        }
        if (score >= 60 && !achievements.includes('iron_survivor')) {
            unlock('iron_survivor', '🥇', 'Iron Survivor', 'Survive for 1 minute!');
        }
        if (this.playerProfile.highScore > 0 && score > this.playerProfile.highScore && !achievements.includes('record_breaker')) {
            unlock('record_breaker', '👑', 'Record Breaker', 'Beat your previous personal best!');
        }
    }
}
