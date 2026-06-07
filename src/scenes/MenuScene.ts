import Phaser from 'phaser';

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    const { width, height } = this.cameras.main;

    this.add.text(width / 2, height * 0.15, 'LetraCaída', {
      fontSize: '42px', color: '#e94560', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(width / 2, height * 0.22, 'Formá palabras · Sobreviví', {
      fontSize: '14px', color: '#a0a0b0', fontFamily: 'Arial',
    }).setOrigin(0.5);

    const playBtn = this.add.rectangle(width / 2, height * 0.45, 200, 56, 0xe94560)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2, height * 0.45, 'JUGAR', {
      fontSize: '24px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    playBtn.on('pointerover', () => playBtn.setFillStyle(0xff6b81));
    playBtn.on('pointerout', () => playBtn.setFillStyle(0xe94560));
    playBtn.on('pointerdown', () => {
      this.scene.start('GameScene', { round: 1, score: 0 });
    });

    const rulesBtn = this.add.text(width / 2, height * 0.58, 'REGLAS', {
      fontSize: '18px', color: '#a0a0b0', fontFamily: 'Arial',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    rulesBtn.on('pointerover', () => rulesBtn.setColor('#ffffff'));
    rulesBtn.on('pointerout', () => rulesBtn.setColor('#a0a0b0'));
    rulesBtn.on('pointerdown', () => this.showRules());
  }

  private showRules(): void {
    const { width, height } = this.cameras.main;
    const overlay = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.8)
      .setInteractive();

    const rulesText = this.add.text(width / 2, height / 2,
      '🎯 CÓMO JUGAR\n\n' +
      '1. Letras caen desde arriba\n' +
      '2. Arrastrá para formar palabras\n' +
      '   (horizontal, vertical, diagonal)\n' +
      '3. Mínimo 3 letras por palabra\n' +
      '4. Cada 3 palabras → elegís power-up\n' +
      '5. Completá 8 rondas para ganar\n\n' +
      '¡Ojo! Si el tablero se llena, perdés.',
      {
        fontSize: '15px', color: '#ffffff', fontFamily: 'Arial',
        lineSpacing: 6, wordWrap: { width: width - 60 }, align: 'left',
      }
    ).setOrigin(0.5).setDepth(1);

    overlay.on('pointerdown', () => {
      overlay.destroy();
      rulesText.destroy();
    });
  }
}
