import Phaser from 'phaser';
import { FONT, REG, START_LIVES } from '../constants';
import { THEME } from '../theme';
import { addBackdrop } from '../ui/backdrop';
import { getHighScore } from '../utils/highScore';
import { controlsSummary } from '../input/controls';

// Pantalla de inicio: título + "Presiona ENTER".
// Todos los textos vienen de theme.ts.
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    const { width, height } = this.scale;
    const c = THEME.colors;
    addBackdrop(this);

    this.add
      .text(width / 2, height * 0.26, THEME.title, {
        fontFamily: FONT,
        fontSize: '72px',
        color: c.soft,
        stroke: '#3a1d0a',
        strokeThickness: 10
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.26 + 64, THEME.subtitle, {
        fontFamily: FONT,
        fontSize: '22px',
        color: c.text
      })
      .setOrigin(0.5);

    // El protagonista y un perro de cada raza, como "elenco"
    const castY = height * 0.5;
    this.add.image(width / 2 - 150, castY, 'monkey').setScale(2);
    THEME.dogs.forEach((dog, i) => {
      this.add.image(width / 2 + 10 + i * 80, castY + 8, `dog-${dog.id}`).setScale(1.6).setFlipX(true);
    });

    const press = this.add
      .text(width / 2, height * 0.68, THEME.texts.pressStart, {
        fontFamily: FONT,
        fontSize: '28px',
        color: c.accent
      })
      .setOrigin(0.5);

    // Parpadeo del texto con un tween infinito
    this.tweens.add({ targets: press, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    this.add
      .text(width / 2, height * 0.8, controlsSummary(), { // refleja los controles configurados
        fontFamily: FONT,
        fontSize: '18px',
        color: c.text
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.88, `HIGH SCORE ${String(getHighScore()).padStart(6, '0')}`, {
        fontFamily: FONT,
        fontSize: '20px',
        color: c.danger
      })
      .setOrigin(0.5);

    // once: escucha la tecla UNA sola vez (evita arrancar dos veces).
    // La espera evita que un ENTER que venía presionado desde Game Over arranque solo.
    this.time.delayedCall(300, () => {
      this.input.keyboard!.once('keydown-ENTER', () => this.startGame());
    });
  }

  private startGame() {
    // El registry es un "store" global del juego (como un Context de React):
    // los datos sobreviven al cambiar o reiniciar escenas.
    this.registry.set(REG.SCORE, 0);
    this.registry.set(REG.LIVES, START_LIVES);
    this.registry.set(REG.LEVEL, 1);
    this.scene.start('GameScene');
  }
}
