import Phaser from 'phaser';
import type { Letter } from '../types/game';

const TILE_SIZE = 44;
const TILE_GAP = 2;
const BOARD_OFFSET_X = 24;
const BOARD_OFFSET_Y = 80;

// Vibrant color per vowel/consonant group
function tileColor(char: string): { bg: number; border: number; text: number } {
  const vowels = 'aeiouáéíóú';
  const rare = 'ñzxw';
  const strong = 'jqky';

  if (vowels.includes(char.toLowerCase())) {
    return { bg: 0xfef3c7, border: 0xf59e0b, text: 0x92400e };   // amber/warm
  }
  if (rare.includes(char.toLowerCase())) {
    return { bg: 0xfce7f3, border: 0xec4899, text: 0x9d174d };   // pink
  }
  if (strong.includes(char.toLowerCase())) {
    return { bg: 0xe0e7ff, border: 0x6366f1, text: 0x3730a3 };   // indigo
  }
  return { bg: 0xf1f5f9, border: 0x94a3b8, text: 0x334155 };      // slate
}

export class LetterTile extends Phaser.GameObjects.Container {
  public letterData: Letter;
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.Text;
  private highlight: Phaser.GameObjects.Rectangle;
  private letterColor: { bg: number; border: number; text: number };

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
    this.letterColor = tileColor(letter.char);

    // Rounded tile background
    this.bg = scene.add.rectangle(0, 0, TILE_SIZE - 2, TILE_SIZE - 2, this.letterColor.bg)
      .setStrokeStyle(2, this.letterColor.border);
    this.add(this.bg);

    // Highlight ring (hidden by default)
    this.highlight = scene.add.rectangle(0, 0, TILE_SIZE + 4, TILE_SIZE + 4)
      .setStrokeStyle(3, 0xf59e0b)
      .setFillStyle(0xfef3c7, 0.3)
      .setVisible(false);
    this.add(this.highlight);

    // Letter text
    const displayChar = letter.char === 'ñ' ? 'ñ' : letter.char.toUpperCase();
    this.text = scene.add.text(0, 0, displayChar, {
      fontSize: '22px',
      color: '#' + this.letterColor.text.toString(16).padStart(6, '0'),
      fontFamily: 'Arial, sans-serif',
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
      this.bg.setFillStyle(0xfef3c7);
      this.bg.setStrokeStyle(3, 0xf59e0b);
    } else {
      this.bg.setFillStyle(this.letterColor.bg);
      this.bg.setStrokeStyle(2, this.letterColor.border);
    }
  }

  fallTo(newRow: number, duration = 200): Promise<void> {
    const { y } = LetterTile.gridToPixel(newRow, this.letterData.col);
    this.letterData.row = newRow;
    return new Promise(resolve => {
      this.scene.tweens.add({
        targets: this,
        y,
        duration,
        ease: 'Bounce.easeOut',
        onComplete: () => resolve(),
      });
    });
  }

  explode(): Promise<void> {
    return new Promise(resolve => {
      this.scene.tweens.add({
        targets: this,
        scaleX: 0,
        scaleY: 0,
        alpha: 0,
        duration: 200,
        ease: 'Power2',
        onComplete: () => {
          this.destroy();
          resolve();
        },
      });
    });
  }
}
