import Phaser from 'phaser';
import { animKey } from '../assets';
import { FONT, CHAR_SCALE } from '../constants';
import { THEME } from '../theme';
import { playIfExists } from './spriteUtils';
import { playSfx } from '../systems/sfx';

// El chihuahua del "se acabó el tiempo" (como el fantasma de Snow Bros):
//   - aparece cuando el temporizador del nivel llega a 0
//   - persigue al mono en línea recta, ATRAVESANDO plataformas (no tiene gravedad)
//   - es inmune: no está en el grupo de enemigos, así que el lodo y las bolas lo ignoran
//   - parpadea en rojo y ladra para que se note que es peligroso
// Cada vez acelera un poco más: quedarse quieto no es opción.
export class Hunter extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  static readonly START_SPEED = 90;     // px/s al aparecer
  static readonly MAX_SPEED = 190;      // el mono camina a 220: se le puede escapar... un rato
  static readonly SPEED_GAIN = 6;       // px/s que gana cada segundo
  static readonly BLINK_EVERY = 140;    // ms entre rojo y normal
  static readonly RED = 0xff3030;

  private readonly target: Phaser.Physics.Arcade.Sprite;
  private speed = Hunter.START_SPEED;
  private nextBarkAt = 0;
  private leaving = false;
  private stuckUntil = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, target: Phaser.Physics.Arcade.Sprite) {
    super(scene, x, y, 'dog-chihuahua');
    this.target = target;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.body.setAllowGravity(false);
    this.body.setSize(28, 26).setOffset((this.width - 28) / 2, this.height - 26); // un poco más chico que el dibujo
    this.setDepth(20);

    // Camina rapidísimo: parece que corre desesperado
    playIfExists(this, animKey('dog-chihuahua', 'walk'));
    this.anims.timeScale = 2.5;

    // Parpadeo rojo
    const blink = scene.time.addEvent({
      delay: Hunter.BLINK_EVERY,
      loop: true,
      callback: () => (this.isTinted ? this.clearTint() : this.setTint(Hunter.RED))
    });
    this.once(Phaser.GameObjects.Events.DESTROY, () => blink.remove()); // limpiar el "intervalo"

    // Entrada: aparece creciendo
    this.setScale(0);
    scene.tweens.add({ targets: this, scale: CHAR_SCALE, duration: 300, ease: 'Back.easeOut' });
  }

  update(time: number, delta: number) {
    if (!this.active) return;
    if (this.leaving) return;
    if (time < this.stuckUntil) {
      this.body.setVelocity(0, 0);
      return;
    }

    this.speed = Math.min(Hunter.MAX_SPEED, this.speed + (Hunter.SPEED_GAIN * delta) / 1000);

    // Hacia el centro del mono, en línea recta
    const tb = this.target.body as Phaser.Physics.Arcade.Body;
    const angle = Phaser.Math.Angle.Between(this.body.center.x, this.body.center.y, tb.center.x, tb.center.y);
    this.scene.physics.velocityFromRotation(angle, this.speed, this.body.velocity);
    if (Math.abs(this.body.velocity.x) > 5) this.setFlipX(this.body.velocity.x < 0);

    if (time >= this.nextBarkAt) {
      this.bark();
      this.nextBarkAt = time + Phaser.Math.Between(700, 1300);
    }
  }

  // Chicle o rebote: se queda quieto un rato
  stick(time: number, ms: number) {
    this.stuckUntil = time + ms;
  }

  // Pescado: el aroma lo avienta hacia atrás y lo aturde un momento
  repel(time: number, fromX: number) {
    if (time < this.stuckUntil) return; // ya va de rebote
    const dir = this.x < fromX ? -1 : 1;
    this.stuckUntil = time + 900;
    this.body.setVelocity(0, 0);
    this.scene.tweens.add({ targets: this, x: this.x + dir * 160, y: this.y - 40, duration: 300, ease: 'Quad.easeOut' });
  }

  // Se va corriendo (nivel terminado): sale por arriba y desaparece
  leave() {
    if (this.leaving) return;
    this.leaving = true;
    this.body.setVelocity(0, 0);
    this.scene.tweens.add({
      targets: this,
      y: -60,
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => this.destroy()
    });
  }

  // "¡GUAU!": globito que sale de la boca + el perro se encoge rápido, como si ladrara
  private bark() {
    playSfx(this.scene, 'sfx-bark');
    const front = this.flipX ? -1 : 1;
    const text = this.scene.add
      .text(this.x + front * 22, this.y - 26, Phaser.Utils.Array.GetRandom(['¡GUAU!', '¡GRR!', '¡WOF!']), {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: THEME.colors.danger,
        stroke: '#000000',
        strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(60)
      .setScale(0.4);
    this.scene.tweens.add({ targets: text, scale: 1.1, duration: 120, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: text,
      y: text.y - 22,
      alpha: 0,
      delay: 250,
      duration: 450,
      onComplete: () => text.destroy()
    });
    // Sacudida del ladrido: se aplasta tantito y regresa
    this.scene.tweens.add({ targets: this, scaleY: 0.8 * CHAR_SCALE, scaleX: 1.15 * CHAR_SCALE, duration: 70, yoyo: true });
  }
}
