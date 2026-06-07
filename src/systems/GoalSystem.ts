import type { Goal, Letter } from '../types/game';

export interface GoalReport {
  progressMade: boolean;
  goalCompleted: boolean;
  goal: Goal;
}

export class GoalSystem {
  private goals: Goal[];
  private currentIndex: number;
  private scoreAccumulator: number;

  constructor(goalDefs: Goal[]) {
    this.goals = goalDefs.map(g => ({ ...g, progress: 0 }));
    this.currentIndex = Math.floor(Math.random() * this.goals.length);
    this.scoreAccumulator = 0;
  }

  getCurrentGoal(): Goal {
    return this.goals[this.currentIndex];
  }

  reportWord(word: Letter[], pointsAwarded: number, combo: number): GoalReport {
    const goal = this.getCurrentGoal();
    let progressMade = false;

    switch (goal.type) {
      case 'word-count': {
        const minLength = (goal.params?.minLength as number) || 3;
        if (word.length >= minLength) {
          goal.progress++;
          progressMade = true;
        }
        break;
      }
      case 'letter-use': {
        const targetLetter = goal.params?.letter as string;
        if (word.some(l => l.char === targetLetter)) {
          goal.progress++;
          progressMade = true;
        }
        break;
      }
      case 'combo': {
        goal.progress = Math.max(goal.progress, combo);
        progressMade = combo > 0;
        break;
      }
      case 'score': {
        this.scoreAccumulator += pointsAwarded;
        goal.progress = this.scoreAccumulator;
        progressMade = pointsAwarded > 0;
        break;
      }
    }

    const goalCompleted = goal.progress >= goal.target;
    return { progressMade, goalCompleted, goal };
  }

  isComplete(): boolean {
    return this.getCurrentGoal().progress >= this.getCurrentGoal().target;
  }

  nextGoal(): void {
    const available = this.goals.filter((_, i) => i !== this.currentIndex);
    const picked = available[Math.floor(Math.random() * available.length)];
    this.currentIndex = this.goals.indexOf(picked);
    this.goals[this.currentIndex].progress = 0;
    this.scoreAccumulator = 0;
  }
}
