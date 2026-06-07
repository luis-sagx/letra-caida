export interface Letter {
  char: string;
  row: number;
  col: number;
  points: number;
}

export type BoardCell = Letter | null;

export interface PowerUp {
  id: string;
  name: string;
  description: string;
  permanent: boolean;
  duration?: number;
  uses?: number;
  apply: (state: GameState) => void;
  remove?: (state: GameState) => void;
}

export interface Goal {
  id: string;
  description: string;
  type: 'word-count' | 'letter-use' | 'score' | 'combo';
  target: number;
  progress: number;
  params?: Record<string, unknown>;
}

export interface RunStats {
  score: number;
  combo: number;
  lastWordTime: number;
  wordsFormed: string[];
  round: number;
  goalsCompleted: number;
  activePowerUps: PowerUp[];
}

export interface GameState {
  board: BoardCell[][];
  stats: RunStats;
  currentGoal: Goal;
  powerUpQueue: PowerUp[];
  dictionary: Set<string>;
  letterWeights: Record<string, number>;
}
