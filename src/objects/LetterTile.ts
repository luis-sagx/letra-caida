import Phaser from 'phaser';
import type { Letter } from '../types/game';

const TILE_SIZE = 44;
const TILE_GAP = 2;
const BOARD_OFFSET_X = 24;
const BOARD_OFFSET_Y = 80;

export class LetterTile extends Phaser.GameObjects.Container {
  public letterData: Letter;
  private bg: Phaser.GameObjects.Rectangle;
  private text: Phaser.GameObjects.Text;
  private highlight: Phaser.GameObjects.Rectangle;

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

    this.bg = scene.add.rectangle(0, 0, TILE_SIZE, TILE_SIZE, 0x16213e)
      .setStrokeStyle(2, 0x0f3460);
    this.add(this.bg);

    this.highlight = scene.add.rectangle(0, 0, TILE_SIZE + 4, TILE_SIZE + 4)
      .setStrokeStyle(3, 0xe94560)
      .setFillStyle(0xe94560, 0.2)
      .setVisible(false);
    this.add(this.highlight);

    const displayChar = letter.char === 'ñ' ? 'ñ' : letter.char.toUpperCase();
    this.text = scene.add.text(0, 0, displayChar, {
      fontSize: '22px',
      color: '#ffffff',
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
      this.bg.setFillStyle(0x1a1a4e);
    } else {
      this.bg.setFillStyle(0x16213e);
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
