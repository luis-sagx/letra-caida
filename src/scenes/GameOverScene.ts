import Phaser from 'phaser';

const mono = { fontFamily: '"Courier New", monospace' };

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  create(data: { score: number; round: number; won: boolean }): void {
    const { width: w, height: h } = this.cameras.main;

    const title = data.won ? 'VICTORIA' : 'GAME OVER';
    const titleColor = data.won ? '#10b981' : '#ef4444';

    this.add.text(w / 2, h * 0.08, title, {
      ...mono, fontSize: '34px', color: titleColor, fontStyle: 'bold',
    }).setOrigin(0.5);

    // Stats card
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillRect(w / 2 - 140, h * 0.16, 280, 120);
    g.lineStyle(2, 0xe2e8f0);
    g.strokeRect(w / 2 - 140, h * 0.16, 280, 120);

    this.add.text(w / 2, h * 0.22, `Ronda ${data.round} / 8`, {
      ...mono, fontSize: '22px', color: '#1e293b', fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(w / 2, h * 0.30, `${data.score} pts`, {
      ...mono, fontSize: '28px', color: '#6366f1', fontStyle: 'bold',
    }).setOrigin(0.5);

    // Share
    const shareBtn = this.add.rectangle(w / 2, h * 0.50, 200, 48, 0xf1f5f9)
      .setStrokeStyle(2, 0xcbd5e1)
      .setInteractive({ useHandCursor: true });
    this.add.text(w / 2, h * 0.50, '[ COMPARTIR ]', {
      ...mono, fontSize: '14px', color: '#1e293b', fontStyle: 'bold',
    }).setOrigin(0.5);
    shareBtn.on('pointerover', () => shareBtn.setFillStyle(0xe2e8f0));
    shareBtn.on('pointerout', () => shareBtn.setFillStyle(0xf1f5f9));
    shareBtn.on('pointerdown', () => this.shareResult(data));

    // Play again
    const playBtn = this.add.rectangle(w / 2, h * 0.63, 200, 54, 0x6366f1)
      .setInteractive({ useHandCursor: true });
    this.add.text(w / 2, h * 0.63, 'OTRA RUN', {
      ...mono, fontSize: '20px', color: '#ffffff', fontStyle: 'bold',
    }).setOrigin(0.5);
    playBtn.on('pointerover', () => playBtn.setFillStyle(0x818cf8));
    playBtn.on('pointerout', () => playBtn.setFillStyle(0x6366f1));
    playBtn.on('pointerdown', () => this.scene.start('GameScene', { round: 1, score: 0 }));

    // Menu
    const menuBtn = this.add.text(w / 2, h * 0.76, '< Menu', {
      ...mono, fontSize: '14px', color: '#64748b',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });
    menuBtn.on('pointerover', () => menuBtn.setColor('#6366f1'));
    menuBtn.on('pointerout', () => menuBtn.setColor('#64748b'));
    menuBtn.on('pointerdown', () => this.scene.start('MenuScene'));

    // Save stats
    const saved = localStorage.getItem('letra-caida-stats');
    const stats = saved ? JSON.parse(saved) : { runs: 0, bestScore: 0, wordsDiscovered: 0 };
    stats.runs++;
    stats.bestScore = Math.max(stats.bestScore, data.score);
    localStorage.setItem('letra-caida-stats', JSON.stringify(stats));
  }

  private shareResult(data: { score: number; round: number; won: boolean }): void {
    const tag = data.won ? 'VICTORIA' : 'GAME OVER';
    const text = `[${tag}] LetraCaida — Ronda ${data.round}/8 · ${data.score} pts`;

    if (navigator.share) {
      navigator.share({ title: 'LetraCaida', text });
    } else {
      navigator.clipboard.writeText(text).then(() => {
        const t = this.add.text(this.cameras.main.width / 2,
          this.cameras.main.height * 0.88, 'Copiado al portapapeles', {
            ...mono, fontSize: '12px', color: '#10b981',
          }).setOrigin(0.5).setDepth(5);
        this.time.delayedCall(2000, () => t.destroy());
      });
    }
  }
}
