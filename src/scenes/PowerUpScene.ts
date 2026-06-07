import Phaser from 'phaser';
import type { PowerUp } from '../types/game';

export class PowerUpScene extends Phaser.Scene {
  private choices: PowerUp[] = [];

  constructor() {
    super({ key: 'PowerUpScene' });
  }

  create(data: { choices: PowerUp[] }): void {
    this.choices = data.choices;
    const { width, height } = this.cameras.main;

    this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.7);

    this.add.text(width / 2, height * 0.15, '¡Elegí un Power-Up!', {
      fontSize: '22px', color: '#e94560', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    const cardWidth = 320;
    const cardHeight = 100;
    const startY = height * 0.30;
    const gap = 120;

    this.choices.forEach((powerUp, i) => {
      const y = startY + i * gap;

      const card = this.add.rectangle(width / 2, y, cardWidth, cardHeight, 0x16213e)
        .setStrokeStyle(2, 0x0f3460)
        .setInteractive({ useHandCursor: true });

      this.add.text(width / 2, y - 20, powerUp.name, {
        fontSize: '18px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold',
      }).setOrigin(0.5);

      this.add.text(width / 2, y + 12, powerUp.description, {
        fontSize: '13px', color: '#a0a0b0', fontFamily: 'Arial',
      }).setOrigin(0.5);

      const tag = powerUp.permanent ? 'PERMANENTE' : 'TEMPORAL';
      this.add.text(width / 2 + 100, y - 35, tag, {
        fontSize: '10px', color: '#ffffff', fontFamily: 'Arial',
        backgroundColor: powerUp.permanent ? '#4e9f3d' : '#e94560',
        padding: { x: 6, y: 2 },
      }).setOrigin(0.5);

      card.on('pointerover', () => card.setFillStyle(0x1a1a4e));
      card.on('pointerout', () => card.setFillStyle(0x16213e));
      card.on('pointerdown', () => {
        this.scene.stop('PowerUpScene');
        this.scene.get('GameScene').events.emit('powerup-chosen', powerUp);
      });
    });
  }
}
