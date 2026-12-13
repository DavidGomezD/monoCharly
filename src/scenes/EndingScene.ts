import Phaser from 'phaser';
import { PAD, PadButtons } from '../input/gamepad';
import { animKey } from '../assets';
import { FONT, REG } from '../constants';
import { THEME } from '../theme';
import { playIfExists } from '../objects/spriteUtils';
import { playSfx } from '../systems/sfx';
import { addAlleyBackground } from '../art/alleyBackground';
import { playMusic, setMusicLevel, stopMusic } from '../systems/music';
import { saveHighScore } from '../utils/highScore';
import { BUMPER_POS, CHARLY_SEAT, CutsceneScene, FLOOR_Y } from './CutsceneScene';

// FINAL: después de vencer al dóberman.
//
//   1. El dóberman se levanta mareado y ordena la retirada; la pandilla huye.
//   2. Charly recoge su defensa y se la vuelve a poner al carro.
//   3. Se sube, sube la música a todo volumen y se va.
//   4. Pantalla de FIN: puntos, récord, y seguir jugando (vuelta 2) o ir al menú.
//
// Es el espejo de IntroScene: mismo carro, misma música, la historia cerrada.
// ENTER / ESC / espacio / clic durante la escena: salta directo a la pantalla de FIN.

const CAR_X = 300;          // el carro sigue donde lo dejaron (sin defensa)
const BUMPER_X = 720;       // la defensa quedó tirada en el piso
const BOSS = 'boss-doberman';

export class EndingScene extends CutsceneScene {
  private skipped = false;
  private finalShown = false;
  private doberman!: Phaser.GameObjects.Sprite;
  private gang: Phaser.GameObjects.Sprite[] = [];
  private skipText!: Phaser.GameObjects.Text;
  private pad!: PadButtons;
  private leaving = false;

  constructor() {
    super('EndingScene');
  }

  create() {
    const { width } = this.scale;
    this.skipped = false;
    this.finalShown = false;
    this.leaving = false;
    this.pad = new PadButtons(this);

    addAlleyBackground(this);
    // Sin tabla de piso: los personajes se paran en la banqueta del fondo (igual que en el juego)
    stopMusic(this); // silencio después de la pelea; la música regresa con el carro

    this.setupStage();

    this.skipText = this.add
      .text(width - 16, 16, THEME.texts.ending.skip, { fontFamily: FONT, fontSize: '16px', color: THEME.colors.soft })
      .setOrigin(1, 0)
      .setDepth(100);

    // ENTER / ESC / espacio / clic: en la historia, saltar; en la pantalla de FIN, elegir
    const onEnter = () => (this.finalShown ? this.continueGame() : this.skip());
    const onEsc = () => (this.finalShown ? this.toMenu() : this.skip());
    const kb = this.input.keyboard!;
    kb.on('keydown-ENTER', onEnter);
    kb.on('keydown-SPACE', onEnter);
    kb.on('keydown-ESC', onEsc);
    this.input.on('pointerdown', onEnter);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      kb.off('keydown-ENTER', onEnter);
      kb.off('keydown-SPACE', onEnter);
      kb.off('keydown-ESC', onEsc);
      this.input.off('pointerdown', onEnter);
    });

    this.cameras.main.fadeIn(500);
    void this.play();
  }

  // ======================= ESCENARIO INICIAL =======================

  // Así quedó el callejón: carro chueco sin defensa, la defensa tirada,
  // Charly parado, el dóberman en el piso y la pandilla asustada.
  private setupStage() {
    this.buildCar(CAR_X);
    this.car.setAngle(-2);

    // La defensa sale del carro y queda tirada en el piso
    this.car.remove(this.bumper);
    this.add.existing(this.bumper);
    this.bumper.setPosition(BUMPER_X, FLOOR_Y - 6).setAngle(90).setDepth(12);

    // Charly fuera del carro, mirando a los perros
    this.car.remove(this.charly);
    this.add.existing(this.charly);
    this.charly.setPosition(500, FLOOR_Y).setDepth(15);

    // El dóberman derrotado (cuadro 9 = acostado) y la pandilla mirándolo
    this.doberman = this.add.sprite(880, FLOOR_Y, BOSS).setOrigin(0.5, 1).setFlipX(true).setDepth(12);
    this.setPose(this.doberman, 9);
    this.gang = ['terrier', 'chihuahua', 'bulldog'].map((breed, i) =>
      this.add.sprite(980 + i * 60, FLOOR_Y, `dog-${breed}`).setOrigin(0.5, 1).setFlipX(true).setDepth(11)
    );
  }

  // ======================= LA HISTORIA =======================

  private async play() {
    const t = THEME.texts.ending;
    await this.wait(900);
    if (this.skipped) return;

    // 1. El jefe se levanta mareado y ordena la retirada
    this.setPose(this.doberman, 7); // mareado, sentado
    await this.tween({ targets: this.doberman, angle: { from: -6, to: 6 }, duration: 180, yoyo: true, repeat: 2 });
    await this.say(this.doberman, t.doberman);
    if (this.skipped) return;

    // 2. Charly les grita y la pandilla huye corriendo hacia la derecha
    await this.say(this.charly, t.charly1);
    if (this.skipped) return;
    await this.runAway();
    if (this.skipped) return;

    // 3. Charly va por su defensa...
    await this.walkCharlyTo(BUMPER_X - 26, 1300);
    playSfx(this, 'sfx-jump');
    this.charly.setFlipX(true);
    // ...la levanta sobre su cabeza
    await this.tween({ targets: this.bumper, x: this.charly.x, y: FLOOR_Y - this.charly.height - 6, angle: 0, duration: 400, ease: 'Back.easeOut' });
    await this.say(this.charly, t.charly2);
    if (this.skipped) return;

    // ...y la lleva al carro (la defensa lo sigue mientras camina)
    const frontX = CAR_X + BUMPER_POS.x;
    await this.walkCharlyTo(frontX + 40, 1500, () => this.bumper.setX(this.charly.x));
    this.charly.setFlipX(true);
    await this.tween({ targets: this.bumper, x: frontX, y: FLOOR_Y + BUMPER_POS.y, duration: 350, ease: 'Quad.easeIn' });
    // ¡Clac! De vuelta al carro, que se endereza
    this.bumper.setPosition(BUMPER_POS.x, BUMPER_POS.y);
    this.car.add(this.bumper);
    playSfx(this, 'sfx-kick');
    this.cameras.main.shake(150, 0.006);
    this.sparkle(frontX, FLOOR_Y - 20);
    await this.tween({ targets: this.car, angle: 0, duration: 300, ease: 'Back.easeOut' });
    await this.say(this.charly, t.charly3);
    if (this.skipped) return;

    // 4. Se sube al carro de un brinco
    await this.charlyJumpsIn();
    if (this.skipped) return;

    // 5. ¡Música a todo volumen y se va!
    playMusic(this);
    setMusicLevel(this, 2.5);
    this.startCarParty();
    await this.wait(1600);
    if (this.skipped) return;
    await this.driveCarTo(this.scale.width + 200, 2600, 'Quad.easeIn');
    if (this.skipped) return;

    this.showFinal();
  }

  private async runAway() {
    playSfx(this, 'sfx-bounce');
    const runners = [this.doberman, ...this.gang];
    for (const dog of runners) {
      dog.setFlipX(false); // dan la media vuelta
      dog.setAngle(0);
    }
    playIfExists(this.doberman, animKey(BOSS, 'run'));
    for (const dog of this.gang) {
      playIfExists(dog, animKey(dog.texture.key, 'walk'));
      dog.anims.timeScale = 2.5; // ¡patitas para qué las quiero!
    }
    await Promise.all(
      runners.map((dog, i) =>
        this.wait(i * 120).then(() => this.tween({ targets: dog, x: this.scale.width + 120, duration: 1300, ease: 'Quad.easeIn' }))
      )
    );
  }

  private async walkCharlyTo(x: number, duration: number, onUpdate?: () => void) {
    this.charly.setFlipX(x < this.charly.x);
    playIfExists(this.charly, animKey('monkey', 'walk'));
    await this.tween({ targets: this.charly, x, duration, onUpdate });
    this.charly.anims.stop();
    this.charly.setFrame(0);
  }

  private async charlyJumpsIn() {
    const seatX = CAR_X + CHARLY_SEAT.x;
    const seatY = FLOOR_Y + CHARLY_SEAT.y;
    this.charly.setFlipX(true);
    playIfExists(this.charly, animKey('monkey', 'jump'));
    playSfx(this, 'sfx-jump');
    await Promise.all([
      this.tween({ targets: this.charly, x: seatX, duration: 600 }),
      this.tween({ targets: this.charly, y: seatY - 110, duration: 300, ease: 'Quad.easeOut' })
        .then(() => this.tween({ targets: this.charly, y: seatY, duration: 300, ease: 'Quad.easeIn' }))
    ]);
    // Adentro: vuelve a ser parte del carro, detrás de la carrocería
    this.charly.anims.stop();
    this.charly.setFrame(0).setFlipX(false);
    this.car.remove(this.charly);
    this.charly.setPosition(CHARLY_SEAT.x, CHARLY_SEAT.y);
    this.car.addAt(this.charly, 0);
  }

  // Destellos al poner la defensa
  private sparkle(x: number, y: number) {
    for (let i = 0; i < 6; i++) {
      const star = this.add
        .text(x, y, '✦', { fontFamily: FONT, fontSize: '20px', color: '#fff2a8', stroke: '#000000', strokeThickness: 3 })
        .setOrigin(0.5)
        .setDepth(30);
      const angle = (i / 6) * Math.PI * 2;
      this.tweens.add({
        targets: star,
        x: x + Math.cos(angle) * 40,
        y: y + Math.sin(angle) * 40,
        alpha: 0,
        duration: 600,
        onComplete: () => star.destroy()
      });
    }
  }

  // Si un sprite es la figura provisional (sin hoja de sprites), no tiene ese cuadro
  private setPose(sprite: Phaser.GameObjects.Sprite, frame: number) {
    if (sprite.texture.has(String(frame))) sprite.setFrame(frame);
  }

  // ======================= PANTALLA DE FIN =======================

  private skip() {
    if (this.skipped || this.finalShown) return;
    this.skipped = true;
    this.tweens.killAll();
    this.showFinal();
  }

  private showFinal() {
    if (this.finalShown) return;
    this.finalShown = true;
    this.skipText.setVisible(false);
    playMusic(this);
    setMusicLevel(this, 1);

    const { width, height } = this.scale;
    const t = THEME.texts.ending;
    const score = this.registry.get(REG.SCORE) as number;
    const isRecord = saveHighScore(score);

    this.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0, 0).setDepth(90);
    const text = (y: number, value: string, size: number, color: string) =>
      this.add
        .text(width / 2, y, value, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: 6, align: 'center' })
        .setOrigin(0.5)
        .setDepth(91);

    const title = text(height * 0.28, t.end, 96, THEME.colors.accent).setScale(0.2);
    this.tweens.add({ targets: title, scale: 1, duration: 450, ease: 'Back.easeOut' });
    text(height * 0.42, t.thanks, 30, THEME.colors.text);
    text(height * 0.54, `${t.score} ${String(score).padStart(6, '0')}`, 28, THEME.colors.text);
    if (isRecord) {
      const rec = text(height * 0.62, t.record, 26, THEME.colors.danger);
      this.tweens.add({ targets: rec, scale: 1.12, duration: 400, yoyo: true, repeat: -1 });
    }
    const again = text(height * 0.76, t.again, 22, THEME.colors.accent);
    this.tweens.add({ targets: again, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 });
    text(height * 0.84, t.menu, 18, THEME.colors.soft);
  }

  // Control: A o START = seguir / saltar · B = menú / saltar
  update() {
    this.pad.update();
    if (this.pad.justPressed(PAD.A) || this.pad.justPressed(PAD.START)) {
      if (this.finalShown) this.continueGame();
      else this.skip();
    } else if (this.pad.justPressed(PAD.B)) {
      if (this.finalShown) this.toMenu();
      else this.skip();
    }
  }

  // Seguir jugando: GameScene ya tiene el siguiente nivel en el registry (vuelta 2)
  private continueGame() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('GameScene'));
  }

  private toMenu() {
    if (this.leaving) return;
    this.leaving = true;
    stopMusic(this);
    // Terminar aquí cierra la partida: pasa por el TOP 10
    this.scene.start('ScoresScene', {
      score: (this.registry.get(REG.SCORE) as number) ?? 0,
      level: ((this.registry.get(REG.LEVEL) as number) ?? 2) - 1 // el nivel que acaba de terminar (el jefe)
    });
  }
}
