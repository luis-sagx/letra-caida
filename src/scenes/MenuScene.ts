import Phaser from 'phaser';

const mono = { fontFamily: '"Courier New", monospace' };

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    const { width: w, height: h } = this.cameras.main;

    // Decorative circles
    const c = this.add.graphics();
    c.fillStyle(0x6366f1, 0.06);
    c.fillCircle(w / 2, h * 0.22, 70);
    c.fillStyle(0xf59e0b, 0.05);
    c.fillCircle(w / 2 + 50, h * 0.18, 40);

    this.add.text(w / 2, h * 0.10, 'LetraCaida', {
      ...mono, fontSize: '40px', color: '#6366f1', fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(w / 2, h * 0.18, 'Forma palabras  Sobrevivi', {
      fontSize: '13px', color: '#64748b', fontFamily: 'Arial',
    }).setOrigin(0.5);

    // Play button
    const btn = this.add.rectangle(w / 2, h * 0.40, 180, 58, 0x6366f1)
      .setInteractive({ useHandCursor: true });
    this.add.text(w / 2, h * 0.40, 'JUGAR', {
      ...mono, fontSize: '22px', color: '#ffffff', fontStyle: 'bold',
    }).setOrigin(0.5);

    btn.on('pointerover', () => btn.setFillStyle(0x818cf8));
    btn.on('pointerout', () => btn.setFillStyle(0x6366f1));
    btn.on('pointerdown', () => this.scene.start('GameScene', { round: 1, score: 0 }));

    // Rules
    const rules = this.add.text(w / 2, h * 0.54, 'COMO JUGAR', {
      ...mono, fontSize: '16px', color: '#64748b', fontStyle: 'bold',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    rules.on('pointerover', () => rules.setColor('#6366f1'));
    rules.on('pointerout', () => rules.setColor('#64748b'));
    rules.on('pointerdown', () => this.showRules());
  }

  private showRules(): void {
    const { width: w, height: h } = this.cameras.main;
    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x1e293b, 0.88).setInteractive();

    const text = this.add.text(w / 2, h / 2,
      '=== COMO JUGAR ===\n\n' +
      '> Una letra cae lentamente.\n' +
      '  Movela con < > antes que\n' +
      '  aterrice.\n' +
      '  ENTER = caida instantanea.\n\n' +
      '> Modo AUTO (verde):\n' +
      '  Las palabras se detectan solas.\n\n' +
      '> Modo MANUAL (ambar):\n' +
      '  Arrastra sobre letras para\n' +
      '  formar palabras (min. 3).\n\n' +
      '> TAB = cambiar modo.\n' +
      '> Cada 3 palabras: power-up.\n' +
      '> 8 rondas para ganar.\n\n' +
      '> Si el tablero se llena:\n' +
      '  GAME OVER.',
      {
        ...mono, fontSize: '13px', color: '#f1f5f9',
        lineSpacing: 3, wordWrap: { width: w - 60 }, align: 'left',
      }
    ).setOrigin(0.5).setDepth(1);

    bg.on('pointerdown', () => { bg.destroy(); text.destroy(); });
  }
}
