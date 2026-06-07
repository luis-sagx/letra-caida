import Phaser from 'phaser';

const m = { fontFamily: '"Courier New", monospace' };
const b = { ...m, fontStyle: 'bold' as const };

export class MenuScene extends Phaser.Scene {
  constructor() { super({ key: 'MenuScene' }); }

  create(): void {
    const { width: w, height: h } = this.cameras.main;

    // Background circles
    const c = this.add.graphics();
    c.fillStyle(0x6366f1, 0.04); c.fillCircle(w / 2, 100, 90);
    c.fillStyle(0xf59e0b, 0.03); c.fillCircle(w / 2 + 70, 80, 55);

    // Title
    this.add.text(w / 2, 72, 'LetraCaida', { ...b, fontSize: '34px', color: '#4f46e5' }).setOrigin(0.5);
    this.add.text(w / 2, 108, 'formA palabras   sobrevivI', { fontFamily: 'Arial', fontSize: '11px', color: '#9ca3af' }).setOrigin(0.5);

    // Divider
    const d = this.add.graphics(); d.lineStyle(2, 0xe5e7eb); d.moveTo(50, 140); d.lineTo(w - 50, 140); d.strokePath();

    // Auto card
    const aY = 230;
    const aC = this.add.rectangle(w / 2, aY, 300, 100, 0xffffff).setStrokeStyle(2, 0x10b981).setInteractive({ useHandCursor: true });
    this.add.text(w / 2, aY - 26, 'MODO AUTOMATICO', { ...b, fontSize: '17px', color: '#10b981' }).setOrigin(0.5);
    this.add.text(w / 2, aY, 'Las palabras se eliminan solas', { fontFamily: 'Arial', fontSize: '11px', color: '#6b7280' }).setOrigin(0.5);
    this.add.text(w / 2, aY + 18, 'Deja caer letras y forma palabras', { fontFamily: 'Arial', fontSize: '10px', color: '#9ca3af' }).setOrigin(0.5);
    aC.on('pointerover', () => aC.setFillStyle(0xecfdf5));
    aC.on('pointerout', () => aC.setFillStyle(0xffffff));
    aC.on('pointerdown', () => this.scene.start('GameScene', { round: 1, score: 0, mode: 'auto' }));

    // Manual card
    const mY = 370;
    const mC = this.add.rectangle(w / 2, mY, 300, 100, 0xffffff).setStrokeStyle(2, 0xf59e0b).setInteractive({ useHandCursor: true });
    this.add.text(w / 2, mY - 26, 'MODO MANUAL', { ...b, fontSize: '17px', color: '#f59e0b' }).setOrigin(0.5);
    this.add.text(w / 2, mY, 'Arrastra para formar palabras', { fontFamily: 'Arial', fontSize: '11px', color: '#6b7280' }).setOrigin(0.5);
    this.add.text(w / 2, mY + 18, 'Selecciona letras con el dedo', { fontFamily: 'Arial', fontSize: '10px', color: '#9ca3af' }).setOrigin(0.5);
    mC.on('pointerover', () => mC.setFillStyle(0xfffbeb));
    mC.on('pointerout', () => mC.setFillStyle(0xffffff));
    mC.on('pointerdown', () => this.scene.start('GameScene', { round: 1, score: 0, mode: 'manual' }));

    // Rules footer
    this.add.text(w / 2, 540, 'COMO JUGAR', { ...b, fontSize: '12px', color: '#9ca3af' })
      .setOrigin(0.5).setInteractive({ useHandCursor: true })
      .on('pointerover', function(this: Phaser.GameObjects.Text) { this.setColor('#6366f1'); })
      .on('pointerout', function(this: Phaser.GameObjects.Text) { this.setColor('#9ca3af'); })
      .on('pointerdown', () => this.showRules());

    // Version
    this.add.text(w / 2, 690, 'v0.1', { ...m, fontSize: '9px', color: '#d1d5db' }).setOrigin(0.5);
  }

  private showRules(): void {
    const { width: w, height: h } = this.cameras.main;
    const bg = this.add.rectangle(w / 2, h / 2, w, h, 0x111827, 0.9).setInteractive();

    const rules = [
      '=== COMO JUGAR ===', '',
      'Letras caen del cielo.',
      ' < >  o botones para mover.',
      ' ENTER  = cae instantaneo.',
      ' Flecha abajo = acelera.', '',
      'Modo AUTO:',
      '  Palabras se eliminan solas',
      '  al aparecer en linea.', '',
      'Modo MANUAL:',
      '  Arrastra sobre letras para',
      '  seleccionar la palabra.', '',
      'Cada 3 palabras = power-up.',
      '8 rondas = VICTORIA.',
      'Tablero lleno = GAME OVER.',
    ];

    this.add.text(w / 2, h / 2, rules.join('\n'), {
      ...m, fontSize: '13px', color: '#e5e7eb', lineSpacing: 2, wordWrap: { width: w - 60 }, align: 'left',
    }).setOrigin(0.5).setDepth(1);

    bg.on('pointerdown', () => { bg.destroy(); });
  }
}
