export default class AchievementsScene extends Phaser.Scene {
    constructor() {
        super('AchievementsScene');
    }

    init(data) {
        this.playerName = data.playerName;
        this.achievements = [];
    }

    create() {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor('#0f172a');

        // Title
        this.add.text(width / 2, 80, 'ACHIEVEMENTS', {
            fontFamily: 'Outfit',
            fontSize: '48px',
            color: '#f59e0b',
            fontStyle: 'bold'
        }).setOrigin(0.5);

        this.statusText = this.add.text(width / 2, 130, 'Loading...', {
            fontFamily: 'Outfit',
            fontSize: '20px',
            color: '#94a3b8'
        }).setOrigin(0.5);

        // Back Button
        const backBtn = this.add.text(40, 40, '← BACK', {
            fontFamily: 'Outfit',
            fontSize: '20px',
            color: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            padding: { x: 15, y: 8 }
        }).setInteractive();

        backBtn.on('pointerdown', () => {
            this.scene.start('TitleScene');
        });

        // Fetch Achievements
        if (this.playerName) {
            fetch(`/api/player/${this.playerName}`)
                .then(res => res.json())
                .then(data => {
                    this.achievements = data.achievements || [];
                    this.statusText.setText(`Player: ${this.playerName}`);
                    this.drawBadges();
                })
                .catch(err => {
                    this.statusText.setText('Failed to load achievements.');
                });
        } else {
            this.statusText.setText('Please enter a name on the Title screen first.');
        }
    }

    drawBadges() {
        const { width, height } = this.scale;
        const startY = 250;
        
        const badgeDefinitions = [
            { id: 'survivor', icon: '🥉', title: 'Survivor', desc: 'Survive for 20 seconds' },
            { id: 'endurance_master', icon: '🥈', title: 'Endurance Master', desc: 'Survive for 40 seconds' },
            { id: 'iron_survivor', icon: '🥇', title: 'Iron Survivor', desc: 'Survive for 1 minute' },
            { id: 'record_breaker', icon: '👑', title: 'Record Breaker', desc: 'Beat your previous best' }
        ];

        let index = 0;
        badgeDefinitions.forEach(badge => {
            const x = (width / 2) + (index % 2 === 0 ? -180 : 180);
            const y = startY + Math.floor(index / 2) * 150;
            
            const isUnlocked = this.achievements.includes(badge.id);
            const color = isUnlocked ? '#ffffff' : '#475569';
            const iconAlpha = isUnlocked ? 1 : 0.2;
            
            // Background box
            this.add.rectangle(x, y, 320, 120, 0x1e293b).setOrigin(0.5);

            // Icon
            this.add.text(x - 110, y, badge.icon, {
                fontSize: '48px'
            }).setOrigin(0.5).setAlpha(iconAlpha);

            // Title
            this.add.text(x - 60, y - 20, badge.title, {
                fontFamily: 'Outfit', fontSize: '22px', color: isUnlocked ? '#f59e0b' : '#64748b', fontStyle: 'bold'
            }).setOrigin(0, 0.5);

            // Desc
            this.add.text(x - 60, y + 10, badge.desc, {
                fontFamily: 'Outfit', fontSize: '16px', color: color
            }).setOrigin(0, 0.5);

            // Status
            this.add.text(x - 60, y + 35, isUnlocked ? 'UNLOCKED' : 'LOCKED', {
                fontFamily: 'Outfit', fontSize: '12px', color: isUnlocked ? '#10b981' : '#ef4444', fontStyle: 'bold'
            }).setOrigin(0, 0.5);

            index++;
        });
    }
}
