import { describe, it, expect } from 'vitest';
import { GoalSystem } from '../src/systems/GoalSystem';
import type { Letter, Goal } from '../src/types/game';

function letters(chars: string): Letter[] {
  return chars.split('').map((char, i) => ({ char, row: 0, col: i, points: 1 }));
}

describe('GoalSystem', () => {
  const allGoals: Goal[] = [
    { id: 'words-5', description: '3 palabras de 5+', type: 'word-count', target: 3, progress: 0, params: { minLength: 5 } },
    { id: 'use-ñ', description: 'Usá Ñ 2 veces', type: 'letter-use', target: 2, progress: 0, params: { letter: 'ñ' } },
    { id: 'combo-5', description: 'Combo de 5', type: 'combo', target: 5, progress: 0 },
    { id: 'score-500', description: '500 puntos', type: 'score', target: 500, progress: 0 },
  ];

  it('word-count goal progresses with long words', () => {
    const system = new GoalSystem([allGoals[0]]);
    expect(system.reportWord(letters('casas'), 10, 1).progressMade).toBe(true);
    expect(system.getCurrentGoal().progress).toBe(1);
    // Short word should NOT count
    expect(system.reportWord(letters('sol'), 10, 1).progressMade).toBe(false);
    expect(system.getCurrentGoal().progress).toBe(1);
  });

  it('letter-use goal detects specific letter', () => {
    const system = new GoalSystem([allGoals[1]]);
    expect(system.reportWord(letters('cañon'), 10, 1).progressMade).toBe(true);
    expect(system.reportWord(letters('casa'), 10, 1).progressMade).toBe(false);
  });

  it('score goal tracks cumulative score', () => {
    const system = new GoalSystem([allGoals[3]]);
    system.reportWord(letters('sol'), 200, 1);
    system.reportWord(letters('luna'), 200, 1);
    expect(system.getCurrentGoal().progress).toBe(400);
    const result = system.reportWord(letters('casas'), 150, 1);
    expect(result.goalCompleted).toBe(true);
  });

  it('isComplete when target reached', () => {
    const system = new GoalSystem([allGoals[0]]);
    system.reportWord(letters('casas'), 10, 1);
    system.reportWord(letters('perro'), 10, 1);
    system.reportWord(letters('gatos'), 10, 1);
    expect(system.isComplete()).toBe(true);
  });
});
