import type { Letter, BoardCell } from '../types/game';

export class Board {
  private grid: BoardCell[][];
  readonly cols: number;
  readonly rows: number;

  constructor(cols = 8, rows = 10) {
    this.cols = cols;
    this.rows = rows;
    this.grid = Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => null)
    );
  }

  getState(): BoardCell[][] {
    return this.grid;
  }

  getTile(row: number, col: number): Letter | null {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return null;
    return this.grid[row][col];
  }

  place(letter: Letter): boolean {
    if (this.grid[letter.row][letter.col] !== null) return false;
    this.grid[letter.row][letter.col] = { ...letter };
    return true;
  }

  findFirstEmptyRow(col: number): number {
    for (let r = this.rows - 1; r >= 0; r--) {
      if (this.grid[r][col] === null) return r;
    }
    return -1;
  }

  isFull(): boolean {
    for (let c = 0; c < this.cols; c++) {
      if (this.grid[0][c] !== null) return true;
    }
    return false;
  }

  /** Removes tiles and drops the rest down by gravity. Returns the exact
   * from→to moves (by position, not by char) so callers can reposition the
   * matching visual sprite without ambiguity when columns hold duplicate letters. */
  removeTiles(toRemove: Letter[]): Array<{ fromRow: number; toRow: number; col: number }> {
    const moved: Array<{ fromRow: number; toRow: number; col: number }> = [];

    for (const tile of toRemove) {
      this.grid[tile.row][tile.col] = null;
    }

    for (let c = 0; c < this.cols; c++) {
      for (let r = this.rows - 1; r >= 0; r--) {
        if (this.grid[r][c] !== null) {
          let lowest = r;
          while (lowest + 1 < this.rows && this.grid[lowest + 1][c] === null) {
            lowest++;
          }
          if (lowest !== r) {
            const tile = this.grid[r][c]!;
            this.grid[r][c] = null;
            tile.row = lowest;
            this.grid[lowest][c] = tile;
            moved.push({ fromRow: r, toRow: lowest, col: c });
          }
        }
      }
    }

    return moved;
  }

  areAdjacent(r1: number, c1: number, r2: number, c2: number): boolean {
    const dr = Math.abs(r1 - r2);
    const dc = Math.abs(c1 - c2);
    return dr <= 1 && dc <= 1 && (dr + dc > 0);
  }
}
