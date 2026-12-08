import Phaser from 'phaser';
import { FONT, POINTS } from '../constants';
import { THEME } from '../theme';
import { playSfx } from '../systems/sfx';

// Galletas de premio: las suelta cada perro arrollado por una bola.
// Mientras más perros arrolle la MISMA bola (combo), más vale cada galleta:
//   1er perro = 200, 2º = 400, 3º = 800, 4º = 1600...
//
// Es un "manager" pequeño, como Effects: la escena solo llama drop(), update()
// y pregunta remaining; no necesita saber cómo brillan ni cuándo desaparecen.
export class Cookies {
  static readonly LIFE = 7000;        // ms antes de desaparecer
  static readonly BLINK_AT = 2000;    // ms finales en los que parpadea (¡apúrate!)
  static readonly MAX_COMBO_STEP = 5; // el valor deja de duplicarse después del 5º perro

  private readonly scene: Phaser.Scene;
  private readonly onCollect: (value: number) => void;
  readonly group: Phaser.Physics.Arcade.Group;

  // onCollect: la escena decide qué hacer con los puntos (como un callback prop en React)
  constructor(
    scene: Phaser.Scene,
    platforms: Phaser.Physics.Arcade.StaticGroup,
    player: Phaser.Physics.Arcade.Sprite,
    onCollect: (value: number) => void
  ) {
    this.scene = scene;
    this.onCollect = onCollect;
    this.group = scene.physics.add.group({ allowGravity: true });
    scene.physics.add.collider(this.group, platforms);
    scene.physics.add.overlap(player, this.group, (_p, c) => this.collect(c as Phaser.Physics.Arcade.Sprite));
  }

  get remaining() {
    return this.group.countActive(true);
  }

  // combo: cuántos perros lleva esta bola (1 = el primero)
  drop(x: number, y: number, combo: number, time: number) {
    const step = Math.min(combo, Cookies.MAX_COMBO_STEP) - 1;
    const value = POINTS.COOKIE * 2 ** step;

    const cookie = this.group.create(x, y, 'cookie') as Phaser.Physics.Arcade.Sprite;
    cookie.setData('value', value).setData('born', time).setDepth(5);
    // Salta hacia arriba y un poco hacia un lado, luego cae a la plataforma
    cookie.setVelocity(Phaser.Math.Between(-70, 70), -320).setBounce(0.35).setDragX(120);
    cookie.setCollideWorldBounds(true);
    (cookie.body as Phaser.Physics.Arcade.Body).onWorldBounds = false;

    this.addShine(cookie);
  }

  // Lo llama la escena cada frame con el reloj del juego (se congela en pausa)
  update(time: number) {
    for (const obj of this.group.getChildren()) {
      const cookie = obj as Phaser.Physics.Arcade.Sprite;
      const age = time - (cookie.getData('born') as number);
      if (age > Cookies.LIFE || cookie.y > this.scene.scale.height + 40) {
        cookie.destroy();
      } else if (age > Cookies.LIFE - Cookies.BLINK_AT) {
        cookie.setVisible(Math.floor(age / 100) % 2 === 0); // parpadeo de "se va a ir"
      }
    }
  }

  // ---------- brillo ----------
  // FX de Phaser (solo WebGL; en Canvas preFX es null y simplemente no brilla):
  //   - glow: un halo dorado alrededor
  //   - shine: un destello que barre la galleta de lado a lado, en bucle
  // Además "late": crece y se encoge suave para llamar la atención.
  private addShine(cookie: Phaser.Physics.Arcade.Sprite) {
    if (cookie.preFX) {
      cookie.preFX.setPadding(10); // espacio para que el halo no se corte en la orilla
      cookie.preFX.addGlow(0xffd27a, 3, 0, false, 0.1, 10);
      cookie.preFX.addShine(0.8, 0.35, 4);
    }
    this.scene.tweens.add({
      targets: cookie,
      scale: 1.15,
      duration: 450,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1
    });
  }

  // ---------- recoger ----------
  private collect(cookie: Phaser.Physics.Arcade.Sprite) {
    if (!cookie.active) return;
    const value = cookie.getData('value') as number;
    this.onCollect(value);
    playSfx(this.scene, 'sfx-cookie');
    this.floatText(cookie.x, cookie.y - 10, `+${value}`);
    this.scene.tweens.killTweensOf(cookie);
    cookie.destroy();
  }

  // Número que sube y se desvanece donde estaba la galleta
  private floatText(x: number, y: number, text: string) {
    const label = this.scene.add
      .text(x, y, text, {
        fontFamily: FONT,
        fontSize: '20px',
        fontStyle: 'bold',
        color: THEME.colors.accent,
        stroke: '#000000',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.scene.tweens.add({
      targets: label,
      y: y - 46,
      alpha: 0,
      scale: 1.3,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => label.destroy()
    });
  }
}
