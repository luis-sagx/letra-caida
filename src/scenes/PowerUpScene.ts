import Phaser from 'phaser';
import type { PowerUp } from '../types/game';

const TIMER_SECONDS = 8;
const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
// Crank text resolution above the CSS pixel ratio: Phaser renders Text to its
// own offscreen canvas at this density before compositing, so without it
// small UI text reads visibly blurry on HiDPI screens even though the board looks fine.
const mono = { fontFamily: '"Courier New", monospace', resolution: dpr * 2 };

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
    this.add.text(w / 2, 26, 'ELEGÍ UN POWER-UP', {
      ...mono, fontSize: '17px', color: '#f59e0b', fontStyle: 'bold',
    }).setOrigin(0.5);
    this.add.text(w / 2, 44, 'tocá una carta o pulsá 1, 2 o 3', {
      fontFamily: 'Arial', fontSize: '10px', color: '#94a3b8', resolution: dpr * 2,
    }).setOrigin(0.5);

    // Timer bar background
    const barW = w - 90, barH = 8, barX = w / 2 - barW / 2, barY = 66;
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
    const cardW = w - 40, cardH = 116;
    const startY = 128, gap = 144;
    const padX = (w - cardW) / 2;

    this.choices.slice(0, 3).forEach((pu, i) => {
      const y = startY + i * gap;
      const left = padX;

      // Card shadow
      this.add.rectangle(w / 2 + 1, y + 1, cardW, cardH, 0x000000, 0.06);

      // Card
      const card = this.add.rectangle(w / 2, y, cardW, cardH, 0xffffff)
        .setStrokeStyle(2, 0xe5e7eb)
        .setInteractive({ useHandCursor: true });

      // Number badge — matches the 1/2/3 keyboard shortcut, makes the pick obvious at a glance
      const numColor = 0x6366f1;
      this.add.circle(left + 20, y - cardH / 2 + 18, 13, numColor);
      this.add.text(left + 20, y - cardH / 2 + 18, String(i + 1), {
        ...mono, fontSize: '13px', color: '#ffffff', fontStyle: 'bold',
      }).setOrigin(0.5);

      // Permanent/Temporary tag — spelled out instead of a cryptic single letter.
      // Fixed-width pill so the background can be drawn before the text without
      // measuring it first (avoids depth-ordering issues between the two).
      const tagBg = pu.permanent ? 0x10b981 : 0xef4444;
      const tagLabel = pu.permanent ? '★ PERMANENTE' : '⚡ TEMPORAL';
      const tagW = 92, tagX = left + cardW - 16 - tagW, tagY = y - cardH / 2 + 18;
      this.add.rectangle(tagX, tagY, tagW, 18, tagBg).setOrigin(0, 0.5);
      this.add.text(tagX + tagW / 2, tagY, tagLabel, {
        ...mono, fontSize: '9px', color: '#ffffff', fontStyle: 'bold',
      }).setOrigin(0.5);

      // Name
      this.add.text(left + 44, y - 6, pu.name, {
        ...mono, fontSize: '16px', color: '#111827', fontStyle: 'bold',
      }).setOrigin(0, 0.5);

      // Description
      this.add.text(left + 44, y + 18, pu.description, {
        fontFamily: 'Arial', fontSize: '12px', color: '#6b7280', resolution: dpr * 2,
      }).setOrigin(0, 0.5);

      // Duration/uses info
      let extra = '';
      if (pu.duration) extra = `dura ${pu.duration}s`;
      else if (pu.uses) extra = `${pu.uses} usos`;
      else if (pu.permanent) extra = 'toda la run';
      this.add.text(left + 44, y + 38, extra, {
        ...mono, fontSize: '10px', color: '#9ca3af',
      }).setOrigin(0, 0.5);

      // Hover
      card.on('pointerover', () => card.setFillStyle(0xf5f3ff).setStrokeStyle(2, numColor));
      card.on('pointerout', () => card.setFillStyle(0xffffff).setStrokeStyle(2, 0xe5e7eb));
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
    const cw = this.cameras.main.width;
    const w = cw - 90, h = 8, x = (cw - w) / 2, y = 66;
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
