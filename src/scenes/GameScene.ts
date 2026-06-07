import Phaser from 'phaser';
import { Board } from '../systems/Board';
import { LetterSpawner } from '../systems/LetterSpawner';
import { WordValidator } from '../systems/WordValidator';
import { ScoringSystem } from '../systems/ScoringSystem';
import { GoalSystem } from '../systems/GoalSystem';
import { PowerUpManager } from '../systems/PowerUpManager';
import { LetterTile } from '../objects/LetterTile';
import { SelectionPath } from '../objects/SelectionPath';
import type { Letter, Goal, PowerUp } from '../types/game';

const BOARD_OFFSET_Y = 80;
const FALL_INTERVAL_BASE = 1200; // ms per row step
const FALL_INTERVAL_MIN = 400;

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

  // Tetris-style falling
  private fallingTile: LetterTile | null = null;
  private fallingCol = 3;
  private fallingRow = 0;
  private fallTimer!: Phaser.Time.TimerEvent;
  private fallInterval = FALL_INTERVAL_BASE;
  private lockDelay = 0;
  private ghostTile: Phaser.GameObjects.Rectangle | null = null;

  private round = 1;
  private totalRounds = 8;
  private goalText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;

  private powerUpPending = false;
  private gameOver = false;
  private totalWordsFormed = 0;

  // Controls
  private leftBtn!: Phaser.GameObjects.Rectangle;
  private rightBtn!: Phaser.GameObjects.Rectangle;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  // Grid graphics
  private gridLines!: Phaser.GameObjects.Graphics;
  private boardBg!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'GameScene' });
  }

  create(data: { round: number; score: number }): void {
    this.round = data.round || 1;
    this.gameOver = false;
    this.powerUpPending = false;
    this.selectedTiles = [];
    this.totalWordsFormed = 0;
    this.tileMap.clear();
    this.fallingTile = null;
    this.fallingRow = 0;
    this.fallingCol = 3;
    this.lockDelay = 0;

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

    // Keyboard
    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
    }

    this.fallInterval = Math.max(
      FALL_INTERVAL_BASE - (this.round - 1) * 100,
      FALL_INTERVAL_MIN
    );

    this.fallTimer = this.time.addEvent({
      delay: this.fallInterval,
      callback: this.fallStep,
      callbackScope: this,
      loop: true,
    });

    // Speed up over time
    this.time.addEvent({
      delay: 20000,
      callback: () => {
        this.fallInterval = Math.max(this.fallInterval - 100, 300);
        this.fallTimer.reset({
          delay: this.fallInterval,
          callback: this.fallStep,
          callbackScope: this,
          loop: true,
        });
      },
      loop: true,
    });

    // Word-forming drag input
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);

    // Spawn first letter
    this.spawnFallingLetter();
  }

  // ─── BOARD VISUALS ───────────────────────────────────────

  private drawBoardBackground(): void {
    this.boardBg = this.add.graphics();
    this.boardBg.fillStyle(0x0f0f2a, 1);
    const tileSize = LetterTile.tileSize();
    const ox = 24;
    const oy = BOARD_OFFSET_Y;
    this.boardBg.fillRect(ox - 2, oy - 2, 8 * tileSize + 4, 10 * tileSize + 4);

    this.gridLines = this.add.graphics();
    this.gridLines.lineStyle(1, 0x1a1a4e, 0.4);
    for (let r = 0; r <= 10; r++) {
      this.gridLines.moveTo(ox, oy + r * tileSize);
      this.gridLines.lineTo(ox + 8 * tileSize, oy + r * tileSize);
    }
    for (let c = 0; c <= 8; c++) {
      this.gridLines.moveTo(ox + c * tileSize, oy);
      this.gridLines.lineTo(ox + c * tileSize, oy + 10 * tileSize);
    }
    this.gridLines.strokePath();
  }

  // ─── HUD ─────────────────────────────────────────────────

  private createHUD(): void {
    const style = { fontSize: '14px', color: '#a0a0b0', fontFamily: 'Arial' };
    this.scoreText = this.add.text(10, 8, 'Puntos: 0', style).setDepth(10);
    this.comboText = this.add.text(10, 24, '', style).setDepth(10);
    this.roundText = this.add.text(290, 8, `Ronda ${this.round}/${this.totalRounds}`, style).setDepth(10);
    this.goalText = this.add.text(10, 54, '', {
      fontSize: '12px', color: '#e94560', fontFamily: 'Arial',
    }).setDepth(10);
    this.updateHUD();
  }

  private updateHUD(): void {
    const goal = this.goalSystem.getCurrentGoal();
    this.scoreText.setText(`Puntos: ${this.scoring.getScore()}`);
    this.comboText.setText(this.scoring.getCombo() > 1 ? `Combo ×${this.scoring.getCombo()}` : '');
    this.goalText.setText(`${goal.description} (${goal.progress}/${goal.target})`);
    this.roundText.setText(`Ronda ${this.round}/${this.totalRounds}`);
  }

  // ─── CONTROLS ────────────────────────────────────────────

  private createControls(): void {
    const btnY = 670;
    const btnSize = 60;

    this.leftBtn = this.add.rectangle(100, btnY, btnSize, btnSize, 0x16213e)
      .setStrokeStyle(2, 0x0f3460)
      .setInteractive()
      .setDepth(10);
    this.add.text(100, btnY, '←', {
      fontSize: '28px', color: '#ffffff', fontFamily: 'Arial',
    }).setOrigin(0.5).setDepth(11);

    this.rightBtn = this.add.rectangle(300, btnY, btnSize, btnSize, 0x16213e)
      .setStrokeStyle(2, 0x0f3460)
      .setInteractive()
      .setDepth(10);
    this.add.text(300, btnY, '→', {
      fontSize: '28px', color: '#ffffff', fontFamily: 'Arial',
    }).setOrigin(0.5).setDepth(11);

    // Hold down support
    this.leftBtn.on('pointerdown', () => this.moveFalling(-1));
    this.rightBtn.on('pointerdown', () => this.moveFalling(1));

    // Repeat while held
    let holdTimer: Phaser.Time.TimerEvent | null = null;
    const startHold = (dir: number) => {
      this.moveFalling(dir);
      holdTimer = this.time.addEvent({
        delay: 80, callback: () => this.moveFalling(dir), loop: true,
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

  // ─── FALLING LETTER MECHANIC ─────────────────────────────

  private spawnFallingLetter(): void {
    if (this.gameOver || this.powerUpPending) return;

    // Pick random column
    this.fallingCol = Phaser.Math.Between(0, 7);
    this.fallingRow = 0;

    // Check if spawn position is blocked (game over)
    if (this.board.getTile(0, this.fallingCol) !== null) {
      // Try other columns
      let found = false;
      for (let c = 0; c < 8; c++) {
        if (this.board.getTile(0, c) === null) {
          this.fallingCol = c;
          found = true;
          break;
        }
      }
      if (!found) {
        this.triggerGameOver();
        return;
      }
    }

    const letter = this.spawner.spawn(this.fallingRow, this.fallingCol);

    // Create visual tile at top
    const { x, y } = LetterTile.gridToPixel(this.fallingRow, this.fallingCol);
    this.fallingTile = new LetterTile(this, letter);
    this.fallingTile.setAlpha(0.9);
    this.fallingTile.setDepth(5);

    // Start above the board
    this.fallingTile.setY(BOARD_OFFSET_Y + LetterTile.tileSize() / 2);
    this.fallingTile.setX(x);

    this.updateGhost();
  }

  private fallStep(): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending) return;

    const nextRow = this.fallingRow + 1;

    // Check if can fall further
    if (nextRow >= 10 || this.board.getTile(nextRow, this.fallingCol) !== null) {
      // Can't fall — lock or delay
      this.lockDelay++;
      if (this.lockDelay >= 3) {
        this.lockFallingTile();
      }
      return;
    }

    this.lockDelay = 0;
    this.fallingRow = nextRow;
    this.fallingTile.letterData.row = nextRow;
    const { y } = LetterTile.gridToPixel(nextRow, this.fallingCol);
    this.fallingTile.setY(y);
    this.updateGhost();
  }

  private moveFalling(direction: number): void {
    if (!this.fallingTile || this.gameOver || this.powerUpPending) return;

    const newCol = this.fallingCol + direction;
    if (newCol < 0 || newCol >= 8) return;

    // Check if target is free at current row
    if (this.board.getTile(this.fallingRow, newCol) !== null) return;

    this.fallingCol = newCol;
    this.fallingTile.letterData.col = newCol;
    const { x } = LetterTile.gridToPixel(this.fallingRow, newCol);
    this.fallingTile.setX(x);
    this.lockDelay = 0; // Reset lock delay on move
    this.updateGhost();
  }

  private updateGhost(): void {
    if (this.ghostTile) this.ghostTile.destroy();

    // Show a semi-transparent indicator where the tile will land
    let ghostRow = this.fallingRow;
    while (ghostRow + 1 < 10 && this.board.getTile(ghostRow + 1, this.fallingCol) === null) {
      ghostRow++;
    }

    if (ghostRow !== this.fallingRow) {
      const { x, y } = LetterTile.gridToPixel(ghostRow, this.fallingCol);
      this.ghostTile = this.add.rectangle(x, y, 44, 44, 0xffffff, 0.08)
        .setStrokeStyle(1, 0xffffff, 0.2)
        .setDepth(3);
    }
  }

  private lockFallingTile(): void {
    if (!this.fallingTile) return;

    const tile = this.fallingTile;
    const letter = tile.letterData;

    // Place on board
    letter.row = this.fallingRow;
    letter.col = this.fallingCol;

    if (!this.board.place(letter)) {
      // Should not happen, but safety
      this.triggerGameOver();
      return;
    }

    const key = `${this.fallingRow},${this.fallingCol}`;
    this.tileMap.set(key, tile);

    // Snap to exact position
    const { x, y } = LetterTile.gridToPixel(this.fallingRow, this.fallingCol);
    tile.setX(x);
    tile.setY(y);
    tile.setAlpha(1);
    tile.setDepth(0);

    // Lock animation
    this.tweens.add({
      targets: tile,
      scaleX: 1.1,
      scaleY: 1.1,
      duration: 50,
      yoyo: true,
    });

    this.fallingTile = null;
    this.fallingRow = 0;
    this.fallingCol = 3;
    if (this.ghostTile) { this.ghostTile.destroy(); this.ghostTile = null; }

    // Check game over after locking
    if (this.board.isFull()) {
      this.triggerGameOver();
      return;
    }

    // Spawn next letter
    this.time.delayedCall(200, () => this.spawnFallingLetter());
  }

  // ─── WORD FORMATION (DRAG) ──────────────────────────────

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.gameOver || this.powerUpPending) return;

    // Check if pointer is on the board area (not buttons)
    if (pointer.y < 80 || pointer.y > BOARD_OFFSET_Y + 10 * LetterTile.tileSize()) {
      return;
    }

    this.isDragging = true;
    this.selectedTiles = [];
    this.selectionPath.clearPath();

    const tile = this.getTileAtPointer(pointer);
    if (tile) {
      this.selectTile(tile);
    }
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    if (!this.isDragging || this.gameOver || this.powerUpPending) return;

    const tile = this.getTileAtPointer(pointer);
    if (!tile) return;

    const lastTile = this.selectedTiles[this.selectedTiles.length - 1];
    if (!lastTile) {
      this.selectTile(tile);
      return;
    }

    if (tile === lastTile) return;

    if (!this.board.areAdjacent(
      lastTile.letterData.row, lastTile.letterData.col,
      tile.letterData.row, tile.letterData.col
    )) return;

    // Backtracking
    const prevIndex = this.selectedTiles.indexOf(tile);
    if (prevIndex !== -1) {
      const toDeselect = this.selectedTiles.splice(prevIndex + 1);
      toDeselect.forEach(t => t.setHighlighted(false));
      this.updateSelectionPath();
      return;
    }

    this.selectTile(tile);
  }

  private onPointerUp(): void {
    if (!this.isDragging) return;
    this.isDragging = false;
    this.selectionPath.clearPath();

    if (this.selectedTiles.length < this.validator.getMinLength()) {
      this.clearSelection();
      return;
    }

    const word = this.selectedTiles.map(t => t.letterData.char).join('');

    if (!this.validator.isValid(word)) {
      this.selectedTiles.forEach(t => {
        this.tweens.add({
          targets: t, x: t.x - 5, duration: 50, yoyo: true, repeat: 2,
        });
      });
      this.clearSelection();
      return;
    }

    this.processValidWord();
  }

  // ─── WORD PROCESSING ─────────────────────────────────────

  private processValidWord(): void {
    const letters = this.selectedTiles.map(t => t.letterData);

    // Flash green
    this.selectedTiles.forEach(t => {
      this.tweens.add({
        targets: t, alpha: 0.4, duration: 80, yoyo: true, repeat: 1,
      });
    });

    // Score
    const result = this.scoring.score(letters, [], false);
    this.showFloatingScore(result.pointsAwarded);

    // Goal
    const goalReport = this.goalSystem.reportWord(letters, result.pointsAwarded, result.comboMultiplier);
    this.updateHUD();
    this.totalWordsFormed++;

    // Explode tiles
    const tilesToRemove = [...this.selectedTiles];
    this.clearSelection();

    Promise.all(tilesToRemove.map(t => t.explode())).then(() => {
      // Particles
      const center = tilesToRemove[Math.floor(tilesToRemove.length / 2)];
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const p = this.add.rectangle(center.x, center.y, 4, 4, 0xe94560);
        this.tweens.add({
          targets: p,
          x: center.x + Math.cos(angle) * 40,
          y: center.y + Math.sin(angle) * 40,
          alpha: 0, duration: 400,
          onComplete: () => p.destroy(),
        });
      }

      const removed = tilesToRemove.map(t => t.letterData);
      const moved = this.board.removeTiles(removed);

      tilesToRemove.forEach(t => {
        this.tileMap.delete(`${t.letterData.row},${t.letterData.col}`);
      });

      moved.forEach(l => {
        const tile = this.tileMap.get(`${l.row},${l.col}`);
        if (tile) tile.fallTo(l.row);
      });

      // Power-up trigger
      if (this.powerUpManager.shouldTrigger(this.totalWordsFormed)) {
        this.powerUpPending = true;
        this.powerUpManager.markTriggered(this.totalWordsFormed);
        this.fallTimer.paused = true;

        this.scene.launch('PowerUpScene', {
          choices: this.powerUpManager.getChoices(),
        });

        this.events.once('powerup-chosen', (powerUp: PowerUp) => {
          this.applyPowerUp(powerUp);
          this.powerUpPending = false;
          this.fallTimer.paused = false;

          // Spawn new letter after power-up
          if (!this.fallingTile) {
            this.spawnFallingLetter();
          }
        });
      }

      if (this.goalSystem.isComplete()) {
        if (this.round >= this.totalRounds) {
          this.triggerVictory();
        } else {
          this.time.delayedCall(800, () => this.nextRound());
        }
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

    if (powerUp.id === 'multiplier') {
      this.scoring.setPowerUpMultiplier(1.5);
    } else if (powerUp.id === 'slow-time') {
      const orig = this.fallInterval;
      this.fallInterval = orig * 2;
      this.fallTimer.reset({
        delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
      });
      this.time.delayedCall(15000, () => {
        this.fallInterval = orig;
        this.fallTimer.reset({
          delay: this.fallInterval, callback: this.fallStep, callbackScope: this, loop: true,
        });
      });
    } else if (powerUp.id === 'wide-dict') {
      this.validator.setMinLength(2);
    } else if (powerUp.id === 'premium-letters') {
      for (const [char, w] of Object.entries(state.letterWeights)) {
        this.spawner.adjustWeight(char, w);
      }
    }
  }

  // ─── HELPERS ─────────────────────────────────────────────

  private showFloatingScore(points: number): void {
    const last = this.selectedTiles[this.selectedTiles.length - 1];
    if (!last) return;
    const t = this.add.text(last.x, last.y - 10, `+${points}`, {
      fontSize: '20px', color: '#e94560', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 40, alpha: 0, duration: 800,
      onComplete: () => t.destroy(),
    });
  }

  private getTileAtPointer(pointer: Phaser.Input.Pointer): LetterTile | null {
    for (const [, tile] of this.tileMap) {
      if (tile.active && tile.getBounds().contains(pointer.x, pointer.y)) {
        return tile;
      }
    }
    // Also check falling tile
    if (this.fallingTile && this.fallingTile.active
      && this.fallingTile.getBounds().contains(pointer.x, pointer.y)) {
      return this.fallingTile;
    }
    return null;
  }

  private selectTile(tile: LetterTile): void {
    this.selectedTiles.push(tile);
    tile.setHighlighted(true);
    this.updateSelectionPath();
  }

  private updateSelectionPath(): void {
    this.selectionPath.drawPath(
      this.selectedTiles.map(t => ({ x: t.x, y: t.y }))
    );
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
    this.scene.restart({ round: this.round, score: this.scoring.getScore() });
  }

  private triggerGameOver(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.fallTimer.destroy();
    this.time.delayedCall(800, () => {
      this.scene.start('GameOverScene', {
        score: this.scoring.getScore(), round: this.round, won: false,
      });
    });
  }

  private triggerVictory(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.fallTimer.destroy();
    this.time.delayedCall(1000, () => {
      this.scene.start('GameOverScene', {
        score: this.scoring.getScore(), round: this.round, won: true,
      });
    });
  }

  // ─── UPDATE LOOP (keyboard) ──────────────────────────────

  update(): void {
    if (this.gameOver || this.powerUpPending || !this.fallingTile) return;

    if (this.cursors) {
      if (Phaser.Input.Keyboard.JustDown(this.cursors.left)) {
        this.moveFalling(-1);
      }
      if (Phaser.Input.Keyboard.JustDown(this.cursors.right)) {
        this.moveFalling(1);
      }
    }
  }
}
