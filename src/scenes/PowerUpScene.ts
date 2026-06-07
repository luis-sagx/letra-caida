import Phaser from 'phaser';
import type { PowerUp } from '../types/game';

export class PowerUpScene extends Phaser.Scene {
  private choices: PowerUp[] = [];

  constructor() {
    super({ key: 'PowerUpScene' });
  }

  create(data: { choices: PowerUp[] }): void {
    this.choices = data.choices;
    const { width: w, height: h } = this.cameras.main;

    this.add.rectangle(w / 2, h / 2, w, h, 0x1e293b, 0.75);

    this.add.text(w / 2, h * 0.12, '¡Elegí un Power-Up!', {
      fontSize: '24px', color: '#f59e0b', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    const cardW = 310;
    const cardH = 90;
    const startY = h * 0.28;
    const gap = 115;

    this.choices.forEach((powerUp, i) => {
      const y = startY + i * gap;

      const card = this.add.rectangle(w / 2, y, cardW, cardH, 0xffffff)
        .setStrokeStyle(2, 0xe2e8f0)
        .setInteractive({ useHandCursor: true });

      this.add.text(w / 2, y - 22, powerUp.name, {
        fontSize: '17px', color: '#1e293b', fontFamily: 'Arial', fontStyle: 'bold',
      }).setOrigin(0.5);

      this.add.text(w / 2, y + 10, powerUp.description, {
        fontSize: '13px', color: '#64748b', fontFamily: 'Arial',
      }).setOrigin(0.5);

      const tagBg = powerUp.permanent ? 0x10b981 : 0xef4444;
      const tag = powerUp.permanent ? 'PERMANENTE' : 'TEMPORAL';
      this.add.text(w / 2 + 100, y - 35, tag, {
        fontSize: '10px', color: '#ffffff', fontFamily: 'Arial',
        backgroundColor: '#' + tagBg.toString(16).padStart(6, '0'),
        padding: { x: 8, y: 2 },
      }).setOrigin(0.5);

      card.on('pointerover', () => card.setFillStyle(0xf1f5f9));
      card.on('pointerout', () => card.setFillStyle(0xffffff));
      card.on('pointerdown', () => {
        this.scene.stop('PowerUpScene');
        this.scene.get('GameScene').events.emit('powerup-chosen', powerUp);
      });
    });
  }
}
