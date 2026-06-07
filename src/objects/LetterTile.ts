import Phaser from 'phaser';
import type { Letter } from '../types/game';

const TILE_SIZE = 44;
const TILE_GAP = 2;
export const BOARD_OFFSET_X = 24;
export const BOARD_OFFSET_Y = 44;
export const BOARD_COLS = 8;
export const BOARD_ROWS = 10;

// Vibrant color palette — each tile gets a random one
const PALETTE = [
  { bg: 0xfef3c7, border: 0xf59e0b, text: 0x92400e },
  { bg: 0xdbeafe, border: 0x3b82f6, text: 0x1e40af },
  { bg: 0xfce7f3, border: 0xec4899, text: 0x9d174d },
  { bg: 0xd1fae5, border: 0x10b981, text: 0x065f46 },
  { bg: 0xe0e7ff, border: 0x6366f1, text: 0x3730a3 },
  { bg: 0xffedd5, border: 0xf97316, text: 0x9a3412 },
  { bg: 0xf3e8ff, border: 0x8b5cf6, text: 0x5b21b6 },
  { bg: 0xfee2e2, border: 0xef4444, text: 0x991b1b },
  { bg: 0xf0fdf4, border: 0x22c55e, text: 0x166534 },
  { bg: 0xfdf2f8, border: 0xd946ef, text: 0x86198f },
];

let colorIndex = 0;

function randomColor(): typeof PALETTE[number] {
  // Cycle through palette for visual variety
  const color = PALETTE[colorIndex % PALETTE.length];
  colorIndex++;
  return color;
}

export class LetterTile extends Phaser.GameObjects.Container {
  public letterData: Letter;
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.Text;
  private highlight: Phaser.GameObjects.Rectangle;
  private colors: typeof PALETTE[number];

  static tileSize(): number {
    return TILE_SIZE + TILE_GAP;
  }

  static gridToPixel(row: number, col: number): { x: number; y: number } {
    return {
      x: BOARD_OFFSET_X + col * LetterTile.tileSize() + LetterTile.tileSize() / 2,
      y: BOARD_OFFSET_Y + row * LetterTile.tileSize() + LetterTile.tileSize() / 2,
    };
  }

  constructor(scene: Phaser.Scene, letter: Letter) {
    const { x, y } = LetterTile.gridToPixel(letter.row, letter.col);
    super(scene, x, y);

    this.letterData = letter;
    this.colors = randomColor();

    // Tile background
    this.bg = scene.add.rectangle(0, 0, TILE_SIZE - 2, TILE_SIZE - 2, this.colors.bg)
      .setStrokeStyle(2, this.colors.border);
    this.add(this.bg);

    // Highlight ring
    this.highlight = scene.add.rectangle(0, 0, TILE_SIZE + 2, TILE_SIZE + 2)
      .setStrokeStyle(3, 0xf59e0b)
      .setFillStyle(0xfef3c7, 0.25)
      .setVisible(false);
    this.add(this.highlight);

    // Letter — monospace for crisp rendering
    const displayChar = letter.char === 'ñ' ? 'ñ' : letter.char.toUpperCase();
    this.text = scene.add.text(0, -1, displayChar, {
      fontSize: '22px',
      color: '#' + this.colors.text.toString(16).padStart(6, '0'),
      fontFamily: '"Courier New", "Liberation Mono", monospace',
      fontStyle: 'bold',
    }).setOrigin(0.5);
    this.add(this.text);

    this.setSize(TILE_SIZE, TILE_SIZE);
    this.setInteractive();

    scene.add.existing(this);
  }

  setHighlighted(on: boolean): void {
    this.highlight.setVisible(on);
    if (on) {
      this.bg.setStrokeStyle(3, 0xf59e0b);
    } else {
      this.bg.setStrokeStyle(2, this.colors.border);
    }
  }

  fallTo(newRow: number, duration = 200): Promise<void> {
    const { y } = LetterTile.gridToPixel(newRow, this.letterData.col);
    this.letterData.row = newRow;
    return new Promise(resolve => {
      this.scene.tweens.add({
        targets: this, y, duration,
        ease: 'Bounce.easeOut',
        onComplete: () => resolve(),
      });
    });
  }

  explode(): Promise<void> {
    return new Promise(resolve => {
      this.scene.tweens.add({
        targets: this,
        scaleX: 0, scaleY: 0, alpha: 0,
        duration: 200,
        ease: 'Power2',
        onComplete: () => { this.destroy(); resolve(); },
      });
    });
  }
}
