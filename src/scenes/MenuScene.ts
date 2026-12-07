import Phaser from 'phaser';
import { FONT, REG, START_LIVES } from '../constants';
import { getHighScore } from '../utils/highScore';

// Pantalla de inicio: título + "Presiona ENTER".
export class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    const { width, height } = this.scale;

    this.add
      .text(width / 2, height * 0.3, 'BOLAS DE NIEVE', {
        fontFamily: FONT,
        fontSize: '56px',
        color: '#c2e6ff',
        stroke: '#29adff',
        strokeThickness: 6
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.3 + 60, 'práctica con Phaser', {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#ffccaa'
      })
      .setOrigin(0.5);

    const press = this.add
      .text(width / 2, height * 0.6, 'Presiona ENTER para jugar', {
        fontFamily: FONT,
        fontSize: '26px',
        color: '#ffec27'
      })
      .setOrigin(0.5);

    // Parpadeo del texto con un tween infinito
    this.tweens.add({ targets: press, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    this.add
      .text(width / 2, height * 0.75, 'Flechas: mover   Arriba: saltar   Z: disparar', {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.85, `RÉCORD: ${getHighScore()}`, {
        fontFamily: FONT,
        fontSize: '18px',
        color: '#ff77a8'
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
