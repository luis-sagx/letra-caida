import Phaser from 'phaser';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  create(data: { score: number; round: number; won: boolean }): void {
    const { width: w, height: h } = this.cameras.main;

    const title = data.won ? '🎉 ¡GANASTE!' : 'Fin de la partida';
    const titleColor = data.won ? '#10b981' : '#ef4444';

    this.add.text(w / 2, h * 0.10, title, {
      fontSize: '32px', color: titleColor, fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    // Stats card
    const card = this.add.graphics();
    card.fillStyle(0xffffff, 1);
    card.fillRoundedRect(w / 2 - 140, h * 0.18, 280, 130, 12);
    card.lineStyle(2, 0xe2e8f0);
    card.strokeRoundedRect(w / 2 - 140, h * 0.18, 280, 130, 12);

    this.add.text(w / 2, h * 0.24, `Ronda ${data.round}/8`, {
      fontSize: '22px', color: '#1e293b', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    this.add.text(w / 2, h * 0.32, `${data.score} puntos`, {
      fontSize: '28px', color: '#6366f1', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    // Share
    const shareBtn = this.add.rectangle(w / 2, h * 0.52, 200, 50, 0xf1f5f9)
      .setStrokeStyle(2, 0xcbd5e1)
      .setInteractive({ useHandCursor: true });
    this.add.text(w / 2, h * 0.52, '📋 COMPARTIR', {
      fontSize: '16px', color: '#1e293b', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);
    shareBtn.on('pointerover', () => shareBtn.setFillStyle(0xe2e8f0));
    shareBtn.on('pointerout', () => shareBtn.setFillStyle(0xf1f5f9));
    shareBtn.on('pointerdown', () => this.shareResult(data));

    // Play again
    const playBtn = this.add.rectangle(w / 2, h * 0.65, 200, 56, 0x6366f1)
      .setInteractive({ useHandCursor: true });
    this.add.text(w / 2, h * 0.65, 'OTRA RUN', {
      fontSize: '22px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);
    playBtn.on('pointerover', () => playBtn.setFillStyle(0x818cf8));
    playBtn.on('pointerout', () => playBtn.setFillStyle(0x6366f1));
    playBtn.on('pointerdown', () => this.scene.start('GameScene', { round: 1, score: 0 }));

    // Menu
    const menuBtn = this.add.text(w / 2, h * 0.78, '← Menú', {
      fontSize: '15px', color: '#64748b', fontFamily: 'Arial',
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
    const emoji = data.won ? '🎉' : '💀';
    const text = `${emoji} LetraCaída — Ronda ${data.round}/8 · ${data.score} pts\n¿Podés superarme?`;

    if (navigator.share) {
      navigator.share({ title: 'LetraCaída', text });
    } else {
      navigator.clipboard.writeText(text).then(() => {
        const t = this.add.text(this.cameras.main.width / 2, this.cameras.main.height * 0.88, '✓ Copiado', {
          fontSize: '14px', color: '#10b981', fontFamily: 'Arial',
        }).setOrigin(0.5).setDepth(5);
        this.time.delayedCall(2000, () => t.destroy());
      });
    }
  }
}
