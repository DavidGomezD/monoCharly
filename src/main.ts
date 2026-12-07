import Phaser from 'phaser';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';

// Configuración general del juego.
// Piensa en esto como el "App.tsx" de React: aquí se monta todo.
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,          // WebGL si se puede, si no Canvas
  parent: 'game',             // id del <div> en index.html
  width: 256 * 3,             // Snow Bros original: 256x224, aquí escalado x3
  height: 224 * 3,
  backgroundColor: '#1d2b53',
  pixelArt: true,             // sin suavizado, para estilo retro
  physics: {
    default: 'arcade',        // físicas simples: cajas que chocan, gravedad
    arcade: {
      gravity: { x: 0, y: 1200 },
      debug: false            // ponlo en true para ver las cajas de colisión
    }
  },
  scene: [MenuScene, GameScene, GameOverScene] // la primera arranca sola
};

new Phaser.Game(config);
