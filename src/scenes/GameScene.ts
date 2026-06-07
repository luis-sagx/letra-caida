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
const SPAWN_INTERVAL_BASE = 4000;
const SPAWN_INTERVAL_MIN = 1500;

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

  private spawnTimer!: Phaser.Time.TimerEvent;
  private spawnInterval = SPAWN_INTERVAL_BASE;

  private round = 1;
  private totalRounds = 8;
  private goalText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;

  private powerUpPending = false;
  private gameOver = false;
  private totalWordsFormed = 0;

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

    this.createHUD();

    this.spawnInterval = Math.max(
      SPAWN_INTERVAL_BASE - (this.round - 1) * 300,
      SPAWN_INTERVAL_MIN
    );

    this.spawnTimer = this.time.addEvent({
      delay: this.spawnInterval,
      callback: this.spawnLetter,
      callbackScope: this,
      loop: true,
    });

    // Speed up mid-round
    this.time.addEvent({
      delay: 15000,
      callback: () => {
        this.spawnInterval = Math.max(this.spawnInterval - 200, 1000);
        this.spawnTimer.reset({
          delay: this.spawnInterval,
          callback: this.spawnLetter,
          callbackScope: this,
          loop: true,
        });
      },
      loop: true,
    });

    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerup', this.onPointerUp, this);

    this.spawnLetter();
  }

  private createHUD(): void {
    const style = { fontSize: '14px', color: '#a0a0b0', fontFamily: 'Arial' };

    this.scoreText = this.add.text(10, 10, 'Puntos: 0', style).setDepth(10);
    this.comboText = this.add.text(10, 28, '', style).setDepth(10);
    this.roundText = this.add.text(290, 10, `Ronda ${this.round}/${this.totalRounds}`, style).setDepth(10);
    this.goalText = this.add.text(10, 50, '', {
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

  private spawnLetter(): void {
    if (this.gameOver || this.powerUpPending) return;

    const col = Phaser.Math.Between(0, 7);
    const row = this.board.findFirstEmptyRow(col);

    if (row === -1 || this.board.isFull()) {
      this.triggerGameOver();
      return;
    }

    const letter = this.spawner.spawn(row, col);
    this.board.place(letter);

    const tile = new LetterTile(this, letter);
    const key = `${row},${col}`;
    this.tileMap.set(key, tile);

    // Animate falling from above
    const startY = BOARD_OFFSET_Y - LetterTile.tileSize();
    tile.setY(startY);
    this.tweens.add({
      targets: tile,
      y: LetterTile.gridToPixel(row, col).y,
      duration: 300,
      ease: 'Bounce.easeOut',
    });
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.gameOver || this.powerUpPending) return;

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

    // Backtracking: if tile already selected, deselect after it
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
      // Shake feedback
      this.selectedTiles.forEach(t => {
        this.tweens.add({
          targets: t, x: t.x - 5, duration: 50, yoyo: true, repeat: 3,
        });
      });
      this.clearSelection();
      return;
    }

    this.processValidWord();
  }

  private processValidWord(): void {
    const letters = this.selectedTiles.map(t => t.letterData);
    const word = letters.map(l => l.char).join('');

    // Flash green
    this.selectedTiles.forEach(t => {
      this.tweens.add({
        targets: t, alpha: 0.5, duration: 80, yoyo: true, repeat: 1,
      });
    });

    // Score
    const result = this.scoring.score(letters, [], false);
    this.showFloatingScore(result.pointsAwarded);

    // Goal progress
    const goalReport = this.goalSystem.reportWord(letters, result.pointsAwarded, result.comboMultiplier);
    this.updateHUD();

    // Track word count
    this.totalWordsFormed++;

    // Remove tiles with animation
    const tilesToRemove = [...this.selectedTiles];
    this.clearSelection();

    Promise.all(tilesToRemove.map(t => t.explode())).then(() => {
      // Particles
      const centerTile = tilesToRemove[Math.floor(tilesToRemove.length / 2)];
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const particle = this.add.rectangle(centerTile.x, centerTile.y, 4, 4, 0xe94560);
        this.tweens.add({
          targets: particle,
          x: centerTile.x + Math.cos(angle) * 40,
          y: centerTile.y + Math.sin(angle) * 40,
          alpha: 0,
          duration: 400,
          onComplete: () => particle.destroy(),
        });
      }

      // Remove from board and tileMap
      const lettersToRemove = tilesToRemove.map(t => t.letterData);
      const moved = this.board.removeTiles(lettersToRemove);

      tilesToRemove.forEach(t => {
        const key = `${t.letterData.row},${t.letterData.col}`;
        this.tileMap.delete(key);
      });

      // Animate falling tiles
      moved.forEach(l => {
        const key = `${l.row},${l.col}`;
        const tile = this.tileMap.get(key);
        if (tile) tile.fallTo(l.row);
      });

      // Check power-up trigger
      if (this.powerUpManager.shouldTrigger(this.totalWordsFormed)) {
        this.powerUpPending = true;
        this.powerUpManager.markTriggered(this.totalWordsFormed);
        this.spawnTimer.paused = true;

        this.scene.launch('PowerUpScene', {
          choices: this.powerUpManager.getChoices(),
        });

        this.events.once('powerup-chosen', (powerUp: PowerUp) => {
          this.applyPowerUp(powerUp);
          this.powerUpPending = false;
          this.spawnTimer.paused = false;

          // Spawn a letter immediately to keep flow
          this.spawnLetter();
        });
      }

      // Check goal completion
      if (this.goalSystem.isComplete()) {
        if (this.round >= this.totalRounds) {
          this.triggerVictory();
        } else {
          this.time.delayedCall(800, () => this.nextRound());
        }
      }
    });
  }

  private applyPowerUp(powerUp: PowerUp): void {
    const state = {
      board: this.board.getState(),
      stats: {
        score: this.scoring.getScore(),
        combo: this.scoring.getCombo(),
        lastWordTime: Date.now(),
        wordsFormed: [],
        round: this.round,
        goalsCompleted: 0,
        activePowerUps: [],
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
      const origInterval = this.spawnInterval;
      this.spawnInterval = origInterval * 2;
      this.spawnTimer.reset({
        delay: this.spawnInterval,
        callback: this.spawnLetter,
        callbackScope: this,
        loop: true,
      });
      this.time.delayedCall(15000, () => {
        this.spawnInterval = origInterval;
        this.spawnTimer.reset({
          delay: this.spawnInterval,
          callback: this.spawnLetter,
          callbackScope: this,
          loop: true,
        });
      });
    } else if (powerUp.id === 'wide-dict') {
      this.validator.setMinLength(2);
    } else if (powerUp.id === 'premium-letters') {
      for (const [char, weight] of Object.entries(state.letterWeights)) {
        this.spawner.adjustWeight(char, weight);
      }
    }
  }

  private showFloatingScore(points: number): void {
    const lastTile = this.selectedTiles[this.selectedTiles.length - 1];
    if (!lastTile) return;

    const text = this.add.text(lastTile.x, lastTile.y, `+${points}`, {
      fontSize: '20px', color: '#e94560', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(20);

    this.tweens.add({
      targets: text,
      y: text.y - 40,
      alpha: 0,
      duration: 800,
      ease: 'Power2',
      onComplete: () => text.destroy(),
    });
  }

  private getTileAtPointer(pointer: Phaser.Input.Pointer): LetterTile | null {
    for (const [, tile] of this.tileMap) {
      if (tile.active && tile.getBounds().contains(pointer.x, pointer.y)) {
        return tile;
      }
    }
    return null;
  }

  private selectTile(tile: LetterTile): void {
    this.selectedTiles.push(tile);
    tile.setHighlighted(true);
    this.updateSelectionPath();
  }

  private updateSelectionPath(): void {
    const points = this.selectedTiles.map(t => ({ x: t.x, y: t.y }));
    this.selectionPath.drawPath(points);
  }

  private clearSelection(): void {
    this.selectedTiles.forEach(t => t.setHighlighted(false));
    this.selectedTiles = [];
    this.selectionPath.clearPath();
  }

  private nextRound(): void {
    this.round++;
    this.goalSystem.nextGoal();
    this.spawnTimer.destroy();

    this.scene.restart({
      round: this.round,
      score: this.scoring.getScore(),
    });
  }

  private triggerGameOver(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.spawnTimer.destroy();

    this.time.delayedCall(800, () => {
      this.scene.start('GameOverScene', {
        score: this.scoring.getScore(),
        round: this.round,
        won: false,
      });
    });
  }

  private triggerVictory(): void {
    if (this.gameOver) return;
    this.gameOver = true;
    this.spawnTimer.destroy();

    this.time.delayedCall(1000, () => {
      this.scene.start('GameOverScene', {
        score: this.scoring.getScore(),
        round: this.round,
        won: true,
      });
    });
  }
}
