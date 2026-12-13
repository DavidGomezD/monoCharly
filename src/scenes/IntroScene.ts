import Phaser from 'phaser';
import { PAD, PadButtons } from '../input/gamepad';
import { animKey } from '../assets';
import { FONT } from '../constants';
import { THEME } from '../theme';
import { playIfExists } from '../objects/spriteUtils';
import { playSfx } from '../systems/sfx';
import { addAlleyBackground } from '../art/alleyBackground';
import { playMusic, setMusicLevel, stopMusic } from '../systems/music';
import { CutsceneScene, FLOOR_Y } from './CutsceneScene';

// INTRODUCCIÓN: la historia de por qué Charly pelea contra los perros.
//
//   1. Charly llega en su carrito azul con la música a todo volumen.
//   2. El terrier le reclama; Charly lo ignora.
//   3. Llegan los otros perros y le arrancan la defensa al carro.
//   4. Charly se baja... ¡A PELEAR!  (empieza GameScene)
//
// Es una "cinemática" (cutscene): no hay física ni controles, solo animaciones
// en orden. Se escribe con async/await: cada paso espera a que termine el anterior,
// como una secuencia de llamadas a una API. Los helpers wait() y tween() convierten
// los temporizadores y animaciones de Phaser en Promises.
//
// Se puede saltar en cualquier momento con ENTER, ESC, espacio o un clic.
// Los diálogos están en theme.ts (THEME.texts.intro).

const CAR_STOP_X = 360;     // dónde se estaciona el carro

// El carro, los diálogos y los ayudantes wait()/tween() viven en CutsceneScene
// (los comparte con EndingScene).
export class IntroScene extends CutsceneScene {
  private finished = false;
  private dogs: Phaser.GameObjects.Sprite[] = [];
  private pad!: PadButtons;

  constructor() {
    super('IntroScene');
  }

  create() {
    const { width } = this.scale;
    this.finished = false;
    this.dogs = [];
    this.pad = new PadButtons(this);

    // Escenario: el callejón y el piso
    addAlleyBackground(this);
    // Sin tabla de piso: los personajes se paran en la banqueta del fondo (igual que en el juego)

    this.buildCar(-140);
    this.buildDogs();

    // Aviso para saltar
    this.add
      .text(width - 16, 16, THEME.texts.intro.skip, { fontFamily: FONT, fontSize: '16px', color: THEME.colors.soft })
      .setOrigin(1, 0)
      .setDepth(100);

    // Saltar la introducción
    const skip = () => this.finish();
    this.input.keyboard!.on('keydown-ENTER', skip);
    this.input.keyboard!.on('keydown-ESC', skip);
    this.input.keyboard!.on('keydown-SPACE', skip);
    this.input.on('pointerdown', skip);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard!.off('keydown-ENTER', skip);
      this.input.keyboard!.off('keydown-ESC', skip);
      this.input.keyboard!.off('keydown-SPACE', skip);
      this.input.off('pointerdown', skip);
    });

    this.cameras.main.fadeIn(400);
    void this.play();
  }

  // ======================= LA HISTORIA =======================

  private async play() {
    const t = THEME.texts.intro;

    // 1. Llega Charly con la música a todo volumen
    playMusic(this);
    setMusicLevel(this, 2.5);
    this.startCarParty();
    await this.driveCarTo(CAR_STOP_X, 1800);
    await this.wait(700);

    // 2. Llega el terrier y reclama
    const [terrier, chihuahua, bulldog] = this.dogs;
    await this.walkDog(terrier, 640, 1800);
    await this.say(terrier, t.terrier1);

    // 3. Charly lo ignora
    await this.say(this.charly, t.charly1, -10);

    // 4. El terrier se enoja y llama a la jauría
    await this.angry(terrier);
    await this.say(terrier, t.terrier2);
    await Promise.all([this.walkDog(chihuahua, 730, 900), this.walkDog(bulldog, 820, 1000)]);
    await Promise.all(this.dogs.map((d) => this.angry(d)));
    await this.wait(250);

    // 5. ¡Al ataque! Le arrancan la defensa al carro
    await this.dogsAttack();
    await this.wait(500);

    // 6. Charly se baja... ¡a pelear!
    await this.say(this.charly, t.charly2, -10);
    await this.charlyJumpsOut();
    await this.say(this.charly, t.charly3);
    await this.showFightBanner();
    this.finish();
  }

  // ======================= LOS PERROS =======================

  private buildDogs() {
    const breeds = ['terrier', 'chihuahua', 'bulldog'];
    this.dogs = breeds.map((breed, i) =>
      this.add
        .sprite(1260 + i * 90, FLOOR_Y, `dog-${breed}`)
        .setOrigin(0.5, 1)
        .setFlipX(true) // miran a la izquierda, hacia el carro
        .setDepth(12)
    );
  }

  private async walkDog(dog: Phaser.GameObjects.Sprite, x: number, duration: number) {
    playIfExists(dog, animKey(dog.texture.key, 'walk'));
    await this.tween({ targets: dog, x, duration });
    dog.anims.stop();
    dog.setFrame(0);
  }

  // Signos de enojo sobre la cabeza + un pequeño brinco
  private async angry(dog: Phaser.GameObjects.Sprite) {
    const mark = this.add
      .text(dog.x, dog.y - dog.height - 6, '!!', {
        fontFamily: FONT, fontSize: '24px', color: THEME.colors.danger, stroke: '#000000', strokeThickness: 4
      })
      .setOrigin(0.5, 1)
      .setDepth(30);
    dog.setTint(0xff9a9a);
    await this.tween({ targets: dog, y: dog.y - 10, duration: 110, yoyo: true });
    await this.wait(250);
    dog.clearTint();
    mark.destroy();
  }

  // Los tres perros saltan contra el frente del carro y se llevan la defensa
  private async dogsAttack() {
    const frontX = this.car.x + 92;
    const jumps = this.dogs.map((dog, i) =>
      this.wait(i * 140).then(() => this.jumpTo(dog, frontX + 14 + i * 12, 420))
    );
    await Promise.all(jumps);

    // ¡CRASH!
    this.stopCarParty();
    stopMusic(this); // la música se corta de golpe
    playSfx(this, 'sfx-kick');
    this.cameras.main.shake(350, 0.012);
    this.dust(frontX, FLOOR_Y - 26);
    this.car.setAngle(-2); // el carro queda chueco

    // La defensa sale volando: se saca del Container para moverla por la pantalla
    const pos = this.bumper.getWorldTransformMatrix();
    this.car.remove(this.bumper);
    this.bumper.setPosition(pos.tx, pos.ty).setDepth(25);
    this.add.existing(this.bumper);
    const flight = this.tween({ targets: this.bumper, x: pos.tx + 300, duration: 900, ease: 'Linear' })
      .then(() => this.tween({ targets: this.bumper, x: '+=30', angle: '+=90', duration: 250 }));
    const arc = this.tween({ targets: this.bumper, y: pos.ty - 150, duration: 400, ease: 'Quad.easeOut' })
      .then(() => this.tween({ targets: this.bumper, y: FLOOR_Y - 6, duration: 500, ease: 'Quad.easeIn' }))
      .then(() => playSfx(this, 'sfx-bounce'));
    const spin = this.tween({ targets: this.bumper, angle: 720, duration: 900 });

    // Los perros regresan a su lugar, orgullosos
    const back = this.dogs.map((dog, i) => this.wait(300).then(() => this.jumpTo(dog, 640 + i * 90, 380)));
    await Promise.all([flight, arc, spin, ...back]);
  }

  private async jumpTo(sprite: Phaser.GameObjects.Sprite, x: number, duration: number) {
    const y = sprite.y;
    await Promise.all([
      this.tween({ targets: sprite, x, duration }),
      this.tween({ targets: sprite, y: y - 60, duration: duration / 2, ease: 'Quad.easeOut', yoyo: true })
    ]);
  }

  // Nube de polvo y lodo
  private dust(x: number, y: number) {
    const emitter = this.add.particles(0, 0, 'mud-particle', {
      emitting: false,
      speed: { min: 120, max: 320 },
      angle: { min: 180, max: 360 },
      gravityY: 700,
      lifespan: { min: 300, max: 700 },
      scale: { start: 1.6, end: 0.3 },
      alpha: { start: 1, end: 0 },
      tint: [0x9aa3ad, 0x6e7681, THEME.colors.mud]
    });
    emitter.setDepth(26).explode(26, x, y);
  }

  // ======================= CHARLY =======================

  private async charlyJumpsOut() {
    // Sacar a Charly del carro y ponerlo en la escena, en el mismo lugar
    const pos = this.charly.getWorldTransformMatrix();
    this.car.remove(this.charly);
    this.add.existing(this.charly);
    this.charly.setPosition(pos.tx, pos.ty).setDepth(15);

    playIfExists(this.charly, animKey('monkey', 'jump'));
    playSfx(this, 'sfx-jump');
    await Promise.all([
      this.tween({ targets: this.charly, x: this.car.x + 150, duration: 600 }),
      this.tween({ targets: this.charly, y: pos.ty - 110, duration: 300, ease: 'Quad.easeOut' })
        .then(() => this.tween({ targets: this.charly, y: FLOOR_Y, duration: 300, ease: 'Quad.easeIn' }))
    ]);
    this.charly.anims.stop();
    this.charly.setFrame(0);
    this.cameras.main.shake(120, 0.005);
  }

  private async showFightBanner() {
    const { width, height } = this.scale;
    const banner = this.add
      .text(width / 2, height / 2 - 60, THEME.texts.intro.fight, {
        fontFamily: FONT, fontSize: '80px', color: THEME.colors.accent, stroke: '#3a1d0a', strokeThickness: 12
      })
      .setOrigin(0.5)
      .setDepth(100)
      .setScale(0.2);
    await this.tween({ targets: banner, scale: 1, duration: 350, ease: 'Back.easeOut' });
    await this.wait(900);
  }

  // ======================= FIN =======================

  // Control: A, B o START saltan la introducción
  update() {
    this.pad.update();
    if (this.pad.justPressed(PAD.A) || this.pad.justPressed(PAD.B) || this.pad.justPressed(PAD.START)) this.finish();
  }

  // Pasa al juego (al terminar la historia o al saltarla)
  private finish() {
    if (this.finished) return;
    this.finished = true;
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('GameScene');
    });
  }
}
