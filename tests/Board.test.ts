import { describe, it, expect, beforeEach } from 'vitest';
import { Board } from '../src/systems/Board';
import type { Letter } from '../src/types/game';

describe('Board', () => {
  let board: Board;

  beforeEach(() => {
    board = new Board(8, 10);
  });

  it('creates empty board with correct dimensions', () => {
    const state = board.getState();
    expect(state.length).toBe(10);
    expect(state[0].length).toBe(8);
    expect(state[0][0]).toBeNull();
  });

  it('places a letter at a position', () => {
    const letter: Letter = { char: 'a', row: 5, col: 3, points: 1 };
    board.place(letter);
    expect(board.getState()[5][3]).toEqual(letter);
  });

  it('rejects placement on occupied cell', () => {
    board.place({ char: 'a', row: 5, col: 3, points: 1 });
    expect(board.place({ char: 'b', row: 5, col: 3, points: 1 })).toBe(false);
  });

  it('finds first empty row', () => {
    for (let r = 0; r < 9; r++) {
      board.place({ char: 'x', row: r, col: 0, points: 1 });
    }
    expect(board.findFirstEmptyRow(0)).toBe(9);
  });

  it('returns -1 when column is full', () => {
    for (let r = 0; r < 10; r++) {
      board.place({ char: 'x', row: r, col: 0, points: 1 });
    }
    expect(board.findFirstEmptyRow(0)).toBe(-1);
  });

  it('isFull when top row occupied', () => {
    board.place({ char: 'x', row: 0, col: 0, points: 1 });
    expect(board.isFull()).toBe(true);
  });

  it('isFull false when all column tops empty', () => {
    for (let c = 0; c < 8; c++) {
      board.place({ char: 'x', row: 9, col: c, points: 1 });
    }
    expect(board.isFull()).toBe(false);
  });

  it('detects horizontal adjacency', () => {
    expect(board.areAdjacent(5, 2, 5, 3)).toBe(true);
    expect(board.areAdjacent(5, 2, 5, 4)).toBe(false);
  });

  it('detects vertical adjacency', () => {
    expect(board.areAdjacent(5, 2, 6, 2)).toBe(true);
    expect(board.areAdjacent(5, 2, 7, 2)).toBe(false);
  });

  it('detects diagonal adjacency', () => {
    expect(board.areAdjacent(5, 2, 6, 3)).toBe(true);
    expect(board.areAdjacent(4, 1, 5, 2)).toBe(true);
  });

  it('returns null for out-of-bounds', () => {
    expect(board.getTile(-1, 0)).toBeNull();
    expect(board.getTile(0, 8)).toBeNull();
  });
});
