import Phaser from 'phaser';
import { PAD, PadButtons } from '../input/gamepad';
import { FONT, REG } from '../constants';
import { THEME } from '../theme';
import { addBackdrop } from '../ui/backdrop';
import { getHighScore, saveHighScore } from '../utils/highScore';

export class GameOverScene extends Phaser.Scene {
  private pad!: PadButtons;
  private padReady = false;

  constructor() {
    super('GameOverScene');
  }

  create() {
    this.pad = new PadButtons(this);
    this.padReady = false;
    const { width, height } = this.scale;
    const c = THEME.colors;
    const t = THEME.texts;
    const score = (this.registry.get(REG.SCORE) as number) ?? 0;
    const isRecord = saveHighScore(score);
    addBackdrop(this, 0.7);

    this.add
      .text(width / 2, height * 0.26, t.gameOver, {
        fontFamily: FONT,
        fontSize: '72px',
        color: c.danger,
        stroke: '#000000',
        strokeThickness: 8
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.37, t.gameOverSub, {
        fontFamily: FONT,
        fontSize: '22px',
        color: c.soft
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.5, `${t.score}: ${score}`, {
        fontFamily: FONT,
        fontSize: '30px',
        color: c.text
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height * 0.58, isRecord ? t.newRecord : `${t.record}: ${getHighScore()}`, {
        fontFamily: FONT,
        fontSize: '24px',
        color: isRecord ? c.accent : c.soft
      })
      .setOrigin(0.5);

    const press = this.add
      .text(width / 2, height * 0.76, t.backToMenu, {
        fontFamily: FONT,
        fontSize: '24px',
        color: c.accent
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: press, alpha: 0.2, duration: 500, yoyo: true, repeat: -1 });

    // Pequeña espera para que no se salte la pantalla si traías ENTER presionado
    this.time.delayedCall(600, () => {
      this.input.keyboard!.once('keydown-ENTER', () => this.toScores());
      this.padReady = true;
    });
  }

  // Control: A o START para volver al menú
  update() {
    this.pad.update();
    if (this.padReady && (this.pad.justPressed(PAD.A) || this.pad.justPressed(PAD.START))) {
      this.padReady = false;
      this.toScores();
    }
  }

  // Siguiente: el TOP 10 (si el puntaje entra, ahí se escribe el nombre)
  private toScores() {
    if (!this.scene.isActive()) return;
    this.scene.start('ScoresScene', {
      score: (this.registry.get(REG.SCORE) as number) ?? 0,
      level: (this.registry.get(REG.LEVEL) as number) ?? 1
    });
  }
}
