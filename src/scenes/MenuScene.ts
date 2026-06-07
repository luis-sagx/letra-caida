import Phaser from 'phaser';

const mono = { fontFamily: '"Courier New", monospace' };
const bold = { ...mono, fontStyle: 'bold' as const };

export class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(): void {
    const { width: w, height: h } = this.cameras.main;

    // Title
    this.add.text(w / 2, 90, 'LetraCaida', {
      ...bold, fontSize: '36px', color: '#6366f1',
    }).setOrigin(0.5);

    this.add.text(w / 2, 128, 'Forma palabras  Sobrevivi', {
      fontFamily: 'Arial', fontSize: '13px', color: '#64748b',
    }).setOrigin(0.5);

    // Divider line
    const div = this.add.graphics();
    div.lineStyle(2, 0xe2e8f0);
    div.moveTo(60, 160); div.lineTo(w - 60, 160);
    div.strokePath();

    // === AUTO MODE button ===
    const autoY = 280;
    const autoCard = this.add.rectangle(w / 2, autoY, 300, 100, 0xffffff)
      .setStrokeStyle(2, 0x10b981)
      .setInteractive({ useHandCursor: true });

    this.add.text(w / 2, autoY - 24, 'MODO AUTOMATICO', {
      ...bold, fontSize: '18px', color: '#10b981',
    }).setOrigin(0.5);

    this.add.text(w / 2, autoY + 6, 'Las palabras se detectan solas', {
      fontFamily: 'Arial', fontSize: '12px', color: '#64748b',
    }).setOrigin(0.5);

    this.add.text(w / 2, autoY + 24, 'Deja que las letras caigan y forma', {
      fontFamily: 'Arial', fontSize: '11px', color: '#94a3b8',
    }).setOrigin(0.5);

    autoCard.on('pointerover', () => autoCard.setFillStyle(0xf0fdf4));
    autoCard.on('pointerout', () => autoCard.setFillStyle(0xffffff));
    autoCard.on('pointerdown', () => {
      this.scene.start('GameScene', { round: 1, score: 0, mode: 'auto' });
    });

    // === MANUAL MODE button ===
    const manualY = 420;
    const manualCard = this.add.rectangle(w / 2, manualY, 300, 100, 0xffffff)
      .setStrokeStyle(2, 0xf59e0b)
      .setInteractive({ useHandCursor: true });

    this.add.text(w / 2, manualY - 24, 'MODO MANUAL', {
      ...bold, fontSize: '18px', color: '#f59e0b',
    }).setOrigin(0.5);

    this.add.text(w / 2, manualY + 6, 'Vos arrastras para formar palabras', {
      fontFamily: 'Arial', fontSize: '12px', color: '#64748b',
    }).setOrigin(0.5);

    this.add.text(w / 2, manualY + 24, 'Selecciona las letras con el dedo', {
      fontFamily: 'Arial', fontSize: '11px', color: '#94a3b8',
    }).setOrigin(0.5);

    manualCard.on('pointerover', () => manualCard.setFillStyle(0xfffbeb));
    manualCard.on('pointerout', () => manualCard.setFillStyle(0xffffff));
    manualCard.on('pointerdown', () => {
      this.scene.start('GameScene', { round: 1, score: 0, mode: 'manual' });
    });

    // Rules
    this.add.text(w / 2, 560, 'COMO JUGAR', {
      ...bold, fontSize: '14px', color: '#64748b',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })
      .on('pointerover', function(this: Phaser.GameObjects.Text) { this.setColor('#6366f1'); })
      .on('pointerout', function(this: Phaser.GameObjects.Text) { this.setColor('#64748b'); })
      .on('pointerdown', () => this.showRules());
  }

  private showRules(): void {
    const { width: w, height: h } = this.cameras.main;
    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x1e293b, 0.88).setInteractive();

    const rules = [
      '=== COMO JUGAR ===', '',
      'Una letra cae del cielo.',
      'Movela con  < >  o botones.',
      'ENTER = cae instantaneo.',
      'Flecha abajo = cae mas rapido.', '',
      'Modo AUTO:',
      '  Se eliminan solas las',
      '  palabras que aparezcan.', '',
      'Modo MANUAL:',
      '  Arrastra el dedo sobre',
      '  letras adyacentes para',
      '  formar palabras (min. 3).', '',
      'Cada 3 palabras = power-up.',
      'Completa 8 rondas = VICTORIA.',
      'Tablero lleno = GAME OVER.',
    ];

    const text = this.add.text(w / 2, h / 2, rules.join('\n'), {
      ...mono, fontSize: '13px', color: '#e2e8f0',
      lineSpacing: 2, wordWrap: { width: w - 60 }, align: 'left',
    }).setOrigin(0.5).setDepth(1);

    bg.on('pointerdown', () => { bg.destroy(); text.destroy(); });
  }
}
