import { describe, it, expect, beforeEach } from 'vitest';
import { LetterSpawner } from '../src/systems/LetterSpawner';

const weights = {
  a: 12.5, b: 2.2, c: 4.5, e: 13.7, ñ: 0.3, z: 0.5,
};

describe('LetterSpawner', () => {
  let spawner: LetterSpawner;

  beforeEach(() => {
    spawner = new LetterSpawner(weights);
  });

  it('generates a letter with char, row, col, points', () => {
    const letter = spawner.spawn(0, 0);
    expect(letter.char.length).toBe(1);
    expect(letter.row).toBe(0);
    expect(letter.col).toBe(0);
    expect(letter.points).toBeGreaterThanOrEqual(1);
  });

  it('assigns 2 points to rare letters', () => {
    const letters = Array.from({ length: 500 }, () => spawner.spawn(0, 0));
    const rareChars = new Set(['ñ', 'z', 'x', 'w']);
    const rareLetters = letters.filter(l => rareChars.has(l.char));
    rareLetters.forEach(l => expect(l.points).toBe(2));
  });

  it('respects frequency weights', () => {
    const letters = Array.from({ length: 2000 }, () => spawner.spawn(0, 0));
    const countA = letters.filter(l => l.char === 'a').length;
    const countÑ = letters.filter(l => l.char === 'ñ').length;
    expect(countA).toBeGreaterThan(countÑ * 5);
  });

  it('adjustWeight changes distribution', () => {
    spawner.adjustWeight('a', 100);
    const letters = Array.from({ length: 100 }, () => spawner.spawn(0, 0));
    const countA = letters.filter(l => l.char === 'a').length;
    expect(countA).toBeGreaterThan(50);
  });
});
