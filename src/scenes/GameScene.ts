import Phaser from 'phaser';
import { Board } from '../systems/Board';
import { LetterSpawner } from '../systems/LetterSpawner';
import { WordValidator } from '../systems/WordValidator';
import { ScoringSystem } from '../systems/ScoringSystem';
import { GoalSystem } from '../systems/GoalSystem';
import { PowerUpManager } from '../systems/PowerUpManager';
import { LetterTile } from '../objects/LetterTile';
import { SelectionPath } from '../objects/SelectionPath';
import type { Goal, PowerUp } from '../types/game';

const BOARD_Y = 88;
const FALL_BASE = 1000;
const FALL_MIN = 350;

type GameMode = 'manual' | 'auto';

export class GameScene extends Phaser.Scene {
  private board!: Board;
  private spawner!: LetterSpawner;
  private validator!: WordValidator;
  private scoring!: ScoringSystem;
  private goalSystem!: GoalSystem;
  private powerUpManager!: PowerUpManager;

  private tileMap = new Map<string, LetterTile>();
  private selectionPath!: SelectionPath;
  private selectedTiles: LetterTile[] = [];
  private isDragging = false;

  private fallingTile: LetterTile | null = null;
  private fc = 3; private fr = 0;
  private fallTimer!: Phaser.Time.TimerEvent;
  private fi = FALL_BASE;
  private fiBase = FALL_BASE;
  private ghost: Phaser.GameObjects.Rectangle | null = null;
  private soft = false;
  private locked = false;

  private round = 1;
  private readonly totalRounds = 8;
  private mode: GameMode = 'auto';
  private scoreText!: Phaser.GameObjects.Text;
  private goalText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;

  private powerUpPending = false;
  private gameOver = false;
  private wordsFormed = 0;

  private leftBtn!: Phaser.GameObjects.Rectangle;
  private rightBtn!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private enterKey!: Phaser.Input.Keyboard.Key;

  constructor() { super({ key: 'GameScene' }); }

  create(data: { round: number; score: number; mode?: GameMode }): void {
    this.round = data.round || 1;
    this.mode = data.mode || 'auto';
    this.gameOver = false; this.powerUpPending = false;
    this.wordsFormed = 0; this.tileMap.clear();
    this.fallingTile = null; this.fr = 0; this.fc = 3;
    this.soft = false; this.locked = false;

    const dict: Set<string> = this.registry.get('dictionary');
    const w: Record<string, number> = { ...this.registry.get('letterWeights') };
    const gd: Goal[] = this.registry.get('goals');

    this.board = new Board(8, 10);
    this.spawner = new LetterSpawner(w);
    this.validator = new WordValidator(dict, 3);
    this.scoring = new ScoringSystem();
    this.goalSystem = new GoalSystem(gd);
    this.powerUpManager = new PowerUpManager();

    this.selectionPath = new SelectionPath(this);
    this.drawBoard();
    this.createHUD();
    this.createControls();

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    }

    this.fiBase = Math.max(FALL_BASE - (this.round - 1) * 80, FALL_MIN);
    this.fi = this.fiBase;

    this.fallTimer = this.time.addEvent({
      delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true,
    });

    this.time.addEvent({
      delay: 18000,
      callback: () => {
        this.fiBase = Math.max(this.fiBase - 80, 280);
        if (!this.soft) this.fi = this.fiBase;
        this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true });
      },
      loop: true,
    });

    this.input.on('pointerdown', this.onPD, this);
    this.input.on('pointermove', this.onPM, this);
    this.input.on('pointerup', this.onPU, this);

    this.spawnFalling();
  }

  // ─── BOARD ───────────────────────────────────────────────
  private drawBoard(): void {
    const ts = LetterTile.tileSize();
    const ox = 24, oy = BOARD_Y;
    const bw = 8 * ts, bh = 10 * ts;
    const g = this.add.graphics();

    // Shadow
    g.fillStyle(0x000000, 0.03);
    g.fillRect(ox - 3, oy - 3, bw + 6, bh + 6);
    // Board
    g.fillStyle(0xffffff, 1);
    g.fillRect(ox - 2, oy - 2, bw + 4, bh + 4);
    g.lineStyle(2, 0xd1d5db, 1);
    g.strokeRect(ox - 2, oy - 2, bw + 4, bh + 4);
    // Grid
    const gr = this.add.graphics();
    gr.lineStyle(1, 0xf3f4f6, 1);
    for (let r = 0; r <= 10; r++) { gr.moveTo(ox, oy + r * ts); gr.lineTo(ox + bw, oy + r * ts); }
    for (let c = 0; c <= 8; c++) { gr.moveTo(ox + c * ts, oy); gr.lineTo(ox + c * ts, oy + bh); }
    gr.strokePath();
  }

  // ─── HUD (full width top bar) ────────────────────────────
  private createHUD(): void {
    const m = { fontFamily: '"Courier New", monospace' };

    // Top bar background
    const bar = this.add.graphics();
    bar.fillStyle(0xffffff, 0.95);
    bar.fillRect(0, 0, 400, 86);
    bar.lineStyle(1, 0xe5e7eb);
    bar.moveTo(0, 86); bar.lineTo(400, 86);
    bar.strokePath();
    bar.setDepth(8);

    // Mode badge
    const mc = this.mode === 'auto' ? '#10b981' : '#f59e0b';
    const ml = this.mode === 'auto' ? 'AUTO' : 'MANUAL';
    this.add.text(200, 8, ml, { ...m, fontSize: '10px', color: mc, fontStyle: 'bold' })
      .setOrigin(0.5, 0).setDepth(9);

    // Score
    this.scoreText = this.add.text(12, 22, '0', {
      ...m, fontSize: '28px', color: '#6366f1', fontStyle: 'bold',
    }).setDepth(9);

    this.add.text(12, 50, 'puntos', {
      ...m, fontSize: '9px', color: '#9ca3af',
    }).setDepth(9);

    // Combo
    this.comboText = this.add.text(120, 26, '', {
      ...m, fontSize: '14px', color: '#f59e0b', fontStyle: 'bold',
    }).setDepth(9);

    // Round
    this.roundText = this.add.text(388, 22, `R ${this.round}/8`, {
      ...m, fontSize: '14px', color: '#6b7280', fontStyle: 'bold',
    }).setOrigin(1, 0).setDepth(9);

    // Goal
    this.goalText = this.add.text(200, 60, '', {
      ...m, fontSize: '10px', color: '#ef4444', fontStyle: 'bold',
    }).setOrigin(0.5, 0).setDepth(9);

    // Divider between HUD and board
    this.add.text(200, 55, '________________', {
      ...m, fontSize: '6px', color: '#e5e7eb',
    }).setOrigin(0.5, 0).setDepth(9);

    this.updateHUD();
  }

  private updateHUD(): void {
    const g = this.goalSystem.getCurrentGoal();
    this.scoreText.setText(`${this.scoring.getScore()}`);
    this.comboText.setText(this.scoring.getCombo() > 1 ? `x${this.scoring.getCombo()}` : '');
    this.goalText.setText(`${g.description} ${g.progress}/${g.target}`);
    this.roundText.setText(`R ${this.round}/8`);
  }

  // ─── CONTROLS ────────────────────────────────────────────
  private createControls(): void {
    const by = 676, bw = 64, bh = 44;

    this.leftBtn = this.add.rectangle(58, by, bw, bh, 0x6366f1).setInteractive().setDepth(10);
    this.add.text(58, by, '<', {
      fontSize: '22px', color: '#ffffff', fontFamily: '"Courier New", monospace', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(11);

    this.rightBtn = this.add.rectangle(342, by, bw, bh, 0x6366f1).setInteractive().setDepth(10);
    this.add.text(342, by, '>', {
      fontSize: '22px', color: '#ffffff', fontFamily: '"Courier New", monospace', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(11);

    this.add.text(200, 660, 'ENTER drop   <> move', {
      fontSize: '8px', color: '#9ca3af', fontFamily: '"Courier New", monospace',
    }).setOrigin(0.5).setDepth(10);

    let ht: Phaser.Time.TimerEvent | null = null;
    const sh = (d: number) => { this.moveFalling(d); ht = this.time.addEvent({ delay: 70, callback: () => this.moveFalling(d), loop: true }); };
    const eh = () => { if (ht) { ht.destroy(); ht = null; } };

    this.leftBtn.on('pointerdown', () => sh(-1));
    this.leftBtn.on('pointerup', eh); this.leftBtn.on('pointerout', eh);
    this.rightBtn.on('pointerdown', () => sh(1));
    this.rightBtn.on('pointerup', eh); this.rightBtn.on('pointerout', eh);
  }

  // ─── FALLING ─────────────────────────────────────────────
  private spawnFalling(): void {
    if (this.gameOver || this.powerUpPending) return;
    this.fc = Phaser.Math.Between(0, 7); this.fr = 0; this.locked = false;

    if (this.board.getTile(0, this.fc) !== null) {
      let ok = false;
      for (let c = 0; c < 8; c++) if (this.board.getTile(0, c) === null) { this.fc = c; ok = true; break; }
      if (!ok) { this.triggerGO(); return; }
    }

    const l = this.spawner.spawn(this.fr, this.fc);
    const { x } = LetterTile.gridToPixel(this.fr, this.fc);
    this.fallingTile = new LetterTile(this, l);
    this.fallingTile.setAlpha(0.88).setDepth(5).setScale(0.85);
    this.fallingTile.setY(BOARD_Y - 6);
    this.fallingTile.setX(x);

    this.tweens.add({
      targets: this.fallingTile, scaleX: 1, scaleY: 1,
      y: LetterTile.gridToPixel(0, this.fc).y, duration: 120, ease: 'Back.easeOut',
    });
    this.updateGhost();
  }

  private fallStep(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked) return;
    const nr = this.fr + 1;
    if (nr >= 10 || this.board.getTile(nr, this.fc) !== null) {
      this.lockPiece(); return;
    }
    this.fr = nr;
    this.fallingTile.letterData.row = nr;
    this.tweens.add({
      targets: this.fallingTile, y: LetterTile.gridToPixel(nr, this.fc).y,
      duration: this.soft ? 35 : 90, ease: 'Quad.easeIn',
    });
    this.updateGhost();
  }

  private moveFalling(d: number): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked) return;
    const nc = this.fc + d;
    if (nc < 0 || nc >= 8) return;
    if (this.board.getTile(this.fr, nc) !== null) return;
    this.fc = nc;
    this.fallingTile.letterData.col = nc;
    this.tweens.add({ targets: this.fallingTile, x: LetterTile.gridToPixel(this.fr, nc).x, duration: 45 });
    this.updateGhost();
  }

  private hardDrop(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked) return;
    this.locked = true;
    let dr = this.fr;
    while (dr + 1 < 10 && this.board.getTile(dr + 1, this.fc) === null) dr++;
    this.fr = dr;
    this.fallingTile.letterData.row = dr;
    this.fallingTile.setY(LetterTile.gridToPixel(dr, this.fc).y);
    if (this.ghost) { this.ghost.destroy(); this.ghost = null; }
    this.time.delayedCall(30, () => this.completeLock());
  }

  private updateGhost(): void {
    if (this.ghost) this.ghost.destroy();
    let gr = this.fr;
    while (gr + 1 < 10 && this.board.getTile(gr + 1, this.fc) === null) gr++;
    if (gr !== this.fr) {
      const { x, y } = LetterTile.gridToPixel(gr, this.fc);
      this.ghost = this.add.rectangle(x, y, 42, 42, 0x6b7280, 0.08)
        .setStrokeStyle(1, 0x6b7280, 0.15).setDepth(3);
    }
  }

  private lockPiece(): void {
    if (!this.fallingTile || this.locked) return;
    this.locked = true;

    const t = this.fallingTile;
    const l = t.letterData;
    l.row = this.fr; l.col = this.fc;

    const { x, y } = LetterTile.gridToPixel(this.fr, this.fc);
    t.setX(x); t.setY(y); t.setAlpha(1); t.setDepth(0); t.setScale(1);
    this.tweens.add({ targets: t, scaleX: 1.05, scaleY: 1.05, duration: 50, yoyo: true });

    this.completeLock();
  }

  private completeLock(): void {
    const t = this.fallingTile!;
    const l = t.letterData;

    if (!this.board.place(l)) { this.triggerGO(); return; }
    this.tileMap.set(`${l.row},${l.col}`, t);

    this.fallingTile = null; this.fr = 0; this.fc = 3;
    if (this.ghost) { this.ghost.destroy(); this.ghost = null; }

    if (this.board.isFull()) { this.triggerGO(); return; }

    if (this.mode === 'auto') this.time.delayedCall(60, () => this.scanAutoWords());
    this.time.delayedCall(100, () => this.spawnFalling());
  }

  // ─── AUTO MODE ───────────────────────────────────────────
  private scanAutoWords(): void {
    if (this.gameOver || this.powerUpPending) return;
    const found: LetterTile[] = [];
    const chk = (s: LetterTile[]) => {
      if (s.length >= 3) { const w = s.map(t => t.letterData.char).join(''); if (this.validator.isValid(w)) found.push(...s); }
    };
    for (let r = 0; r < 10; r++) { let s: LetterTile[] = []; for (let c = 0; c < 8; c++) { const t = this.tileMap.get(`${r},${c}`); if (t?.active) s.push(t); else { chk(s); s = []; } } chk(s); }
    for (let c = 0; c < 8; c++) { let s: LetterTile[] = []; for (let r = 0; r < 10; r++) { const t = this.tileMap.get(`${r},${c}`); if (t?.active) s.push(t); else { chk(s); s = []; } } chk(s); }
    const u = [...new Set(found)];
    if (u.length) { this.selectedTiles = u; this.processWord(); }
  }

  // ─── MANUAL DRAG ─────────────────────────────────────────
  private onPD(p: Phaser.Input.Pointer): void {
    if (this.gameOver || this.powerUpPending || this.mode === 'auto') return;
    if (p.y < BOARD_Y || p.y > BOARD_Y + 10 * LetterTile.tileSize()) return;
    this.isDragging = true; this.selectedTiles = []; this.selectionPath.clearPath();
    const t = this.tileAt(p); if (t) this.sel(t);
  }
  private onPM(p: Phaser.Input.Pointer): void {
    if (!this.isDragging || this.gameOver || this.powerUpPending || this.mode === 'auto') return;
    const t = this.tileAt(p); if (!t) return;
    const last = this.selectedTiles[this.selectedTiles.length - 1];
    if (!last) { this.sel(t); return; }
    if (t === last) return;
    if (!this.board.areAdjacent(last.letterData.row, last.letterData.col, t.letterData.row, t.letterData.col)) return;
    const pi = this.selectedTiles.indexOf(t);
    if (pi !== -1) { this.selectedTiles.splice(pi + 1).forEach(x => x.setHighlighted(false)); this.updPath(); return; }
    this.sel(t);
  }
  private onPU(): void {
    if (!this.isDragging || this.mode === 'auto') return;
    this.isDragging = false; this.selectionPath.clearPath();
    if (this.selectedTiles.length < this.validator.getMinLength()) { this.clr(); return; }
    const w = this.selectedTiles.map(t => t.letterData.char).join('');
    if (!this.validator.isValid(w)) {
      this.selectedTiles.forEach(t => this.tweens.add({ targets: t, x: t.x - 4, duration: 35, yoyo: true, repeat: 2 }));
      this.clr(); return;
    }
    this.processWord();
  }

  // ─── WORD ────────────────────────────────────────────────
  private processWord(): void {
    const ltrs = this.selectedTiles.map(t => t.letterData);
    const r = this.scoring.score(ltrs, [], false);
    this.floatScore(r.pointsAwarded);
    this.goalSystem.reportWord(ltrs, r.pointsAwarded, r.comboMultiplier);
    this.updateHUD(); this.wordsFormed++;

    const rem = [...this.selectedTiles]; this.clr();
    Promise.all(rem.map(t => t.explode())).then(() => {
      const ct = rem[Math.floor(rem.length / 2)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p = this.add.circle(ct.x, ct.y, 2, 0xf59e0b, 0.6);
        this.tweens.add({ targets: p, x: ct.x + Math.cos(a) * 30, y: ct.y + Math.sin(a) * 30, alpha: 0, duration: 300, onComplete: () => p.destroy() });
      }

      rem.forEach(t => this.tileMap.delete(`${t.letterData.row},${t.letterData.col}`));
      this.board.removeTiles(rem.map(t => t.letterData));

      // Rebuild gravity
      const nm = new Map<string, LetterTile>();
      for (const [, t] of this.tileMap) {
        const col = t.letterData.col; let nr = -1;
        for (let r = 9; r >= 0; r--) { const c = this.board.getTile(r, col); if (c && c.char === t.letterData.char) { nr = r; break; } }
        if (nr >= 0) { if (nr !== t.letterData.row) { t.letterData.row = nr; t.fallTo(nr); } nm.set(`${nr},${col}`, t); }
        else t.destroy();
      }
      this.tileMap = nm;

      if (this.powerUpManager.shouldTrigger(this.wordsFormed)) {
        this.powerUpPending = true;
        this.powerUpManager.markTriggered(this.wordsFormed);
        this.fallTimer.paused = true;
        this.scene.launch('PowerUpScene', { choices: this.powerUpManager.getChoices() });
        this.events.once('powerup-chosen', (pu: PowerUp) => {
          this.applyPU(pu); this.powerUpPending = false; this.fallTimer.paused = false;
          if (!this.fallingTile) this.spawnFalling();
        });
      }

      if (this.goalSystem.isComplete()) {
        this.round >= this.totalRounds ? this.triggerWin() : this.time.delayedCall(600, () => this.nextRound());
      }
    });
  }

  // ─── POWER-UPS ───────────────────────────────────────────
  private applyPU(pu: PowerUp): void {
    const st = {
      board: this.board.getState(), stats: { score: this.scoring.getScore(), combo: this.scoring.getCombo(), lastWordTime: Date.now(), wordsFormed: [], round: this.round, goalsCompleted: 0, activePowerUps: [] },
      currentGoal: this.goalSystem.getCurrentGoal(), powerUpQueue: [],
      dictionary: this.registry.get('dictionary'), letterWeights: this.spawner.getWeights(),
    };
    this.powerUpManager.applyPowerUp(pu, st);
    if (pu.id === 'multiplier') this.scoring.setPowerUpMultiplier(1.5);
    else if (pu.id === 'slow-time') {
      const o = this.fiBase; this.fiBase = o * 2; this.fi = this.soft ? this.fiBase / 3 : this.fiBase;
      this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true });
      this.time.delayedCall(15000, () => { this.fiBase = o; this.fi = this.soft ? this.fiBase / 3 : this.fiBase; this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true }); });
    } else if (pu.id === 'wide-dict') this.validator.setMinLength(2);
    else if (pu.id === 'premium-letters') { for (const [c, w] of Object.entries(st.letterWeights)) this.spawner.adjustWeight(c, w); }
  }

  // ─── HELPERS ─────────────────────────────────────────────
  private floatScore(pts: number): void {
    const t = this.selectedTiles[this.selectedTiles.length - 1]; if (!t) return;
    const tx = this.add.text(t.x, t.y - 6, `+${pts}`, { fontSize: '15px', color: '#f59e0b', fontFamily: '"Courier New", monospace', fontStyle: 'bold' })
      .setOrigin(0.5).setDepth(20);
    this.tweens.add({ targets: tx, y: tx.y - 30, alpha: 0, duration: 600, onComplete: () => tx.destroy() });
  }
  private tileAt(p: Phaser.Input.Pointer): LetterTile | null {
    for (const [, t] of this.tileMap) if (t.active && t.getBounds().contains(p.x, p.y)) return t;
    return null;
  }
  private sel(t: LetterTile): void { this.selectedTiles.push(t); t.setHighlighted(true); this.updPath(); }
  private updPath(): void { this.selectionPath.drawPath(this.selectedTiles.map(t => ({ x: t.x, y: t.y }))); }
  private clr(): void { this.selectedTiles.forEach(t => t.setHighlighted(false)); this.selectedTiles = []; this.selectionPath.clearPath(); }

  private nextRound(): void {
    this.round++; this.goalSystem.nextGoal(); this.fallTimer.destroy();
    this.scene.restart({ round: this.round, score: this.scoring.getScore(), mode: this.mode });
  }
  private triggerGO(): void {
    if (this.gameOver) return; this.gameOver = true; this.fallTimer.destroy();
    this.time.delayedCall(500, () => this.scene.start('GameOverScene', { score: this.scoring.getScore(), round: this.round, won: false }));
  }
  private triggerWin(): void {
    if (this.gameOver) return; this.gameOver = true; this.fallTimer.destroy();
    this.time.delayedCall(700, () => this.scene.start('GameOverScene', { score: this.scoring.getScore(), round: this.round, won: true }));
  }

  update(): void {
    if (this.gameOver || this.powerUpPending) return;
    if (this.cursors) {
      if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) this.moveFalling(-1);
      if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) this.moveFalling(1);
      if (this.cursors.down.isDown && this.fallingTile && !this.locked) {
        if (!this.soft) { this.soft = true; this.fi = Math.max(this.fiBase / 3, 60); this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true }); }
      } else if (this.soft) { this.soft = false; this.fi = this.fiBase; this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true }); }
      if (Phaser.Input.Keyboard.JustDown(this.enterKey) && this.fallingTile && !this.locked) this.hardDrop();
    }
  }
}
