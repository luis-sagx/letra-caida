import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x222222, 0.8);
    progressBox.fillRect(width / 2 - 160, height / 2 - 25, 320, 50);

    const progressBar = this.add.graphics();

    const loadingText = this.add.text(width / 2, height / 2 - 50, 'Cargando...', {
      fontSize: '20px', color: '#ffffff',
    }).setOrigin(0.5);

    this.load.on('progress', (value: number) => {
      progressBar.clear();
      progressBar.fillStyle(0xe94560, 1);
      progressBar.fillRect(width / 2 - 150, height / 2 - 15, 300 * value, 30);
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
    });

    this.load.json('dictionary', 'src/data/dictionary_es.json');
    this.load.json('letterWeights', 'src/data/letterWeights.json');
    this.load.json('goals', 'src/data/goals.json');
  }

  create(): void {
    const dictArray: string[] = this.cache.json.get('dictionary');
    const weights: Record<string, number> = this.cache.json.get('letterWeights');
    const goals = this.cache.json.get('goals');

    this.registry.set('dictionary', new Set(dictArray));
    this.registry.set('letterWeights', weights);
    this.registry.set('goals', goals);

    this.scene.start('MenuScene');
  }
}
