import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, GRAVITY } from './constants';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { IntroScene } from './scenes/IntroScene';
import { GameScene } from './scenes/GameScene';
import { EndingScene } from './scenes/EndingScene';
import { GameOverScene } from './scenes/GameOverScene';
import { ScoresScene } from './scenes/ScoresScene';
import { PauseScene } from './scenes/PauseScene';
import { isTouchConsole, mountTouchConsole } from './mobile/touchConsole';
import { enlargeTextForTouch } from './mobile/touchText';
// Fuentes pixel (ver FONT / FONT_TITLE en constants.ts). Vite copia los archivos
// de la fuente al build, así que no dependen de internet.
import '@fontsource/pixelify-sans/400.css';
import '@fontsource/pixelify-sans/700.css';
import '@fontsource/press-start-2p/400.css';

// Celular / tableta: armar la consola retro ANTES de crear el juego,
// para que Phaser se monte ya dentro de su pantalla.
const touch = isTouchConsole();
if (touch) {
  mountTouchConsole();
  enlargeTextForTouch(); // en celular el texto se ve chico: lo agrandamos
}

// Configuración general del juego.
// Piensa en esto como el "App.tsx" de React: aquí se monta todo.
const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,          // WebGL si se puede, si no Canvas
  parent: 'game',             // id del <div> en index.html
  backgroundColor: '#0f1633',
  pixelArt: true,             // sin suavizado, para estilo retro
  input: { gamepad: true },   // soporte para control (Xbox, PlayStation, genérico)
  // Resolución interna 1152x648 (384x216 lógicos x3, 16:9).
  // FIT la escala para que quepa en la ventana sin deformarse (como
  // object-fit: contain en CSS) y CENTER_BOTH la centra. El juego "piensa"
  // siempre en 1152x648 aunque se vea más grande o más chico.
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_WIDTH,
    height: GAME_HEIGHT
  },
  physics: {
    default: 'arcade',        // físicas simples: cajas que chocan, gravedad
    arcade: {
      gravity: { x: 0, y: GRAVITY },
      debug: false            // ponlo en true para ver las cajas de colisión
    }
  },
  // La primera escena arranca sola: BootScene prepara el arte y pasa al menú.
  // PauseScene va al final para dibujarse ENCIMA de GameScene.
  scene: [BootScene, MenuScene, IntroScene, GameScene, EndingScene, GameOverScene, ScoresScene, PauseScene]
};

// Phaser dibuja el texto en un canvas UNA vez: si la fuente aún no se descargó,
// el texto sale con la fuente de respaldo y se queda así. Por eso esperamos a que
// las fuentes estén listas antes de crear el juego (tarda milisegundos).
async function loadFonts() {
  try {
    await Promise.all([
      document.fonts.load('16px "Pixelify Sans"'),
      document.fonts.load('bold 16px "Pixelify Sans"'),
      document.fonts.load('16px "Press Start 2P"')
    ]);
  } catch {
    // si algo falla, el juego arranca igual con la fuente de respaldo
  }
}

loadFonts().then(() => {
  const game = new Phaser.Game(config);
});
