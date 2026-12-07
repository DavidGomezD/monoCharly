import Phaser from 'phaser';
import { GRAVITY } from './constants';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { GameOverScene } from './scenes/GameOverScene';

// Configuración general del juego.
// Piensa en esto como el "App.tsx" de React: aquí se monta todo.
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,          // WebGL si se puede, si no Canvas
  parent: 'game',             // id del <div> en index.html
  width: 256 * 3,             // resolución arcade clásica 256x224, aquí escalada x3
  height: 224 * 3,            // = 768x672 = una cuadrícula de 24x21 celdas de 32 px
  backgroundColor: '#1d2b53',
  pixelArt: true,             // sin suavizado, para estilo retro
  physics: {
    default: 'arcade',        // físicas simples: cajas que chocan, gravedad
    arcade: {
      gravity: { x: 0, y: GRAVITY },
      debug: false            // ponlo en true para ver las cajas de colisión
    }
  },
  // La primera escena arranca sola: BootScene prepara las texturas y pasa al menú.
  scene: [BootScene, MenuScene, GameScene, GameOverScene]
};

new Phaser.Game(config);
