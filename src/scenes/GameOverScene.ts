import Phaser from 'phaser';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  create(data: { score: number; round: number; won: boolean }): void {
    const { width, height } = this.cameras.main;

    const title = data.won ? '🎉 ¡GANASTE!' : '💀 Game Over';
    const titleColor = data.won ? '#4e9f3d' : '#e94560';

    this.add.text(width / 2, height * 0.12, title, {
      fontSize: '36px', color: titleColor, fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    const statsY = height * 0.28;
    this.add.text(width / 2, statsY, `Ronda alcanzada: ${data.round}/8`, {
      fontSize: '18px', color: '#ffffff', fontFamily: 'Arial',
    }).setOrigin(0.5);

    this.add.text(width / 2, statsY + 35, `Puntaje final: ${data.score}`, {
      fontSize: '18px', color: '#e94560', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    const shareBtn = this.add.rectangle(width / 2, height * 0.55, 220, 50, 0x16213e)
      .setStrokeStyle(2, 0x0f3460)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2, height * 0.55, '📋 COMPARTIR', {
      fontSize: '18px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    shareBtn.on('pointerover', () => shareBtn.setFillStyle(0x1a1a4e));
    shareBtn.on('pointerout', () => shareBtn.setFillStyle(0x16213e));
    shareBtn.on('pointerdown', () => this.shareResult(data));

    const playBtn = this.add.rectangle(width / 2, height * 0.68, 220, 56, 0xe94560)
      .setInteractive({ useHandCursor: true });
    this.add.text(width / 2, height * 0.68, 'OTRA RUN', {
      fontSize: '22px', color: '#ffffff', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    playBtn.on('pointerover', () => playBtn.setFillStyle(0xff6b81));
    playBtn.on('pointerout', () => playBtn.setFillStyle(0xe94560));
    playBtn.on('pointerdown', () => {
      this.scene.start('GameScene', { round: 1, score: 0 });
    });

    const menuBtn = this.add.text(width / 2, height * 0.80, '← Menú', {
      fontSize: '16px', color: '#a0a0b0', fontFamily: 'Arial',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    menuBtn.on('pointerover', () => menuBtn.setColor('#ffffff'));
    menuBtn.on('pointerout', () => menuBtn.setColor('#a0a0b0'));
    menuBtn.on('pointerdown', () => {
      this.scene.start('MenuScene');
    });

    // Save stats
    const saved = localStorage.getItem('letra-caida-stats');
    const stats = saved ? JSON.parse(saved) : { runs: 0, bestScore: 0, wordsDiscovered: 0 };
    stats.runs++;
    stats.bestScore = Math.max(stats.bestScore, data.score);
    localStorage.setItem('letra-caida-stats', JSON.stringify(stats));
  }

  private shareResult(data: { score: number; round: number; won: boolean }): void {
    const emoji = data.won ? '🎉' : '💀';
    const text = `${emoji} LetraCaída\nRonda ${data.round}/8 · ${data.score} pts\n¿Podés superarme?`;

    if (navigator.share) {
      navigator.share({ title: 'LetraCaída', text });
    } else {
      navigator.clipboard.writeText(text).then(() => {
        const { width, height } = this.cameras.main;
        const toast = this.add.text(width / 2, height * 0.90, '¡Resultado copiado!', {
          fontSize: '14px', color: '#4e9f3d', fontFamily: 'Arial',
        }).setOrigin(0.5).setDepth(5);
        this.time.delayedCall(2000, () => toast.destroy());
      });
    }
  }
}
