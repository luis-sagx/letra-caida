import Phaser from 'phaser';
import { GameScene } from './scenes/GameScene';
import { PowerUpScene } from './scenes/PowerUpScene';

// ── Parse mode from URL ──────────────────────────────────
const params = new URLSearchParams(window.location.search);
const mode = (params.get('mode') as 'auto' | 'manual') || 'auto';

// ── DOM refs ─────────────────────────────────────────────
const $score = document.getElementById('score')!;
const $combo = document.getElementById('combo')!;
const $round = document.getElementById('round')!;
const $goal = document.getElementById('goal')!;
const $modeBadge = document.getElementById('modeBadge')!;
const $pauseModal = document.getElementById('pauseModal')!;
const $btnLeft = document.getElementById('btnLeft')!;
const $btnRight = document.getElementById('btnRight')!;
const $btnPause = document.getElementById('btnPause')!;
const $btnResume = document.getElementById('btnResume')!;
const $btnQuit = document.getElementById('btnQuit')!;

// ── Mode badge ───────────────────────────────────────────
$modeBadge.textContent = mode === 'auto' ? 'AUTO' : 'MANUAL';
$modeBadge.className = 'mode-badge ' + mode;

// ── Load dictionary, then init Phaser ────────────────────
async function init() {
  const [dictArr, weights, goals] = await Promise.all([
    fetch('./src/data/dictionary_es.json').then(r => r.json()),
    fetch('./src/data/letterWeights.json').then(r => r.json()),
    fetch('./src/data/goals.json').then(r => r.json()),
  ]);

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.CANVAS,
    width: 416,
    height: 560,
    parent: 'game-board',
    backgroundColor: '#ffffff',
    roundPixels: true,
    banner: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 416,
      height: 560,
    },
    render: {
      pixelArt: false,
      antialias: true,
      roundPixels: true,
    },
    scene: [GameScene, PowerUpScene],
  };

  const game = new Phaser.Game(config);

  // Wait for scene to be ready, then pass data
  game.events.once('ready', () => {
    const scene = game.scene.getScene('GameScene') as GameScene;
    scene.initData({
      dictionary: new Set(dictArr),
      letterWeights: weights,
      goals,
      mode,
    });
    // Wire DOM → game
    wireControls(scene);
    // Wire game → DOM
    wireEvents(scene);
  });
}

// ── DOM → Game controls ──────────────────────────────────
function wireControls(scene: GameScene) {
  let holdTimer: ReturnType<typeof setInterval> | null = null;

  const startHold = (dir: number) => {
    scene.inputMove(dir);
    holdTimer = setInterval(() => scene.inputMove(dir), 70);
  };
  const stopHold = () => {
    if (holdTimer) { clearInterval(holdTimer); holdTimer = null; }
  };

  $btnLeft.addEventListener('pointerdown', () => startHold(-1));
  $btnLeft.addEventListener('pointerup', stopHold);
  $btnLeft.addEventListener('pointerleave', stopHold);
  $btnRight.addEventListener('pointerdown', () => startHold(1));
  $btnRight.addEventListener('pointerup', stopHold);
  $btnRight.addEventListener('pointerleave', stopHold);

  // Keyboard via scene's update loop already handles arrows/enter/space

  // Pause
  $btnPause.addEventListener('click', () => scene.togglePause());
  $btnResume.addEventListener('click', () => scene.resumeGame());
  $btnQuit.addEventListener('click', () => { window.location.href = '/'; });
}

// ── Game → DOM events ────────────────────────────────────
function wireEvents(scene: GameScene) {
  scene.events.on('hudUpdate', (data: {
    score: number; combo: number; round: number; totalRounds: number;
    goal: string; goalProgress: number; goalTarget: number;
  }) => {
    $score.textContent = String(data.score);
    $combo.textContent = data.combo > 1 ? `x${data.combo}` : '';
    $round.textContent = `R ${data.round}/${data.totalRounds}`;
    $goal.textContent = `${data.goal} ${data.goalProgress}/${data.goalTarget}`;
  });

  scene.events.on('pauseState', (paused: boolean) => {
    if (paused) {
      $pauseModal.classList.add('open');
    } else {
      $pauseModal.classList.remove('open');
    }
  });

  scene.events.on('gameOver', (data: { score: number; round: number; won: boolean }) => {
    const tag = data.won ? 'VICTORIA' : 'GAME OVER';
    const text = `[${tag}] LetraCaida — R ${data.round}/8 · ${data.score} pts`;

    // Save stats
    const saved = localStorage.getItem('letra-caida-stats');
    const stats = saved ? JSON.parse(saved) : { runs: 0, bestScore: 0, wordsDiscovered: 0 };
    stats.runs++;
    stats.bestScore = Math.max(stats.bestScore, data.score);
    localStorage.setItem('letra-caida-stats', JSON.stringify(stats));

    // Simple game over display
    setTimeout(() => {
      const msg = `${tag}\n\nRonda ${data.round}/8\n${data.score} puntos\n\n¿Jugar de nuevo?`;
      if (confirm(msg)) {
        window.location.reload();
      } else {
        window.location.href = '/';
      }
    }, 100);
  });
}

init();
