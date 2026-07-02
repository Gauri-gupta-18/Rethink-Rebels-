import { socket } from '../api.js';

export default class RoundEndScene extends Phaser.Scene {
    constructor() {
        super('RoundEndScene');
    }

    init(data) {
        this.leaderboard = data.leaderboard || [];
        this.playerName = data.playerName;
        this.roomId = data.roomId;
        this.countdown = 10;
    }

    create() {
        const lbContainer = document.getElementById('leaderboard-container');
        if (lbContainer) lbContainer.style.display = 'none';

        const { width, height } = this.scale;

        this.cameras.main.setBackgroundColor('#0f172a');

        // Round Over Title
        this.add.text(width / 2, 80, 'ROUND OVER!', {
            fontFamily: 'Outfit',
            fontSize: '48px',
            color: '#f59e0b',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // Subtitle
        this.add.text(width / 2, 130, 'Highest Survival Times', {
            fontFamily: 'Outfit',
            fontSize: '24px',
            color: '#94a3b8'
        }).setOrigin(0.5);

        // Leaderboard Entries
        const startY = 190;
        const rowHeight = 40;
        
        // Background for leaderboard
        const maxEntries = Math.min(this.leaderboard.length, 10);
        this.add.rectangle(width / 2, startY + (maxEntries * rowHeight) / 2 - 20, 500, Math.max(maxEntries * rowHeight, 100) + 40, 0x1e293b).setOrigin(0.5);

        if (this.leaderboard.length === 0) {
            this.add.text(width / 2, startY, 'No players survived this round.', {
                fontFamily: 'Outfit', fontSize: '20px', color: '#64748b'
            }).setOrigin(0.5);
        } else {
            for (let i = 0; i < maxEntries; i++) {
                const entry = this.leaderboard[i];
                const y = startY + (i * rowHeight);
                const isMe = entry.name === this.playerName;
                const color = isMe ? '#3b82f6' : '#ffffff';
                const fontStyle = isMe ? 'bold' : 'normal';

                this.add.text(width / 2 - 200, y, `${i + 1}. ${entry.name}`, {
                    fontFamily: 'Outfit', fontSize: '22px', color: color, fontStyle: fontStyle
                }).setOrigin(0, 0.5);

                this.add.text(width / 2 + 200, y, `${entry.score}s`, {
                    fontFamily: 'Outfit', fontSize: '22px', color: color, fontStyle: fontStyle
                }).setOrigin(1, 0.5);
            }
        }

        // Countdown Timer Text
        this.countdownText = this.add.text(width / 2, height - 100, `Next round starts in ${this.countdown}...`, {
            fontFamily: 'Outfit',
            fontSize: '24px',
            color: '#64748b'
        }).setOrigin(0.5);

        // 1-second timer event
        this.time.addEvent({
            delay: 1000,
            callback: () => {
                this.countdown--;
                if (this.countdown > 0) {
                    this.countdownText.setText(`Next round starts in ${this.countdown}...`);
                } else {
                    socket.emit('join_room', this.roomId, this.playerName);
                }
            },
            repeat: 10
        });
        
        socket.on('room_joined', (roomId, spawnX, spawnY) => {
            socket.off('room_joined');
            socket.off('room_error');
            this.scene.start('GameScene', { playerName: this.playerName, roomId: this.roomId, spawnX: spawnX, spawnY: spawnY });
        });
        
        socket.on('room_error', (msg) => {
            socket.off('room_joined');
            socket.off('room_error');
            this.scene.start('TitleScene');
        });
    }
}
