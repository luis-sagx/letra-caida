import Phaser from 'phaser';

export class SelectionPath extends Phaser.GameObjects.Graphics {
  public lineColor = 0xf59e0b;

  constructor(scene: Phaser.Scene) {
    super(scene);
    scene.add.existing(this);
  }

  drawPath(points: { x: number; y: number }[]): void {
    this.clear();
    if (points.length < 2) return;
    this.lineStyle(5, this.lineColor, 0.8);
    this.beginPath();
    this.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.lineTo(points[i].x, points[i].y);
    }
    this.strokePath();
    this.fillStyle(this.lineColor, 1);
    for (const p of points) {
      this.fillCircle(p.x, p.y, 4);
    }
  }

  clearPath(): void {
    this.clear();
  }
}
