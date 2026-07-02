import { submitScore, socket } from '../api.js';
export default class GameOverScene extends Phaser.Scene {
    constructor() {
        super('GameOverScene');
    }

    init(data) {
        this.playerName = data.playerName;
        this.score = data.score;
        this.roomId = data.roomId;
    }

    create() {
        const lbContainer = document.getElementById('leaderboard-container');
        if (lbContainer) lbContainer.style.display = 'none';

        const { width, height } = this.scale;

        // Submit Score to Backend
        submitScore(this.playerName, this.score);


        // Listen for round end even while dead
        socket.on('round_end', (leaderboard) => {
            socket.off('round_end');
            this.scene.start('RoundEndScene', {
                leaderboard: leaderboard,
                playerName: this.playerName,
                roomId: this.roomId
            });
        });

        // Background overlay
        this.add.rectangle(0, 0, width, height, 0x000000, 0.8).setOrigin(0);

        // Game Over Text
        this.add.text(width / 2, height / 2 - 100, 'GAME OVER', {
            fontFamily: 'Outfit',
            fontSize: '52px',
            color: '#ef4444',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        // Score Text
        this.add.text(width / 2, height / 2 - 20, `Final Score: ${this.score}`, {
            fontFamily: 'Outfit',
            fontSize: '32px',
            color: '#ffffff'
        }).setOrigin(0.5);

        // Restart Button
        const restartBtn = this.add.text(width / 2, height / 2 + 60, 'PLAY AGAIN', {
            fontFamily: 'Outfit',
            fontSize: '24px',
            color: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            padding: { x: 20, y: 10 }
        }).setOrigin(0.5).setInteractive();

        restartBtn.on('pointerover', () => {
            restartBtn.setBackgroundColor('rgba(59, 130, 246, 0.3)');
            this.tweens.add({
                targets: restartBtn,
                scaleX: 1.1,
                scaleY: 1.1,
                duration: 200
            });
        });

        restartBtn.on('pointerout', () => {
            restartBtn.setBackgroundColor('rgba(59, 130, 246, 0.1)');
            this.tweens.add({
                targets: restartBtn,
                scaleX: 1,
                scaleY: 1,
                duration: 200
            });
        });

        restartBtn.on('pointerdown', () => {
            socket.off('round_end');
            // When play again is clicked, we need to rejoin the same room
            socket.emit('join_room', this.roomId, this.playerName);
        });

        socket.on('room_joined', (roomId, spawnX, spawnY) => {
            socket.off('room_joined');
            socket.off('room_error');
            this.scene.start('GameScene', { playerName: this.playerName, roomId: this.roomId, spawnX: spawnX, spawnY: spawnY });
        });
        
        socket.on('room_error', (msg) => {
            // If the room doesn't exist anymore for some reason, go to title
            socket.off('room_joined');
            socket.off('room_error');
            this.scene.start('TitleScene');
        });
    }
}
