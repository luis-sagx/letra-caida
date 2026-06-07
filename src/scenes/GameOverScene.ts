import Phaser from 'phaser';

const mono = { fontFamily: '"Courier New", monospace' };
const bold = { ...mono, fontStyle: 'bold' as const };

export class GameOverScene extends Phaser.Scene {
  constructor() { super({ key: 'GameOverScene' }); }

  create(data: { score: number; round: number; won: boolean }): void {
    const { width: w, height: h } = this.cameras.main;

    const title = data.won ? 'VICTORIA' : 'GAME OVER';
    const tc = data.won ? '#10b981' : '#ef4444';

    // Title
    this.add.text(w / 2, 70, title, { ...bold, fontSize: '32px', color: tc }).setOrigin(0.5);

    // Stats card
    const cy = 160;
    this.add.graphics()
      .fillStyle(0xffffff, 1)
      .fillRect(w / 2 - 140, cy - 40, 280, 130)
      .lineStyle(2, 0xe5e7eb)
      .strokeRect(w / 2 - 140, cy - 40, 280, 130);

    this.add.text(w / 2, cy - 20, `RONDA ${data.round} / 8`, { ...bold, fontSize: '16px', color: '#374151' }).setOrigin(0.5);
    this.add.text(w / 2, cy + 10, `${data.score}`, { ...bold, fontSize: '40px', color: '#6366f1' }).setOrigin(0.5);
    this.add.text(w / 2, cy + 40, 'puntos', { ...mono, fontSize: '10px', color: '#9ca3af' }).setOrigin(0.5);

    // Share
    const sBy = 340;
    const sB = this.add.rectangle(w / 2, sBy, 220, 48, 0xf3f4f6).setStrokeStyle(2, 0xd1d5db).setInteractive({ useHandCursor: true });
    this.add.text(w / 2, sBy, '[ COMPARTIR ]', { ...bold, fontSize: '13px', color: '#374151' }).setOrigin(0.5);
    sB.on('pointerover', () => sB.setFillStyle(0xe5e7eb));
    sB.on('pointerout', () => sB.setFillStyle(0xf3f4f6));
    sB.on('pointerdown', () => this.shareResult(data));

    // Play again
    const pBy = 420;
    const pB = this.add.rectangle(w / 2, pBy, 220, 56, 0x6366f1).setInteractive({ useHandCursor: true });
    this.add.text(w / 2, pBy, 'JUGAR DE NUEVO', { ...bold, fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
    pB.on('pointerover', () => pB.setFillStyle(0x818cf8));
    pB.on('pointerout', () => pB.setFillStyle(0x6366f1));
    pB.on('pointerdown', () => this.scene.start('MenuScene'));

    // Save stats
    const saved = localStorage.getItem('letra-caida-stats');
    const stats = saved ? JSON.parse(saved) : { runs: 0, bestScore: 0, wordsDiscovered: 0 };
    stats.runs++;
    stats.bestScore = Math.max(stats.bestScore, data.score);
    localStorage.setItem('letra-caida-stats', JSON.stringify(stats));
  }

  private shareResult(data: { score: number; round: number; won: boolean }): void {
    const tag = data.won ? 'VICTORIA' : 'GAME OVER';
    const text = `[${tag}] LetraCaida — R ${data.round}/8 · ${data.score} pts`;

    if (navigator.share) {
      navigator.share({ title: 'LetraCaida', text });
    } else {
      navigator.clipboard.writeText(text).then(() => {
        const t = this.add.text(this.cameras.main.width / 2, 500, 'Copiado!', {
          ...mono, fontSize: '11px', color: '#10b981',
        }).setOrigin(0.5).setDepth(5);
        this.time.delayedCall(2000, () => t.destroy());
      });
    }
  }
}
