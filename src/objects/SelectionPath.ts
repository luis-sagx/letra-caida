import Phaser from 'phaser';

export class SelectionPath extends Phaser.GameObjects.Graphics {
  constructor(scene: Phaser.Scene) {
    super(scene);
    scene.add.existing(this);
  }

  drawPath(points: { x: number; y: number }[]): void {
    this.clear();
    if (points.length < 2) return;
    this.lineStyle(4, 0xe94560, 0.8);
    this.beginPath();
    this.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.lineTo(points[i].x, points[i].y);
    }
    this.strokePath();
    this.fillStyle(0xe94560, 1);
    for (const p of points) {
      this.fillCircle(p.x, p.y, 3);
    }
  }

  clearPath(): void {
    this.clear();
  }
}
