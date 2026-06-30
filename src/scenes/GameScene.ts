import Phaser from 'phaser';
import { Board } from '../systems/Board';
import { LetterSpawner } from '../systems/LetterSpawner';
import { WordValidator } from '../systems/WordValidator';
import { ScoringSystem } from '../systems/ScoringSystem';
import { GoalSystem } from '../systems/GoalSystem';
import { PowerUpManager } from '../systems/PowerUpManager';
import { LetterTile, BOARD_OFFSET_X, BOARD_OFFSET_Y, BOARD_COLS, BOARD_ROWS } from '../objects/LetterTile';
import { SelectionPath } from '../objects/SelectionPath';
import type { Goal, PowerUp } from '../types/game';

const FALL_BASE = 1000;
const FALL_MIN = 350;

type GameMode = 'manual' | 'auto';

interface InitPayload {
  dictionary: Set<string>;
  letterWeights: Record<string, number>;
  goals: Goal[];
  mode: GameMode;
}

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
  private paused = false;

  private round = 1;
  private readonly totalRounds = 8;
  private mode: GameMode = 'auto';

  private powerUpPending = false;
  private gameOver = false;
  private wordsFormed = 0;

  private cursorKeys!: Phaser.Types.Input.Keyboard.CursorKeys;
  private enterKey!: Phaser.Input.Keyboard.Key;
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private nextMove = 0;

  private _ready = false;
  private _initPayload!: InitPayload;

  constructor() { super({ key: 'GameScene' }); }

  /** Called from game.ts after Phaser is ready */
  initData(payload: InitPayload): void {
    this._initPayload = payload;
    this._ready = true;
    this.scene.restart({ mode: payload.mode });
  }

  create(data: { mode?: GameMode; score?: number; round?: number }): void {
    if (!this._ready) return;

    this.mode = data.mode || this._initPayload.mode;
    this.round = data.round || 1;
    this.gameOver = false; this.powerUpPending = false; this.paused = false;
    this.wordsFormed = 0; this.tileMap.clear();
    this.fallingTile = null; this.fr = 0; this.fc = 3;
    this.soft = false; this.locked = false;

    const { dictionary, letterWeights, goals } = this._initPayload;

    this.board = new Board(BOARD_COLS, BOARD_ROWS);
    this.spawner = new LetterSpawner({ ...letterWeights });
    this.validator = new WordValidator(dictionary, 3);
    this.scoring = new ScoringSystem();
    if (data.score) {
      // Restore score (hack: directly set private field)
      (this.scoring as any).totalScore = data.score;
    }
    this.goalSystem = new GoalSystem(goals);
    this.powerUpManager = new PowerUpManager();

    this.selectionPath = new SelectionPath(this);

    this.drawBoardBg();

    // Keyboard
    if (this.input.keyboard) {
      this.cursorKeys = this.input.keyboard.createCursorKeys();
      this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
      this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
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

    this.emitHUD();
    this.spawnFalling();
  }

  // ─── DOM-facing methods ─────────────────────────────────

  /** Called by HTML buttons */
  inputMove(dir: number): void {
    if (!this.paused) this.moveFalling(dir);
  }

  togglePause(): void {
    if (this.gameOver || this.powerUpPending) return;
    this.paused = !this.paused;
    if (this.paused) {
      this.fallTimer.paused = true;
    } else {
      this.fallTimer.paused = false;
    }
    this.events.emit('pauseState', this.paused);
  }

  resumeGame(): void {
    if (this.paused) this.togglePause();
  }

  // ─── Board background ───────────────────────────────────
  private drawBoardBg(): void {
    const ts = LetterTile.tileSize();
    const ox = BOARD_OFFSET_X, oy = BOARD_OFFSET_Y;
    const bw = BOARD_COLS * ts, bh = BOARD_ROWS * ts;
    const g = this.add.graphics();

    // Shadow
    g.fillStyle(0x000000, 0.04);
    g.fillRect(ox - 2, oy - 2, bw + 4, bh + 4);
    // Board surface
    g.fillStyle(0xffffff, 1);
    g.fillRect(ox - 2, oy - 2, bw + 4, bh + 4);
    g.lineStyle(2, 0xd1d5db, 1);
    g.strokeRect(ox - 2, oy - 2, bw + 4, bh + 4);
    // Grid
    const gr = this.add.graphics();
    gr.lineStyle(1, 0xf3f4f6, 1);
    for (let r = 0; r <= BOARD_ROWS; r++) { gr.moveTo(ox, oy + r * ts); gr.lineTo(ox + bw, oy + r * ts); }
    for (let c = 0; c <= BOARD_COLS; c++) { gr.moveTo(ox + c * ts, oy); gr.lineTo(ox + c * ts, oy + bh); }
    gr.strokePath();
  }

  // ─── HUD emission ───────────────────────────────────────
  private emitHUD(): void {
    const g = this.goalSystem.getCurrentGoal();
    this.events.emit('hudUpdate', {
      score: this.scoring.getScore(),
      combo: this.scoring.getCombo(),
      round: this.round,
      totalRounds: this.totalRounds,
      goal: g.description,
      goalProgress: g.progress,
      goalTarget: g.target,
    });
  }

  // ─── Falling ────────────────────────────────────────────
  private spawnFalling(): void {
    if (this.gameOver || this.powerUpPending || this.paused) return;
    this.fc = Phaser.Math.Between(0, BOARD_COLS - 1);
    this.fr = 0; this.locked = false;

    if (this.board.getTile(0, this.fc) !== null) {
      let ok = false;
      for (let c = 0; c < BOARD_COLS; c++) {
        if (this.board.getTile(0, c) === null) { this.fc = c; ok = true; break; }
      }
      if (!ok) { this.triggerGO(); return; }
    }

    const l = this.spawner.spawn(this.fr, this.fc);
    const { x } = LetterTile.gridToPixel(this.fr, this.fc);
    this.fallingTile = new LetterTile(this, l);
    this.fallingTile.setAlpha(0.88).setDepth(5).setScale(0.85);
    this.fallingTile.setY(BOARD_OFFSET_Y - 6);
    this.fallingTile.setX(x);

    this.tweens.add({
      targets: this.fallingTile, scaleX: 1, scaleY: 1,
      y: LetterTile.gridToPixel(0, this.fc).y, duration: 120, ease: 'Back.easeOut',
    });
    this.updateGhost();
  }

  private fallStep(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked || this.paused) return;
    const nr = this.fr + 1;
    if (nr >= BOARD_ROWS || this.board.getTile(nr, this.fc) !== null) {
      this.lockPiece(); return;
    }
    this.fr = nr;
    this.fallingTile.letterData.row = nr;
    this.tweens.add({
      targets: this.fallingTile, y: LetterTile.gridToPixel(nr, this.fc).y,
      duration: this.soft ? 20 : 90, ease: 'Quad.easeIn',
    });
    this.updateGhost();
  }

  private moveFalling(d: number): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked || this.paused) return;
    const nc = this.fc + d;
    if (nc < 0 || nc >= BOARD_COLS) return;
    if (this.board.getTile(this.fr, nc) !== null) return;
    this.fc = nc;
    this.fallingTile.letterData.col = nc;
    this.tweens.add({ targets: this.fallingTile, x: LetterTile.gridToPixel(this.fr, nc).x, duration: 45 });
    this.updateGhost();
  }

  private hardDrop(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked || this.paused) return;
    this.locked = true;
    this.tweens.killTweensOf(this.fallingTile);
    let dr = this.fr;
    while (dr + 1 < BOARD_ROWS && this.board.getTile(dr + 1, this.fc) === null) dr++;
    this.fr = dr;
    this.fallingTile.letterData.row = dr;
    const { x, y } = LetterTile.gridToPixel(dr, this.fc);
    this.fallingTile.setX(x); this.fallingTile.setY(y);
    this.fallingTile.setAlpha(1); this.fallingTile.setDepth(0); this.fallingTile.setScale(1);
    if (this.ghost) { this.ghost.destroy(); this.ghost = null; }
    this.completeLock();
  }

  private updateGhost(): void {
    if (this.ghost) this.ghost.destroy();
    let gr = this.fr;
    while (gr + 1 < BOARD_ROWS && this.board.getTile(gr + 1, this.fc) === null) gr++;
    if (gr !== this.fr) {
      const { x, y } = LetterTile.gridToPixel(gr, this.fc);
      this.ghost = this.add.rectangle(x, y, 42, 42, 0x6b7280, 0.08)
        .setStrokeStyle(1, 0x6b7280, 0.15).setDepth(3);
    }
  }

  private lockPiece(): void {
    if (!this.fallingTile || this.locked) return;
    this.locked = true;
    this.tweens.killTweensOf(this.fallingTile);
    // Re-settle to the true lowest empty cell in this column. Guards against
    // off-by-one / timing races that left a tile floating one cell too high.
    let dr = this.fr;
    while (dr + 1 < BOARD_ROWS && this.board.getTile(dr + 1, this.fc) === null) dr++;
    this.fr = dr;
    this.fallingTile.letterData.row = this.fr;
    this.fallingTile.letterData.col = this.fc;
    this.completeLock();
  }

  private completeLock(): void {
    const t = this.fallingTile!;
    const l = t.letterData;
    // Use fr/fc directly (source of truth)
    const row = this.fr;
    const col = this.fc;
    const { x, y } = LetterTile.gridToPixel(row, col);
    t.setPosition(x, y);
    t.setAlpha(1); t.setDepth(0); t.setScale(1);
    this.tweens.add({ targets: t, scaleX: 1.06, scaleY: 1.06, duration: 50, yoyo: true });

    l.row = row;
    l.col = col;

    if (!this.board.place(l)) { this.triggerGO(); return; }
    this.tileMap.set(`${row},${col}`, t);

    this.fallingTile = null; this.fr = 0; this.fc = Math.floor(BOARD_COLS / 2);
    if (this.ghost) { this.ghost.destroy(); this.ghost = null; }

    if (this.board.isFull()) { this.triggerGO(); return; }
    if (this.mode === 'auto') this.time.delayedCall(60, () => this.scanAutoWords());
    this.time.delayedCall(100, () => this.spawnFalling());
  }

  // ─── Auto mode ──────────────────────────────────────────
  private scanAutoWords(): void {
    if (this.gameOver || this.powerUpPending || this.paused) return;
    const found: LetterTile[] = [];
    const min = this.validator.getMinLength();
    // Within a contiguous run, scan every substring and take the longest valid
    // word. Lets "mares" (or at least "mar") clear out of a longer run like "marese".
    const chk = (s: LetterTile[]) => {
      for (let len = s.length; len >= min; len--) {
        for (let st = 0; st + len <= s.length; st++) {
          const seg = s.slice(st, st + len);
          const w = seg.map(t => t.letterData.char).join('');
          if (this.validator.isValid(w)) { found.push(...seg); return; }
        }
      }
    };
    for (let r = 0; r < BOARD_ROWS; r++) { let s: LetterTile[] = []; for (let c = 0; c < BOARD_COLS; c++) { const t = this.tileMap.get(`${r},${c}`); if (t?.active) s.push(t); else { chk(s); s = []; } } chk(s); }
    for (let c = 0; c < BOARD_COLS; c++) { let s: LetterTile[] = []; for (let r = 0; r < BOARD_ROWS; r++) { const t = this.tileMap.get(`${r},${c}`); if (t?.active) s.push(t); else { chk(s); s = []; } } chk(s); }
    const u = [...new Set(found)];
    if (u.length) { this.selectedTiles = u; this.processWord(); }
  }

  // ─── Manual drag ────────────────────────────────────────
  private onPD(p: Phaser.Input.Pointer): void {
    if (this.gameOver || this.powerUpPending || this.mode === 'auto' || this.paused) return;
    this.isDragging = true; this.selectedTiles = []; this.selectionPath.clearPath();
    const t = this.tileAt(p); if (t) this.sel(t);
  }
  private onPM(p: Phaser.Input.Pointer): void {
    if (!this.isDragging || this.gameOver || this.powerUpPending || this.mode === 'auto' || this.paused) return;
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
    if (!this.isDragging || this.mode === 'auto' || this.paused) return;
    this.isDragging = false; this.selectionPath.clearPath();
    if (this.selectedTiles.length < this.validator.getMinLength()) { this.clr(); return; }
    const w = this.selectedTiles.map(t => t.letterData.char).join('');
    if (!this.validator.isValid(w)) {
      this.selectedTiles.forEach(t => this.tweens.add({ targets: t, x: t.x - 4, duration: 35, yoyo: true, repeat: 2 }));
      this.clr(); return;
    }
    this.processWord();
  }

  // ─── Word processing ────────────────────────────────────
  private processWord(): void {
    const ltrs = this.selectedTiles.map(t => t.letterData);
    const r = this.scoring.score(ltrs, [], false);
    this.floatScore(r.pointsAwarded);
    this.goalSystem.reportWord(ltrs, r.pointsAwarded, r.comboMultiplier);
    this.emitHUD(); this.wordsFormed++;

    const rem = [...this.selectedTiles]; this.clr();
    Promise.all(rem.map(t => t.explode())).then(() => {
      const ct = rem[Math.floor(rem.length / 2)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p = this.add.circle(ct.x, ct.y, 2, 0xf59e0b, 0.6);
        this.tweens.add({ targets: p, x: ct.x + Math.cos(a) * 30, y: ct.y + Math.sin(a) * 30, alpha: 0, duration: 300, onComplete: () => p.destroy() });
      }
      rem.forEach(t => this.tileMap.delete(`${t.letterData.row},${t.letterData.col}`));
      const moves = this.board.removeTiles(rem.map(t => t.letterData));

      // Gravity rebuild: apply the exact from→to moves the board computed,
      // keyed by position so tiles never get matched to the wrong sprite.
      const nm = new Map<string, LetterTile>(this.tileMap);
      for (const { fromRow, toRow, col } of moves) {
        const key = `${fromRow},${col}`;
        const t = nm.get(key);
        if (!t) continue;
        nm.delete(key);
        t.fallTo(toRow);
        nm.set(`${toRow},${col}`, t);
      }
      this.tileMap = nm;

      if (this.powerUpManager.shouldTrigger(this.wordsFormed)) {
        this.powerUpPending = true;
        this.powerUpManager.markTriggered(this.wordsFormed);
        this.fallTimer.paused = true;
        this.scene.launch('PowerUpScene', { choices: this.powerUpManager.getChoices() });
        this.events.once('powerup-chosen', (pu: PowerUp) => {
          this.applyPU(pu); this.powerUpPending = false; this.fallTimer.paused = this.paused;
          if (!this.fallingTile) this.spawnFalling();
        });
      }

      if (this.goalSystem.isComplete()) {
        this.round >= this.totalRounds ? this.triggerWin() : this.time.delayedCall(600, () => this.nextRound());
      }
    });
  }

  private applyPU(pu: PowerUp): void {
    const st = {
      board: this.board.getState(), stats: { score: this.scoring.getScore(), combo: this.scoring.getCombo(), lastWordTime: Date.now(), wordsFormed: [], round: this.round, goalsCompleted: 0, activePowerUps: [] },
      currentGoal: this.goalSystem.getCurrentGoal(), powerUpQueue: [],
      dictionary: this._initPayload.dictionary, letterWeights: this.spawner.getWeights(),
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

  // ─── Helpers ────────────────────────────────────────────
  private floatScore(pts: number): void {
    const t = this.selectedTiles[this.selectedTiles.length - 1]; if (!t) return;
    const tx = this.add.text(t.x, t.y - 6, `+${pts}`, { fontSize: '15px', color: '#f59e0b', fontFamily: '"Courier New", monospace', fontStyle: 'bold' }).setOrigin(0.5).setDepth(20);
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
    const savedScore = this.scoring.getScore();
    this.round++;
    this.goalSystem.nextGoal();
    this.fallTimer.destroy();
    this.emitHUD();
    this.scene.restart({ mode: this.mode, round: this.round, score: savedScore });
  }
  private triggerGO(): void {
    if (this.gameOver) return; this.gameOver = true; this.fallTimer.destroy();
    this.events.emit('gameOver', { score: this.scoring.getScore(), round: this.round, won: false });
  }
  private triggerWin(): void {
    if (this.gameOver) return; this.gameOver = true; this.fallTimer.destroy();
    this.events.emit('gameOver', { score: this.scoring.getScore(), round: this.round, won: true });
  }

  // ─── Update (keyboard) ──────────────────────────────────
  update(): void {
    if (this.gameOver || this.powerUpPending) return;
    if (this.cursorKeys) {
      // Horizontal move with hold-to-repeat (DAS): initial press, then auto-repeat while held
      const now = this.time.now;
      const left = this.cursorKeys.left.isDown;
      const right = this.cursorKeys.right.isDown;
      if (Phaser.Input.Keyboard.JustDown(this.cursorKeys.left)) { this.moveFalling(-1); this.nextMove = now + 180; }
      else if (Phaser.Input.Keyboard.JustDown(this.cursorKeys.right)) { this.moveFalling(1); this.nextMove = now + 180; }
      else if ((left || right) && now >= this.nextMove) {
        this.moveFalling(left ? -1 : 1);
        this.nextMove = now + 70;
      }

      // Soft drop (down): noticeably faster than the base fall speed
      if (this.cursorKeys.down.isDown && this.fallingTile && !this.locked && !this.paused) {
        if (!this.soft) { this.soft = true; this.fi = Math.max(this.fiBase / 6, 45); this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true }); }
      } else if (this.soft) { this.soft = false; this.fi = this.fiBase; this.fallTimer.reset({ delay: this.fi, callback: this.fallStep, callbackScope: this, loop: true }); }

      // Hard drop: Space (primary) or Enter
      if ((Phaser.Input.Keyboard.JustDown(this.spaceKey) || Phaser.Input.Keyboard.JustDown(this.enterKey))
          && this.fallingTile && !this.locked && !this.paused) this.hardDrop();
    }
  }
}
