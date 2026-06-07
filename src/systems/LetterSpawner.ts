import type { Letter } from '../types/game';

const RARE_LETTERS = new Set(['ñ', 'z', 'x', 'w']);

export class LetterSpawner {
  private weights: Map<string, number>;
  private chars: string[];
  private totalWeight: number;

  constructor(initialWeights: Record<string, number>) {
    this.weights = new Map(Object.entries(initialWeights));
    this.chars = Array.from(this.weights.keys());
    this.totalWeight = this.computeTotal();
  }

  private computeTotal(): number {
    let sum = 0;
    for (const w of this.weights.values()) sum += w;
    return sum;
  }

  private pickChar(): string {
    let r = Math.random() * this.totalWeight;
    for (const char of this.chars) {
      r -= this.weights.get(char)!;
      if (r <= 0) return char;
    }
    return this.chars[this.chars.length - 1];
  }

  spawn(row: number, col: number): Letter {
    const char = this.pickChar();
    const points = RARE_LETTERS.has(char) ? 2 : 1;
    return { char, row, col, points };
  }

  adjustWeight(char: string, newWeight: number): void {
    this.weights.set(char, newWeight);
    this.totalWeight = this.computeTotal();
  }

  getWeights(): Record<string, number> {
    return Object.fromEntries(this.weights);
  }
}
