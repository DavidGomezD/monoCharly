import Phaser from 'phaser';
import { FONT, REG } from '../constants';
import { getHighScore, saveHighScore } from '../utils/highScore';

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  create() {
    const { width, height } = this.scale;
    const score = (this.registry.get(REG.SCORE) as number) ?? 0;
    const isRecord = saveHighScore(score);

    this.add
      .text(width / 2, height * 0.3, 'GAME OVER', {
        fontFamily: FONT,
        fontSize: '64px',
        color: '#ff004d',
        stroke: '#000000',
        strokeThickness: 6
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.48, `PUNTAJE: ${score}`, {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#ffffff'
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.56, isRecord ? '¡NUEVO RÉCORD!' : `RÉCORD: ${getHighScore()}`, {
        fontFamily: FONT,
        fontSize: '22px',
        color: isRecord ? '#ffec27' : '#ff77a8'
      })
      .setOrigin(0.5);

    const press = this.add
      .text(width / 2, height * 0.75, 'ENTER para volver al menú', {
        fontFamily: FONT,
        fontSize: '22px',
        color: '#ffccaa'
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: press, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    // Pequeña espera para que no se salte la pantalla si traías ENTER presionado
    this.time.delayedCall(600, () => {
      this.input.keyboard!.once('keydown-ENTER', () => this.scene.start('MenuScene'));
    });
  }
}
