import Phaser from 'phaser';
import { FONT } from '../constants';
import { THEME } from '../theme';
import { isTouchConsole } from '../mobile/touchConsole';

// Lo que el HUD necesita para pintarse. Un objeto con nombre en vez de 5 números
// sueltos: igual que las "props" de un componente de React (no importa el orden
// y se lee qué es cada cosa).
export interface HudProps {
  score: number;
  highScore: number;
  lives: number;
  level: number;
  lap: number;
}

// HUD (Heads-Up Display) estilo arcade:
//   1UP 000120        HIGH SCORE 004500        STAGE 3
//   LIVES 🐵🐵🐵                       VUELTA 2  [ II PAUSA ]
// Es un "componente de presentación": no sabe de reglas del juego, solo recibe
// datos en update() y los pinta. Quien decide CUÁNDO actualizar es la escena.
export class Hud {
  static readonly DEPTH = 100;      // por encima de todo lo demás
  static readonly ICON_GAP = 20;    // separación entre caras de mono

  private readonly scene: Phaser.Scene;
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly highText: Phaser.GameObjects.Text;
  private readonly stageText: Phaser.GameObjects.Text;
  private readonly lapText: Phaser.GameObjects.Text;
  private readonly livesLabel: Phaser.GameObjects.Text;
  private readonly timeText: Phaser.GameObjects.Text;
  private readonly lifeIcons: Phaser.GameObjects.Image[] = [];

  // onPause: qué hacer al tocar el botón de pausa (lo decide la escena,
  // igual que pasarle un onClick a un componente de React)
  constructor(scene: Phaser.Scene, onPause?: () => void) {
    this.scene = scene;
    const { width } = scene.scale;
    const label = (x: number, y: number, color: string = THEME.colors.text) =>
      scene.add
        .text(x, y, '', { fontFamily: FONT, fontSize: '20px', color, stroke: '#000000', strokeThickness: 4 })
        .setDepth(Hud.DEPTH);

    // Línea 1
    this.scoreText = label(16, 8);
    this.highText = label(width / 2, 8, THEME.colors.accent).setOrigin(0.5, 0);
    this.stageText = label(width - 16, 8).setOrigin(1, 0);
    // Línea 2 (en celular el texto es más grande: la bajamos un poco)
    const row2 = isTouchConsole() ? 42 : 36;
    this.livesLabel = label(16, row2, THEME.colors.soft).setText('LIVES');
    this.timeText = label(width / 2, row2).setOrigin(0.5, 0);

    // Botón de pausa (también se pausa con P / ESC).
    // En móvil no hace falta: la consola ya tiene el botón + (PAUSA).
    let lapRight = width - 16;
    if (onPause && !isTouchConsole()) {
      const button = scene.add
        .text(width - 16, 36, '[ II PAUSA ]', {
          fontFamily: FONT, fontSize: '18px', color: THEME.colors.text,
          backgroundColor: '#00000088', padding: { x: 6, y: 2 }
        })
        .setOrigin(1, 0)
        .setDepth(Hud.DEPTH)
        .setInteractive({ useHandCursor: true });
      button.on('pointerover', () => button.setColor(THEME.colors.accent));
      button.on('pointerout', () => button.setColor(THEME.colors.text));
      button.on('pointerdown', onPause);
      lapRight = button.x - button.width - 16;
    }
    this.lapText = label(lapRight, row2, THEME.colors.danger).setOrigin(1, 0);
  }

  update({ score, highScore, lives, level, lap }: HudProps) {
    const pad = (n: number) => String(n).padStart(6, '0');
    this.scoreText.setText(`1UP ${pad(score)}`);
    this.highText.setText(`HIGH SCORE ${pad(Math.max(score, highScore))}`); // se actualiza en vivo si lo superas
    this.stageText.setText(`STAGE ${level}`);
    this.lapText.setText(lap > 1 ? `VUELTA ${lap}` : '');
    this.setLives(lives);
  }

  // Temporizador del nivel. Se actualiza aparte porque cambia cada segundo
  // (no hace falta repintar todo el HUD). En los últimos 10 s se pone rojo y late.
  setTime(seconds: number) {
    if (seconds <= 0) {
      this.timeText.setText('¡CORRE!').setColor(THEME.colors.danger);
      return;
    }
    const urgent = seconds <= 10;
    this.timeText.setText(`TIEMPO ${seconds}`).setColor(urgent ? THEME.colors.danger : THEME.colors.text);
    if (urgent) {
      this.scene.tweens.add({ targets: this.timeText, scale: 1.25, duration: 120, yoyo: true });
    }
  }

  // Nivel de jefe: sin temporizador
  clearTime() {
    this.timeText.setText('');
  }

  // Una cara de mono por vida. Las imágenes se crean cuando hacen falta y se
  // ocultan cuando sobran (no se destruyen y se vuelven a crear en cada cambio).
  private setLives(lives: number) {
    const startX = this.livesLabel.x + this.livesLabel.width + 14;
    while (this.lifeIcons.length < lives) {
      const i = this.lifeIcons.length;
      const icon = this.scene.add
        .image(startX + i * Hud.ICON_GAP, this.livesLabel.y + this.livesLabel.height / 2, 'life-icon')
        .setDepth(Hud.DEPTH);
      this.lifeIcons.push(icon);
    }
    this.lifeIcons.forEach((icon, i) => icon.setVisible(i < lives));
  }
}
