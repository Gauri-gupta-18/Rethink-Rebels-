import { socket } from '../api.js';

export default class TitleScene extends Phaser.Scene {
    constructor() {
        super('TitleScene');
    }

    create() {
        const lbContainer = document.getElementById('leaderboard-container');
        if (lbContainer) lbContainer.style.display = 'none';

        const { width, height } = this.scale;
        
        this.selectedDifficulty = 'MEDIUM';

        // Premium Background Gradient
        const gradient = this.add.graphics();
        gradient.fillGradientStyle(0x0f172a, 0x0f172a, 0x1e1b4b, 0x1e1b4b, 1);
        gradient.fillRect(0, 0, width, height);

        // Title with glow
        const titleText = this.add.text(width / 2, height / 2 - 220, 'DODGE & SURVIVE', {
            fontFamily: 'Outfit',
            fontSize: '56px',
            color: '#ffffff',
            fontStyle: 'bold'
        }).setOrigin(0.5);
        titleText.setShadow(0, 0, 'rgba(59, 130, 246, 0.8)', 20);

        // Instructions
        this.add.text(width / 2, height / 2 - 150, 'Use W, A, S, D to move.\nAvoid the red circles.', {
            fontFamily: 'Outfit',
            fontSize: '18px',
            color: '#94a3b8',
            align: 'center'
        }).setOrigin(0.5);

        // HTML Input for Player Name
        this.nameInput = this.add.dom(width / 2, height / 2 - 80, 'input');
        this.nameInput.node.type = 'text';
        this.nameInput.node.name = 'playerName';
        this.nameInput.node.placeholder = 'Enter your name';
        this.nameInput.node.className = 'phaser-input';

        // Set previous name if exists
        const savedName = localStorage.getItem('playerName');
        if (savedName) {
            this.nameInput.node.value = savedName;
        }

        // Difficulty Selection
        this.add.text(width / 2, height / 2 - 20, 'Select Difficulty:', {
            fontFamily: 'Outfit', fontSize: '16px', color: '#94a3b8'
        }).setOrigin(0.5);

        const diffOptions = [
            { id: 'EASY', text: '🟢 Easy', xOffset: -100 },
            { id: 'MEDIUM', text: '🟡 Medium', xOffset: 0 },
            { id: 'HARD', text: '🔴 Hard', xOffset: 100 }
        ];

        const diffBtns = {};

        diffOptions.forEach(opt => {
            const btn = this.add.text(width / 2 + opt.xOffset, height / 2 + 20, opt.text, {
                fontFamily: 'Outfit',
                fontSize: '16px',
                color: this.selectedDifficulty === opt.id ? '#ffffff' : '#64748b',
                backgroundColor: this.selectedDifficulty === opt.id ? 'rgba(59, 130, 246, 0.4)' : 'rgba(30, 41, 59, 0.6)',
                padding: { x: 15, y: 8 }
            }).setOrigin(0.5).setInteractive();
            btn.setStroke(this.selectedDifficulty === opt.id ? '#3b82f6' : '#1e293b', 2);

            diffBtns[opt.id] = btn;

            btn.on('pointerdown', () => {
                this.selectedDifficulty = opt.id;
                // Update styles
                Object.values(diffBtns).forEach(b => {
                    b.setStyle({ color: '#64748b', backgroundColor: 'rgba(30, 41, 59, 0.6)' });
                    b.setStroke('#1e293b', 2);
                });
                btn.setStyle({ color: '#ffffff', backgroundColor: 'rgba(59, 130, 246, 0.4)' });
                btn.setStroke('#3b82f6', 2);
            });
        });

        // CREATE PRIVATE ROOM Button
        const createBtn = this.add.text(width / 2, height / 2 + 70, 'CREATE PRIVATE ROOM', {
            fontFamily: 'Outfit',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#10b981',
            padding: { x: 25, y: 12 }
        }).setOrigin(0.5).setInteractive();
        createBtn.setShadow(0, 4, 'rgba(16, 185, 129, 0.4)', 10);

        createBtn.on('pointerover', () => createBtn.setStyle({ backgroundColor: '#059669' }));
        createBtn.on('pointerout', () => createBtn.setStyle({ backgroundColor: '#10b981' }));

        createBtn.on('pointerdown', () => {
            const name = this.nameInput.node.value.trim();
            if (name) {
                localStorage.setItem('playerName', name);
                socket.emit('create_room', name, this.selectedDifficulty);
            } else {
                this.shakeElement(this.nameInput);
            }
        });
        
        socket.on('room_created', (roomId, spawnX, spawnY) => {
            socket.off('room_created');
            socket.off('room_joined');
            socket.off('room_error');
            this.scene.start('GameScene', { playerName: this.nameInput.node.value.trim(), roomId: roomId, spawnX: spawnX, spawnY: spawnY });
        });

        // OR Text
        this.add.text(width / 2, height / 2 + 115, '- OR -', {
            fontFamily: 'Outfit', fontSize: '14px', color: '#475569'
        }).setOrigin(0.5);

        // HTML Input for Room Code
        this.roomInput = this.add.dom(width / 2, height / 2 + 150, 'input');
        this.roomInput.node.type = 'text';
        this.roomInput.node.name = 'roomCode';
        this.roomInput.node.placeholder = 'ROOM CODE';
        this.roomInput.node.className = 'phaser-input';
        this.roomInput.node.style.width = '200px';
        this.roomInput.node.style.textTransform = 'uppercase';

        // JOIN ROOM Button
        const joinBtn = this.add.text(width / 2, height / 2 + 210, 'JOIN ROOM', {
            fontFamily: 'Outfit',
            fontSize: '18px',
            color: '#ffffff',
            backgroundColor: '#3b82f6',
            padding: { x: 25, y: 11 }
        }).setOrigin(0.5).setInteractive();
        joinBtn.setShadow(0, 4, 'rgba(59, 130, 246, 0.4)', 10);

        joinBtn.on('pointerover', () => joinBtn.setStyle({ backgroundColor: '#2563eb' }));
        joinBtn.on('pointerout', () => joinBtn.setStyle({ backgroundColor: '#3b82f6' }));

        joinBtn.on('pointerdown', () => {
            const name = this.nameInput.node.value.trim();
            const roomId = this.roomInput.node.value.trim().toUpperCase();
            
            if (!name) {
                this.shakeElement(this.nameInput);
                return;
            }
            if (!roomId) {
                this.shakeElement(this.roomInput);
                return;
            }
            
            localStorage.setItem('playerName', name);
            socket.emit('join_room', roomId, name);
        });

        socket.on('room_joined', (roomId, spawnX, spawnY) => {
            socket.off('room_created');
            socket.off('room_joined');
            socket.off('room_error');
            this.scene.start('GameScene', { playerName: this.nameInput.node.value.trim(), roomId: roomId, spawnX: spawnX, spawnY: spawnY });
        });
        
        socket.on('room_error', (msg) => {
            // Flash red on room input
            this.roomInput.node.style.backgroundColor = '#fecaca';
            setTimeout(() => {
                this.roomInput.node.style.backgroundColor = '#0f172a';
            }, 500);
            this.shakeElement(this.roomInput);
        });

        // ACHIEVEMENTS Button
        const achieveBtn = this.add.text(width / 2, height / 2 + 275, '🏆 ACHIEVEMENTS', {
            fontFamily: 'Outfit',
            fontSize: '16px',
            color: '#f59e0b',
            backgroundColor: 'rgba(245, 158, 11, 0.15)',
            padding: { x: 20, y: 10 }
        }).setOrigin(0.5).setInteractive();
        
        achieveBtn.on('pointerover', () => achieveBtn.setStyle({ backgroundColor: 'rgba(245, 158, 11, 0.25)' }));
        achieveBtn.on('pointerout', () => achieveBtn.setStyle({ backgroundColor: 'rgba(245, 158, 11, 0.15)' }));

        achieveBtn.on('pointerdown', () => {
            const name = this.nameInput.node.value.trim();
            if (name) {
                localStorage.setItem('playerName', name);
                this.scene.start('AchievementsScene', { playerName: name });
            } else {
                this.shakeElement(this.nameInput);
            }
        });
    }
    
    shakeElement(element) {
        this.tweens.add({
            targets: element,
            x: element.x + 10,
            yoyo: true,
            repeat: 3,
            duration: 50
        });
    }
}
