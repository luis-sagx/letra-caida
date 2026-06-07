import { describe, it, expect } from 'vitest';
import { PowerUpManager } from '../src/systems/PowerUpManager';
import type { GameState } from '../src/types/game';

function makeState(): GameState {
  return {
    board: [],
    stats: {
      score: 0, combo: 0, lastWordTime: 0,
      wordsFormed: [], round: 1, goalsCompleted: 0, activePowerUps: [],
    },
    currentGoal: { id: 't', description: 't', type: 'score', target: 100, progress: 0 },
    powerUpQueue: [],
    dictionary: new Set(),
    letterWeights: { a: 10, b: 5 },
  };
}

describe('PowerUpManager', () => {
  it('returns 3 unique choices', () => {
    const manager = new PowerUpManager();
    const choices = manager.getChoices();
    expect(choices.length).toBe(3);
    expect(new Set(choices.map(c => c.id)).size).toBe(3);
  });

  it('shouldTrigger at multiples of 3', () => {
    const manager = new PowerUpManager();
    expect(manager.shouldTrigger(3)).toBe(true);
    expect(manager.shouldTrigger(6)).toBe(true);
  });

  it('does not trigger at 1, 2, 4', () => {
    const manager = new PowerUpManager();
    expect(manager.shouldTrigger(1)).toBe(false);
    expect(manager.shouldTrigger(2)).toBe(false);
    expect(manager.shouldTrigger(4)).toBe(false);
  });

  it('applyPowerUp adds to active', () => {
    const manager = new PowerUpManager();
    const state = makeState();
    const powerUp = manager.getChoices()[0];
    manager.applyPowerUp(powerUp, state);
    if (!powerUp.permanent) {
      expect(state.stats.activePowerUps.length).toBeGreaterThanOrEqual(1);
    }
  });
});
