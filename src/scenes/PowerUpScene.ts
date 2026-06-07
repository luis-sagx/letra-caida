import Phaser from 'phaser';
import type { PowerUp } from '../types/game';

const TIMER_SECONDS = 6;
const mono = { fontFamily: '"Courier New", monospace' };

export class PowerUpScene extends Phaser.Scene {
  private choices: PowerUp[] = [];
  private timerText!: Phaser.GameObjects.Text;
  private timerBar!: Phaser.GameObjects.Graphics;
  private remaining = TIMER_SECONDS;
  private timerEvent!: Phaser.Time.TimerEvent;

  constructor() {
    super({ key: 'PowerUpScene' });
  }

  create(data: { choices: PowerUp[] }): void {
    this.choices = data.choices;
    this.remaining = TIMER_SECONDS;
    const { width: w, height: h } = this.cameras.main;

    // Backdrop
    this.add.rectangle(w / 2, h / 2, w, h, 0x1e293b, 0.82);

    // Title
    this.add.text(w / 2, 30, 'ELEGI UN POWER-UP', {
      ...mono, fontSize: '18px', color: '#f59e0b', fontStyle: 'bold',
    }).setOrigin(0.5);

    // Timer bar background
    const barW = 280, barH = 8, barX = w / 2 - barW / 2, barY = 58;
    this.add.graphics().fillStyle(0x374151, 1).fillRect(barX, barY, barW, barH);

    // Timer bar (filled)
    this.timerBar = this.add.graphics();

    // Timer text
    this.timerText = this.add.text(w / 2, barY + barH + 10, `${this.remaining}s`, {
      ...mono, fontSize: '13px', color: '#f59e0b', fontStyle: 'bold',
    }).setOrigin(0.5);

    // Timer event
    this.timerEvent = this.time.addEvent({
      delay: 1000,
      callback: this.tick,
      callbackScope: this,
      repeat: TIMER_SECONDS - 1,
    });

    // Cards - only 3 fit nicely
    const cardW = 330, cardH = 110;
    const startY = 110, gap = 140;

    this.choices.slice(0, 3).forEach((pu, i) => {
      const y = startY + i * gap;

      // Card shadow
      this.add.rectangle(w / 2 + 1, y + 1, cardW, cardH, 0x000000, 0.06);

      // Card
      const card = this.add.rectangle(w / 2, y, cardW, cardH, 0xffffff)
        .setStrokeStyle(2, 0xe5e7eb)
        .setInteractive({ useHandCursor: true });

      // Icon circle
      const iconBg = pu.permanent ? 0x10b981 : 0xef4444;
      this.add.circle(w / 2 - 130, y, 18, iconBg, 0.15);
      this.add.circle(w / 2 - 130, y, 18).setStrokeStyle(2, iconBg);
      this.add.text(w / 2 - 130, y, pu.permanent ? 'P' : 'T', {
        ...mono, fontSize: '13px', color: '#' + iconBg.toString(16).padStart(6, '0'), fontStyle: 'bold',
      }).setOrigin(0.5);

      // Name
      this.add.text(w / 2 - 100, y - 20, pu.name, {
        ...mono, fontSize: '16px', color: '#111827', fontStyle: 'bold',
      }).setOrigin(0, 0.5);

      // Description
      this.add.text(w / 2 - 100, y + 4, pu.description, {
        fontFamily: 'Arial', fontSize: '12px', color: '#6b7280',
      }).setOrigin(0, 0.5);

      // Duration/uses info
      let extra = '';
      if (pu.duration) extra = `${pu.duration}s`;
      else if (pu.uses) extra = `${pu.uses} usos`;
      else if (pu.permanent) extra = 'toda la run';
      this.add.text(w / 2 + 120, y + 20, extra, {
        ...mono, fontSize: '9px', color: '#9ca3af',
      }).setOrigin(0.5);

      // Hover
      card.on('pointerover', () => card.setFillStyle(0xf9fafb));
      card.on('pointerout', () => card.setFillStyle(0xffffff));
      card.on('pointerdown', () => this.choose(pu));
    });

    // Keyboard shortcuts
    this.input.keyboard?.on('keydown-ONE', () => this.choose(this.choices[0]));
    this.input.keyboard?.on('keydown-TWO', () => this.choose(this.choices[1]));
    this.input.keyboard?.on('keydown-THREE', () => this.choose(this.choices[2]));

    // Draw initial timer bar
    this.drawTimerBar();
  }

  private tick(): void {
    this.remaining--;
    this.timerText.setText(`${this.remaining}s`);

    if (this.remaining <= 2) {
      this.timerText.setColor('#ef4444');
    }

    this.drawTimerBar();

    if (this.remaining <= 0) {
      // Auto-pick random
      const pick = Phaser.Math.RND.pick(this.choices);
      this.choose(pick);
    }
  }

  private drawTimerBar(): void {
    const w = 280, h = 8, x = 60, y = 58;
    const pct = this.remaining / TIMER_SECONDS;
    this.timerBar.clear();

    const color = this.remaining > 2 ? 0x10b981 : 0xef4444;
    this.timerBar.fillStyle(color, 1);
    this.timerBar.fillRect(x, y, w * pct, h);
  }

  private choose(powerUp: PowerUp): void {
    if (!this.scene.isActive()) return;
    this.timerEvent.destroy();
    this.scene.stop('PowerUpScene');
    this.scene.get('GameScene').events.emit('powerup-chosen', powerUp);
  }
}
