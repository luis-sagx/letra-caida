import type { Letter } from '../types/game';

const RARE_LETTERS = new Set(['ñ', 'z', 'x', 'w']);
const MAX_COMBO = 3.0;
const COMBO_WINDOW_MS = 3000;
const COMBO_INCREMENT = 0.5;

export interface ScoreResult {
  baseScore: number;
  comboMultiplier: number;
  powerUpMultiplier: number;
  rareMultiplier: number;
  lengthMultiplier: number;
  pointsAwarded: number;
}

export class ScoringSystem {
  private totalScore = 0;
  private currentCombo = 1.0;
  private lastWordTime = 0;
  private powerUpMultiplier = 1.0;

  score(word: Letter[], _activePowerUps: unknown[], _wideDict: boolean): ScoreResult {
    const now = Date.now();

    if (this.lastWordTime > 0 && (now - this.lastWordTime) < COMBO_WINDOW_MS) {
      this.currentCombo = Math.min(this.currentCombo + COMBO_INCREMENT, MAX_COMBO);
    } else {
      this.currentCombo = 1.0;
    }
    this.lastWordTime = now;

    const length = word.length;
    const baseScore = length * 10;

    const rareCount = word.filter(l => RARE_LETTERS.has(l.char)).length;
    const rareMultiplier = Math.pow(2, rareCount);

    const lengthMultiplier = length >= 6 ? 1.5 : 1.0;

    const pointsAwarded = Math.round(
      baseScore * rareMultiplier * lengthMultiplier * this.currentCombo * this.powerUpMultiplier
    );

    this.totalScore += pointsAwarded;

    return {
      baseScore,
      comboMultiplier: this.currentCombo,
      powerUpMultiplier: this.powerUpMultiplier,
      rareMultiplier,
      lengthMultiplier,
      pointsAwarded,
    };
  }

  setPowerUpMultiplier(mult: number): void {
    this.powerUpMultiplier = mult;
  }

  getScore(): number {
    return this.totalScore;
  }

  getCombo(): number {
    return this.currentCombo;
  }

  reset(): void {
    this.totalScore = 0;
    this.currentCombo = 1.0;
    this.lastWordTime = 0;
    this.powerUpMultiplier = 1.0;
  }
}
