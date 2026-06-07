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

const BOARD_OFFSET_Y = 80;
const FALL_INTERVAL_BASE = 1000;
const FALL_INTERVAL_MIN = 350;

type GameMode = 'manual' | 'auto';

export class GameScene extends Phaser.Scene {
  private board!: Board;
  private spawner!: LetterSpawner;
  private validator!: WordValidator;
  private scoring!: ScoringSystem;
  private goalSystem!: GoalSystem;
  private powerUpManager!: PowerUpManager;

  private tileMap: Map<string, LetterTile> = new Map();
  private selectionPath!: SelectionPath;
  private selectedTiles: LetterTile[] = [];
  private isDragging = false;

  // Tetris falling
  private fallingTile: LetterTile | null = null;
  private fallingCol = 3;
  private fallingRow = 0;
  private fallTimer!: Phaser.Time.TimerEvent;
  private fallInterval = FALL_INTERVAL_BASE;
  private baseFallInterval = FALL_INTERVAL_BASE;
  private ghostTile: Phaser.GameObjects.Rectangle | null = null;
  private softDropping = false;
  private locked = false; // true when piece has landed and is locking

  private round = 1;
  private totalRounds = 8;
  private mode: GameMode = 'auto';
  private modeText!: Phaser.GameObjects.Text;
  private goalText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;

  private powerUpPending = false;
  private gameOver = false;
  private totalWordsFormed = 0;

  private leftBtn!: Phaser.GameObjects.Rectangle;
  private rightBtn!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private enterKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(data: { round: number; score: number; mode?: GameMode }): void {
    this.round = data.round || 1;
    this.mode = data.mode || 'auto';
    this.gameOver = false;
    this.powerUpPending = false;
    this.selectedTiles = [];
    this.totalWordsFormed = 0;
    this.tileMap.clear();
    this.fallingTile = null;
    this.fallingRow = 0;
    this.fallingCol = 3;
    this.softDropping = false;
    this.locked = false;

    const dictionary: Set<string> = this.registry.get('dictionary');
    const weights: Record<string, number> = { ...this.registry.get('letterWeights') };
    const goalDefs: Goal[] = this.registry.get('goals');

    this.board = new Board(8, 10);
    this.spawner = new LetterSpawner(weights);
    this.validator = new WordValidator(dictionary, 3);
    this.scoring = new ScoringSystem();
    this.goalSystem = new GoalSystem(goalDefs);
    this.powerUpManager = new PowerUpManager();

    this.selectionPath = new SelectionPath(this);

    this.drawBoardBackground();
    this.createHUD();
    this.createControls();

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
      this.enterKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    }

    this.baseFallInterval = Math.max(FALL_INTERVAL_BASE - (this.round - 1) * 80, FALL_INTERVAL_MIN);
    this.fallInterval = this.baseFallInterval;

    this.fallTimer = this.time.addEvent({
      delay: this.fallInterval,
      callback: this.fallStep,
      callbackScope: this,
      loop: true,
    });

    // Gradual speedup
    this.time.addEvent({
      delay: 18000,
      callback: () => {
        this.baseFallInterval = Math.max(this.baseFallInterval - 80, 280);
        if (!this.softDropping) this.fallInterval = this.baseFallInterval;
        this.fallTimer.reset({
          delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
        });
      },
      loop: true,
    });

    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);

    this.spawnFallingLetter();
  }

  // ─── BOARD ───────────────────────────────────────────────

  private drawBoardBackground(): void {
    const g = this.add.graphics();
    const ts = LetterTile.tileSize();
    const ox = 24, oy = BOARD_OFFSET_Y;

    // Board shadow
    g.fillStyle(0x000000, 0.04);
    g.fillRect(ox - 4, oy - 4, 8 * ts + 8, 10 * ts + 8);

    // Board surface
    g.fillStyle(0xffffff, 1);
    g.fillRect(ox - 4, oy - 4, 8 * ts + 8, 10 * ts + 8);
    g.lineStyle(2, 0xcbd5e1, 1);
    g.strokeRect(ox - 4, oy - 4, 8 * ts + 8, 10 * ts + 8);

    // Grid
    const grid = this.add.graphics();
    grid.lineStyle(1, 0xf1f5f9, 1);
    for (let r = 0; r <= 10; r++) {
      grid.moveTo(ox, oy + r * ts);
      grid.lineTo(ox + 8 * ts, oy + r * ts);
    }
    for (let c = 0; c <= 8; c++) {
      grid.moveTo(ox + c * ts, oy);
      grid.lineTo(ox + c * ts, oy + 10 * ts);
    }
    grid.strokePath();
  }

  // ─── HUD ─────────────────────────────────────────────────

  private createHUD(): void {
    const mono = { fontFamily: '"Courier New", monospace' };

    // Mode badge
    const modeColor = this.mode === 'auto' ? '#10b981' : '#f59e0b';
    const modeLabel = this.mode === 'auto' ? 'AUTO' : 'MANUAL';
    this.modeText = this.add.text(200, 10, `[ ${modeLabel} ]`, {
      ...mono, fontSize: '12px', color: modeColor, fontStyle: 'bold',
    }).setOrigin(0.5, 0).setDepth(10);

    this.scoreText = this.add.text(12, 28, '0 pts', {
      ...mono, fontSize: '16px', color: '#6366f1', fontStyle: 'bold',
    }).setDepth(10);

    this.comboText = this.add.text(280, 28, '', {
      ...mono, fontSize: '13px', color: '#f59e0b', fontStyle: 'bold',
    }).setDepth(10);

    this.roundText = this.add.text(280, 10, `R ${this.round}/8`, {
      ...mono, fontSize: '12px', color: '#64748b',
    }).setDepth(10);

    this.goalText = this.add.text(12, 54, '', {
      ...mono, fontSize: '11px', color: '#ef4444', fontStyle: 'bold',
    }).setDepth(10);

    this.updateHUD();
  }

  private updateHUD(): void {
    const goal = this.goalSystem.getCurrentGoal();
    this.scoreText.setText(`${this.scoring.getScore()} pts`);
    this.comboText.setText(this.scoring.getCombo() > 1 ? `x${this.scoring.getCombo()}` : '');
    this.goalText.setText(`> ${goal.description} ${goal.progress}/${goal.target}`);
    this.roundText.setText(`R ${this.round}/8`);
  }

  // ─── CONTROLS ────────────────────────────────────────────

  private createControls(): void {
    const btnY = 670;
    const btnW = 70; const btnH = 50;

    // Left button
    this.leftBtn = this.add.rectangle(75, btnY, btnW, btnH, 0x6366f1)
      .setInteractive().setDepth(10);
    this.add.text(75, btnY, '<', {
      fontSize: '24px', color: '#ffffff',
      fontFamily: '"Courier New", monospace', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(11);

    // Right button
    this.rightBtn = this.add.rectangle(325, btnY, btnW, btnH, 0x6366f1)
      .setInteractive().setDepth(10);
    this.add.text(325, btnY, '>', {
      fontSize: '24px', color: '#ffffff',
      fontFamily: '"Courier New", monospace', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(11);

    // Help text centered between buttons
    this.add.text(200, 650, 'ENTER = drop  |   <>  = move', {
      fontSize: '9px', color: '#94a3b8',
      fontFamily: '"Courier New", monospace', align: 'center',
    }).setOrigin(0.5).setDepth(10);

    let holdTimer: Phaser.Time.TimerEvent | null = null;
    const startHold = (dir: number) => {
      this.moveFalling(dir);
      holdTimer = this.time.addEvent({
        delay: 70, callback: () => this.moveFalling(dir), loop: true,
      });
    };
    const stopHold = () => {
      if (holdTimer) { holdTimer.destroy(); holdTimer = null; }
    };

    this.leftBtn.on('pointerdown', () => startHold(-1));
    this.leftBtn.on('pointerup', stopHold);
    this.leftBtn.on('pointerout', stopHold);
    this.rightBtn.on('pointerdown', () => startHold(1));
    this.rightBtn.on('pointerup', stopHold);
    this.rightBtn.on('pointerout', stopHold);
  }

  // ─── FALLING LETTER ──────────────────────────────────────

  private spawnFallingLetter(): void {
    if (this.gameOver || this.powerUpPending) return;

    this.fallingCol = Phaser.Math.Between(0, 7);
    this.fallingRow = 0;
    this.locked = false;

    if (this.board.getTile(0, this.fallingCol) !== null) {
      let found = false;
      for (let c = 0; c < 8; c++) {
        if (this.board.getTile(0, c) === null) { this.fallingCol = c; found = true; break; }
      }
      if (!found) { this.triggerGameOver(); return; }
    }

    const letter = this.spawner.spawn(this.fallingRow, this.fallingCol);
    const { x } = LetterTile.gridToPixel(this.fallingRow, this.fallingCol);

    this.fallingTile = new LetterTile(this, letter);
    this.fallingTile.setAlpha(0.9);
    this.fallingTile.setDepth(5);
    // Start above board
    this.fallingTile.setY(BOARD_OFFSET_Y);
    this.fallingTile.setX(x);
    this.fallingTile.setScale(0.9);

    // Entrance animation
    this.tweens.add({
      targets: this.fallingTile,
      scaleX: 1, scaleY: 1,
      y: LetterTile.gridToPixel(0, this.fallingCol).y,
      duration: 150,
      ease: 'Back.easeOut',
    });

    this.updateGhost();
  }

  private fallStep(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked) return;

    const nextRow = this.fallingRow + 1;

    // Check if landed
    if (nextRow >= 10 || this.board.getTile(nextRow, this.fallingCol) !== null) {
      this.lockFallingTile();
      return;
    }

    this.fallingRow = nextRow;
    this.fallingTile.letterData.row = nextRow;

    // Smooth fall tween
    const targetY = LetterTile.gridToPixel(nextRow, this.fallingCol).y;
    this.tweens.add({
      targets: this.fallingTile,
      y: targetY,
      duration: this.softDropping ? 40 : 100,
      ease: 'Quad.easeIn',
    });

    this.updateGhost();
  }

  private moveFalling(direction: number): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked) return;

    const newCol = this.fallingCol + direction;
    if (newCol < 0 || newCol >= 8) return;
    if (this.board.getTile(this.fallingRow, newCol) !== null) return;

    this.fallingCol = newCol;
    this.fallingTile.letterData.col = newCol;

    this.tweens.add({
      targets: this.fallingTile,
      x: LetterTile.gridToPixel(this.fallingRow, newCol).x,
      duration: 50,
    });

    this.updateGhost();
  }

  private hardDrop(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending || this.locked) return;

    let dropRow = this.fallingRow;
    while (dropRow + 1 < 10 && this.board.getTile(dropRow + 1, this.fallingCol) === null) {
      dropRow++;
    }

    this.fallingRow = dropRow;
    this.fallingTile.letterData.row = dropRow;

    this.tweens.add({
      targets: this.fallingTile,
      y: LetterTile.gridToPixel(dropRow, this.fallingCol).y,
      duration: 60,
      ease: 'Power2',
      onComplete: () => this.lockFallingTile(),
    });
  }

  private updateGhost(): void {
    if (this.ghostTile) this.ghostTile.destroy();

    let ghostRow = this.fallingRow;
    while (ghostRow + 1 < 10 && this.board.getTile(ghostRow + 1, this.fallingCol) === null) {
      ghostRow++;
    }

    if (ghostRow !== this.fallingRow) {
      const { x, y } = LetterTile.gridToPixel(ghostRow, this.fallingCol);
      this.ghostTile = this.add.rectangle(x, y, 42, 42, 0x94a3b8, 0.10)
        .setStrokeStyle(1, 0x94a3b8, 0.20)
        .setDepth(3);
    }
  }

  private lockFallingTile(): void {
    if (!this.fallingTile || this.locked) return;
    this.locked = true;

    const tile = this.fallingTile;
    const letter = tile.letterData;
    letter.row = this.fallingRow;
    letter.col = this.fallingCol;

    if (!this.board.place(letter)) { this.triggerGameOver(); return; }

    const key = `${this.fallingRow},${this.fallingCol}`;
    this.tileMap.set(key, tile);

    const { x, y } = LetterTile.gridToPixel(this.fallingRow, this.fallingCol);
    tile.setX(x); tile.setY(y);
    tile.setAlpha(1); tile.setDepth(0);
    tile.setScale(1);

    // Lock snap animation
    this.tweens.add({
      targets: tile,
      scaleX: 1.06, scaleY: 1.06,
      duration: 60, yoyo: true,
      ease: 'Quad.easeOut',
    });

    this.fallingTile = null;
    this.fallingRow = 0; this.fallingCol = 3;
    if (this.ghostTile) { this.ghostTile.destroy(); this.ghostTile = null; }

    if (this.board.isFull()) { this.triggerGameOver(); return; }

    // Auto mode: scan for words
    if (this.mode === 'auto') {
      this.time.delayedCall(80, () => this.scanAutoWords());
    }

    // Spawn next after short delay
    this.time.delayedCall(120, () => this.spawnFallingLetter());
  }

  // ─── AUTO MODE ───────────────────────────────────────────

  private scanAutoWords(): void {
    if (this.gameOver || this.powerUpPending) return;
    const found: LetterTile[] = [];

    const checkSeq = (seq: LetterTile[]) => {
      if (seq.length >= 3) {
        const word = seq.map(t => t.letterData.char).join('');
        if (this.validator.isValid(word)) found.push(...seq);
      }
    };

    // Horizontal
    for (let r = 0; r < 10; r++) {
      let seq: LetterTile[] = [];
      for (let c = 0; c < 8; c++) {
        const tile = this.tileMap.get(`${r},${c}`);
        if (tile?.active) { seq.push(tile); }
        else { checkSeq(seq); seq = []; }
      }
      checkSeq(seq);
    }

    // Vertical
    for (let c = 0; c < 8; c++) {
      let seq: LetterTile[] = [];
      for (let r = 0; r < 10; r++) {
        const tile = this.tileMap.get(`${r},${c}`);
        if (tile?.active) { seq.push(tile); }
        else { checkSeq(seq); seq = []; }
      }
      checkSeq(seq);
    }

    const unique = [...new Set(found)];
    if (unique.length > 0) {
      this.selectedTiles = unique;
      this.processValidWord();
    }
  }

  // ─── MANUAL DRAG ─────────────────────────────────────────

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.gameOver || this.powerUpPending) return;
    if (this.mode === 'auto') return;
    if (pointer.y < BOARD_OFFSET_Y || pointer.y > BOARD_OFFSET_Y + 10 * LetterTile.tileSize()) return;

    this.isDragging = true;
    this.selectedTiles = [];
    this.selectionPath.clearPath();
    const tile = this.getTileAtPointer(pointer);
    if (tile) this.selectTile(tile);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isDragging || this.gameOver || this.powerUpPending || this.mode === 'auto') return;
    const tile = this.getTileAtPointer(pointer);
    if (!tile) return;

    const last = this.selectedTiles[this.selectedTiles.length - 1];
    if (!last) { this.selectTile(tile); return; }
    if (tile === last) return;
    if (!this.board.areAdjacent(last.letterData.row, last.letterData.col,
      tile.letterData.row, tile.letterData.col)) return;

    const prev = this.selectedTiles.indexOf(tile);
    if (prev !== -1) {
      this.selectedTiles.splice(prev + 1).forEach(t => t.setHighlighted(false));
      this.updateSelectionPath();
      return;
    }
    this.selectTile(tile);
  }

  private onPointerUp(): void {
    if (!this.isDragging || this.mode === 'auto') return;
    this.isDragging = false;
    this.selectionPath.clearPath();

    if (this.selectedTiles.length < this.validator.getMinLength()) {
      this.clearSelection(); return;
    }
    const word = this.selectedTiles.map(t => t.letterData.char).join('');
    if (!this.validator.isValid(word)) {
      this.selectedTiles.forEach(t => {
        this.tweens.add({ targets: t, x: t.x - 4, duration: 35, yoyo: true, repeat: 2 });
      });
      this.clearSelection(); return;
    }
    this.processValidWord();
  }

  // ─── WORD PROCESSING ─────────────────────────────────────

  private processValidWord(): void {
    const letters = this.selectedTiles.map(t => t.letterData);
    const result = this.scoring.score(letters, [], false);
    this.showFloatingScore(result.pointsAwarded);
    this.goalSystem.reportWord(letters, result.pointsAwarded, result.comboMultiplier);
    this.updateHUD();
    this.totalWordsFormed++;

    const tilesToRemove = [...this.selectedTiles];
    this.clearSelection();

    Promise.all(tilesToRemove.map(t => t.explode())).then(() => {
      // Particles
      const c = tilesToRemove[Math.floor(tilesToRemove.length / 2)];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const p = this.add.circle(c.x, c.y, 2, 0xf59e0b, 0.7);
        this.tweens.add({
          targets: p, x: c.x + Math.cos(a) * 35, y: c.y + Math.sin(a) * 35,
          alpha: 0, duration: 350,
          onComplete: () => p.destroy(),
        });
      }

      tilesToRemove.forEach(t => this.tileMap.delete(`${t.letterData.row},${t.letterData.col}`));
      this.board.removeTiles(tilesToRemove.map(t => t.letterData));

      // Rebuild tile positions from board state (gravity fix)
      const newTileMap = new Map<string, LetterTile>();
      for (const [, tile] of this.tileMap) {
        const col = tile.letterData.col;
        let foundRow = -1;
        for (let r = 9; r >= 0; r--) {
          const cell = this.board.getTile(r, col);
          if (cell && cell.char === tile.letterData.char) { foundRow = r; break; }
        }
        if (foundRow >= 0) {
          if (foundRow !== tile.letterData.row) {
            tile.letterData.row = foundRow;
            tile.fallTo(foundRow);
          }
          newTileMap.set(`${foundRow},${col}`, tile);
        } else {
          tile.destroy();
        }
      }
      this.tileMap = newTileMap;

      // Power-up
      if (this.powerUpManager.shouldTrigger(this.totalWordsFormed)) {
        this.powerUpPending = true;
        this.powerUpManager.markTriggered(this.totalWordsFormed);
        this.fallTimer.paused = true;
        this.scene.launch('PowerUpScene', { choices: this.powerUpManager.getChoices() });
        this.events.once('powerup-chosen', (pu: PowerUp) => {
          this.applyPowerUp(pu);
          this.powerUpPending = false;
          this.fallTimer.paused = false;
          if (!this.fallingTile) this.spawnFallingLetter();
        });
      }

      if (this.goalSystem.isComplete()) {
        if (this.round >= this.totalRounds) this.triggerVictory();
        else this.time.delayedCall(700, () => this.nextRound());
      }
    });
  }

  // ─── POWER-UPS ───────────────────────────────────────────

  private applyPowerUp(powerUp: PowerUp): void {
    const state = {
      board: this.board.getState(),
      stats: {
        score: this.scoring.getScore(), combo: this.scoring.getCombo(),
        lastWordTime: Date.now(), wordsFormed: [], round: this.round,
        goalsCompleted: 0, activePowerUps: [],
      },
      currentGoal: this.goalSystem.getCurrentGoal(),
      powerUpQueue: [],
      dictionary: this.registry.get('dictionary'),
      letterWeights: this.spawner.getWeights(),
    };
    this.powerUpManager.applyPowerUp(powerUp, state);

    if (powerUp.id === 'multiplier') this.scoring.setPowerUpMultiplier(1.5);
    else if (powerUp.id === 'slow-time') {
      const orig = this.baseFallInterval;
      this.baseFallInterval = orig * 2;
      this.fallInterval = this.softDropping ? this.baseFallInterval / 3 : this.baseFallInterval;
      this.fallTimer.reset({
        delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
      });
      this.time.delayedCall(15000, () => {
        this.baseFallInterval = orig;
        this.fallInterval = this.softDropping ? this.baseFallInterval / 3 : this.baseFallInterval;
        this.fallTimer.reset({
          delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
        });
      });
    } else if (powerUp.id === 'wide-dict') this.validator.setMinLength(2);
    else if (powerUp.id === 'premium-letters') {
      for (const [c, w] of Object.entries(state.letterWeights)) this.spawner.adjustWeight(c, w);
    }
  }

  // ─── HELPERS ─────────────────────────────────────────────

  private showFloatingScore(points: number): void {
    const last = this.selectedTiles[this.selectedTiles.length - 1];
    if (!last) return;
    const t = this.add.text(last.x, last.y - 8, `+${points}`, {
      fontSize: '16px', color: '#f59e0b',
      fontFamily: '"Courier New", monospace', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 35, alpha: 0, duration: 700,
      onComplete: () => t.destroy(),
    });
  }

  private getTileAtPointer(pointer: Phaser.Input.Pointer): LetterTile | null {
    for (const [, tile] of this.tileMap) {
      if (tile.active && tile.getBounds().contains(pointer.x, pointer.y)) return tile;
    }
    return null;
  }

  private selectTile(tile: LetterTile): void {
    this.selectedTiles.push(tile);
    tile.setHighlighted(true);
    this.updateSelectionPath();
  }

  private updateSelectionPath(): void {
    this.selectionPath.drawPath(this.selectedTiles.map(t => ({ x: t.x, y: t.y })));
  }

  private clearSelection(): void {
    this.selectedTiles.forEach(t => t.setHighlighted(false));
    this.selectedTiles = [];
    this.selectionPath.clearPath();
  }

  // ─── ROUNDS ──────────────────────────────────────────────

  private nextRound(): void {
    this.round++;
    this.goalSystem.nextGoal();
    this.fallTimer.destroy();
    this.scene.restart({ round: this.round, score: this.scoring.getScore(), mode: this.mode });
  }

  private triggerGameOver(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.fallTimer.destroy();
    this.time.delayedCall(600, () => {
      this.scene.start('GameOverScene', {
        score: this.scoring.getScore(), round: this.round, won: false,
      });
    });
  }

  private triggerVictory(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.fallTimer.destroy();
    this.time.delayedCall(800, () => {
      this.scene.start('GameOverScene', {
        score: this.scoring.getScore(), round: this.round, won: true,
      });
    });
  }

  // ─── UPDATE ──────────────────────────────────────────────

  update(): void {
    if (this.gameOver || this.powerUpPending) return;

    if (this.cursors) {
      if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) this.moveFalling(-1);
      if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) this.moveFalling(1);

      // Soft drop
      if (this.cursors.down.isDown && this.fallingTile && !this.locked) {
        if (!this.softDropping) {
          this.softDropping = true;
          this.fallInterval = Math.max(this.baseFallInterval / 3, 60);
          this.fallTimer.reset({
            delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
          });
        }
      } else if (this.softDropping) {
        this.softDropping = false;
        this.fallInterval = this.baseFallInterval;
        this.fallTimer.reset({
          delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
        });
      }

      // Hard drop
      if (Phaser.Input.Keyboard.JustDown(this.enterKey) && this.fallingTile && !this.locked) {
        this.hardDrop();
      }
    }
  }
}
