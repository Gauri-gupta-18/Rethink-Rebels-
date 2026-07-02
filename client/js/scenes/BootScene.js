export default class BootScene extends Phaser.Scene {
    constructor() {
        super('BootScene');
    }

    preload() {
        // We will draw everything using Phaser Graphics, so no heavy assets to load.
        // If we had images/audio, we'd load them here.
    }

    create() {
        // Move to Title scene
        this.scene.start('TitleScene');
    }
}
