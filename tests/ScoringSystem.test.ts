import { describe, it, expect, beforeEach } from 'vitest';
import { ScoringSystem } from '../src/systems/ScoringSystem';
import type { Letter } from '../src/types/game';

function letters(chars: string): Letter[] {
  const rare = new Set(['ñ', 'z', 'x', 'w']);
  return chars.split('').map((char, i) => ({
    char, row: 0, col: i, points: rare.has(char) ? 2 : 1,
  }));
}

describe('ScoringSystem', () => {
  let scoring: ScoringSystem;

  beforeEach(() => {
    scoring = new ScoringSystem();
  });

  it('base score = length × 10', () => {
    const result = scoring.score(letters('casa'), [], false);
    expect(result.pointsAwarded).toBe(40);
    expect(result.comboMultiplier).toBe(1);
  });

  it('applies ×2 for rare letter in word', () => {
    const result = scoring.score(letters('cañon'), [], false);
    expect(result.pointsAwarded).toBe(100); // 5×10=50 ×2 =100
  });

  it('applies 50% bonus for 6+ letter words', () => {
    const result = scoring.score(letters('abcdef'), [], false);
    expect(result.pointsAwarded).toBe(90); // 6×10=60 ×1.5=90
  });

  it('combo multiplies consecutive fast words', () => {
    scoring.score(letters('sol'), [], false);
    const result = scoring.score(letters('luna'), [], false);
    expect(result.comboMultiplier).toBe(1.5);
    expect(result.pointsAwarded).toBe(60); // 4×10=40 ×1.5=60
  });

  it('combo caps at ×3.0', () => {
    for (let i = 0; i < 10; i++) {
      scoring.score(letters('sol'), [], false);
    }
    const result = scoring.score(letters('luna'), [], false);
    expect(result.comboMultiplier).toBe(3.0);
  });

  it('power-up multiplier stacks', () => {
    scoring.score(letters('sol'), [], false);
    scoring.setPowerUpMultiplier(1.5);
    const result = scoring.score(letters('luna'), [], false);
    expect(result.pointsAwarded).toBe(90); // 40 × 1.5(combo) × 1.5(powerup) = 90
  });

  it('reset clears score', () => {
    scoring.score(letters('casa'), [], false);
    scoring.reset();
    expect(scoring.getScore()).toBe(0);
  });
});
