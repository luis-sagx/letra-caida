import Phaser from 'phaser';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    const { width: w, height: h } = this.cameras.main;

    // Decorative circle
    const circle = this.add.graphics();
    circle.fillStyle(0x6366f1, 0.08);
    circle.fillCircle(w / 2, h * 0.22, 80);
    circle.fillStyle(0xf59e0b, 0.06);
    circle.fillCircle(w / 2 + 60, h * 0.18, 50);

    this.add.text(w / 2, h * 0.12, 'LetraCaída', {
      fontSize: '44px', color: '#6366f1', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(w / 2, h * 0.20, 'Formá palabras · Sobreviví', {
      fontSize: '14px', color: '#64748b', fontFamily: 'Arial',
    }).setOrigin(0.5);

    // Play button
    const btn = this.add.rectangle(w / 2, h * 0.42, 180, 60, 0x6366f1)
      .setInteractive({ useHandCursor: true });
    this.add.text(w / 2, h * 0.42, 'JUGAR', {
      fontSize: '24px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    btn.on('pointerover', () => btn.setFillStyle(0x818cf8));
    btn.on('pointerout', () => btn.setFillStyle(0x6366f1));
    btn.on('pointerdown', () => this.scene.start('GameScene', { round: 1, score: 0 }));

    // Rules
    const rules = this.add.text(w / 2, h * 0.55, 'CÓMO JUGAR', {
      fontSize: '16px', color: '#64748b', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    rules.on('pointerover', () => rules.setColor('#6366f1'));
    rules.on('pointerout', () => rules.setColor('#64748b'));
    rules.on('pointerdown', () => this.showRules());
  }

  private showRules(): void {
    const { width: w, height: h } = this.cameras.main;
    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x1e293b, 0.85).setInteractive();

    const text = this.add.text(w / 2, h / 2,
      '📖 CÓMO JUGAR\n\n' +
      '⬇️ Una letra cae lentamente.\n' +
      '   Movela con ← → antes que aterrice.\n' +
      '   ENTER = caída instantánea.\n\n' +
      '✏️ Arrastrá sobre letras para\n' +
      '   formar palabras (mín. 3 letras).\n\n' +
      '⭐ Cada 3 palabras → power-up.\n\n' +
      '🏆 Completá 8 rondas para ganar.\n\n' +
      '⚠️ Si el tablero se llena, perdés.',
      {
        fontSize: '14px', color: '#f1f5f9', fontFamily: 'Arial',
        lineSpacing: 4, wordWrap: { width: w - 60 }, align: 'left',
      }
    ).setOrigin(0.5).setDepth(1);

    bg.on('pointerdown', () => { bg.destroy(); text.destroy(); });
  }
}
