import type { Letter } from '../types/game';

const RARE_LETTERS = new Set(['ñ', 'z', 'x', 'w']);
const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

export class LetterSpawner {
  private weights: Map<string, number>;
  private chars: string[];
  private totalWeight: number;
  private vowelStreak = 0;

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
    // Anti vowel streak: max 2 vowels in a row → force consonant, weighted
    if (this.vowelStreak >= 2) {
      const consonants = this.chars.filter(c => !VOWELS.has(c));
      // Weighted pick among consonants
      let totalConsonantWeight = 0;
      for (const c of consonants) totalConsonantWeight += this.weights.get(c)!;
      let r = Math.random() * totalConsonantWeight;
      for (const c of consonants) {
        r -= this.weights.get(c)!;
        if (r <= 0) return c;
      }
      return consonants[consonants.length - 1];
    }

    let r = Math.random() * this.totalWeight;
    for (const char of this.chars) {
      r -= this.weights.get(char)!;
      if (r <= 0) return char;
    }
    return this.chars[this.chars.length - 1];
  }

  spawn(row: number, col: number): Letter {
    const char = this.pickChar();
    if (VOWELS.has(char)) {
      this.vowelStreak++;
    } else {
      this.vowelStreak = 0;
    }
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
