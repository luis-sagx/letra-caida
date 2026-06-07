import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    const w = this.cameras.main.width;
    const h = this.cameras.main.height;

    const box = this.add.graphics();
    box.fillStyle(0xe2e8f0, 0.8);
    box.fillRoundedRect(w / 2 - 160, h / 2 - 25, 320, 50, 8);

    const bar = this.add.graphics();
    const txt = this.add.text(w / 2, h / 2 - 50, 'Cargando...', {
      fontSize: '18px', color: '#6366f1', fontFamily: 'Arial', fontStyle: 'bold',
    }).setOrigin(0.5);

    this.load.on('progress', (v: number) => {
      bar.clear();
      bar.fillStyle(0x6366f1, 1);
      bar.fillRoundedRect(w / 2 - 150, h / 2 - 15, 300 * v, 30, 4);
    });

    this.load.on('complete', () => { box.destroy(); bar.destroy(); txt.destroy(); });

    this.load.json('dictionary', 'src/data/dictionary_es.json');
    this.load.json('letterWeights', 'src/data/letterWeights.json');
    this.load.json('goals', 'src/data/goals.json');
  }

  create(): void {
    const dict: string[] = this.cache.json.get('dictionary');
    this.registry.set('dictionary', new Set(dict));
    this.registry.set('letterWeights', this.cache.json.get('letterWeights'));
    this.registry.set('goals', this.cache.json.get('goals'));
    this.scene.start('MenuScene');
  }
}
