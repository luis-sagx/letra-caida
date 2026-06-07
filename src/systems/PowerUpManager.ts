import type { GameState, PowerUp } from '../types/game';

const POWER_UPS: PowerUp[] = [
  {
    id: 'premium-letters',
    name: 'Letras Premium',
    description: 'Vocales con tilde aparecen +30%',
    permanent: true,
    apply: (state: GameState) => {
      const vowels = ['a', 'e', 'i', 'o', 'u'];
      for (const v of vowels) {
        const current = state.letterWeights[v] || 0;
        state.letterWeights[v] = current * 1.3;
      }
    },
  },
  {
    id: 'destroyer',
    name: 'Destructor',
    description: 'Eliminá 2 letras del tablero',
    permanent: false,
    uses: 2,
    apply: (_state: GameState) => {
      // Uses decremented by scene when triggered
    },
  },
  {
    id: 'slow-time',
    name: 'Tiempo Lento',
    description: '15s con caída más lenta',
    permanent: false,
    duration: 15,
    apply: (_state: GameState) => {
      // Duration tracked by scene timer
    },
  },
  {
    id: 'multiplier',
    name: 'Multiplicador Fijo',
    description: '×1.5 permanente al puntaje',
    permanent: true,
    apply: (state: GameState) => {
      state.stats.activePowerUps.push({
        id: 'multiplier',
        name: 'Multiplicador Fijo',
        description: '×1.5 permanente',
        permanent: true,
        apply: () => {},
      });
    },
  },
  {
    id: 'wide-dict',
    name: 'Diccionario Ampliado',
    description: 'Palabras de 2 letras aceptadas',
    permanent: true,
    apply: (_state: GameState) => {
      // WordValidator.setMinLength(2) called by scene
    },
  },
];

export class PowerUpManager {
  private lastTriggerAt = 0;

  getChoices(): PowerUp[] {
    const shuffled = [...POWER_UPS].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 3);
  }

  shouldTrigger(totalWordsFormed: number): boolean {
    return totalWordsFormed > 0 && totalWordsFormed % 3 === 0 && totalWordsFormed !== this.lastTriggerAt;
  }

  markTriggered(totalWordsFormed: number): void {
    this.lastTriggerAt = totalWordsFormed;
  }

  applyPowerUp(powerUp: PowerUp, state: GameState): void {
    const copy = { ...powerUp };
    copy.apply(state);
    if (!powerUp.permanent) {
      state.stats.activePowerUps.push(copy);
    }
  }
}
