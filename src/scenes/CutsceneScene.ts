import Phaser from 'phaser';
import { FONT } from '../constants';
import { THEME } from '../theme';

// Base para las CINEMÁTICAS (introducción y final).
// Junta lo que comparten: el carro de Charly, la fiesta de música, los globos
// de diálogo y los ayudantes que convierten tweens y temporizadores en Promises.
// Es como un componente base o un "custom hook" que reutilizan dos pantallas.
// Cada escena hija solo escribe su historia con async/await.

export const FLOOR_Y = 624;            // borde de arriba del piso (fila 26 x 24 px)
export const BEAT = 60000 / 140;       // un tiempo de la canción (140 BPM) ≈ 428 ms
export const BUMPER_POS = { x: 90, y: -17 }; // dónde va la defensa dentro del carro
export const CHARLY_SEAT = { x: -2, y: -19 }; // Charly sentado: cabeza en la ventana

export abstract class CutsceneScene extends Phaser.Scene {
  protected car!: Phaser.GameObjects.Container;
  protected carBody!: Phaser.GameObjects.Image;
  protected wheels: Phaser.GameObjects.Image[] = [];
  protected bumper!: Phaser.GameObjects.Image;
  protected charly!: Phaser.GameObjects.Sprite;
  private noteTimer?: Phaser.Time.TimerEvent;
  private bounceTween?: Phaser.Tweens.Tween;

  // ======================= EL CARRO =======================

  // El carro es un Container: un grupo que se mueve junto (como un <div> con hijos).
  // Orden de dibujo: Charly primero (atrás), luego la carrocería con su ventana
  // transparente, las llantas y la defensa.
  protected buildCar(x: number) {
    this.wheels = [];
    this.car = this.add.container(x, FLOOR_Y).setDepth(10);
    this.charly = this.add.sprite(CHARLY_SEAT.x, CHARLY_SEAT.y, 'monkey').setOrigin(0.5, 1);
    this.carBody = this.add.image(0, -6, 'car').setOrigin(0.5, 1);
    this.wheels = [-56, 42].map((wx) => this.add.image(wx, -16, 'car-wheel')); // centradas en los arcos
    this.bumper = this.add.image(BUMPER_POS.x, BUMPER_POS.y, 'car-bumper'); // pegada a los soportes del frente
    this.car.add([this.charly, this.carBody, ...this.wheels, this.bumper]);
  }

  // Música a todo volumen: el carro rebota al ritmo y salen notas por la ventana
  protected startCarParty() {
    this.bounceTween = this.tweens.add({
      targets: [this.carBody, this.charly, this.bumper],
      y: '-=3',
      duration: BEAT / 2,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
    this.noteTimer = this.time.addEvent({ delay: BEAT, loop: true, callback: () => this.emitNote() });
  }

  protected stopCarParty() {
    this.bounceTween?.stop();
    this.noteTimer?.remove();
  }

  private emitNote() {
    const note = this.add
      .text(this.car.x + Phaser.Math.Between(-10, 30), FLOOR_Y - 70, Phaser.Utils.Array.GetRandom(['♪', '♫']), {
        fontFamily: FONT, fontSize: '26px', color: THEME.colors.accent, stroke: '#000000', strokeThickness: 4
      })
      .setDepth(20);
    this.tweens.add({
      targets: note,
      y: note.y - 70,
      x: note.x + Phaser.Math.Between(-20, 20),
      alpha: 0,
      duration: 1100,
      onComplete: () => note.destroy()
    });
  }

  protected async driveCarTo(x: number, duration: number, ease = 'Quad.easeOut') {
    const start = this.car.x;
    await this.tween({
      targets: this.car,
      x,
      duration,
      ease,
      // Las llantas giran según lo que avanzó el carro (radio 15.5 px)
      onUpdate: () => this.wheels.forEach((w) => (w.rotation = (this.car.x - start) / 15.5))
    });
  }

  // ======================= DIÁLOGOS =======================

  // Globo de diálogo con efecto "máquina de escribir" sobre quien habla.
  // offsetY ajusta la altura (p. ej. Charly habla desde dentro del carro).
  protected async say(speaker: Phaser.GameObjects.Sprite, text: string, offsetY = 0) {
    const m = speaker.getWorldTransformMatrix();
    const x = Phaser.Math.Clamp(m.tx, 190, this.scale.width - 190);
    const bottom = m.ty - speaker.height - 18 + offsetY;

    const label = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '22px', color: '#111111', wordWrap: { width: 320 }, align: 'center' })
      .setOrigin(0.5, 1)
      .setDepth(41);
    // Medir el texto completo para dibujar el globo del tamaño justo
    label.setText(text);
    const w = label.width + 32;
    const h = label.height + 22;
    label.setText('');
    label.setPosition(x, bottom - 11);

    const bubble = this.add.graphics().setDepth(40);
    bubble.fillStyle(0xffffff, 1).lineStyle(4, 0x000000, 1);
    bubble.fillRoundedRect(x - w / 2, bottom - h, w, h, 12);
    bubble.strokeRoundedRect(x - w / 2, bottom - h, w, h, 12);
    // Piquito del globo, apuntando a quien habla
    const tipX = Phaser.Math.Clamp(m.tx, x - w / 2 + 20, x + w / 2 - 20);
    bubble.fillTriangle(tipX - 10, bottom - 2, tipX + 10, bottom - 2, tipX, bottom + 16);
    bubble.lineBetween(tipX - 10, bottom, tipX, bottom + 16);
    bubble.lineBetween(tipX + 10, bottom, tipX, bottom + 16);

    // Máquina de escribir: una letra cada 35 ms
    await new Promise<void>((resolve) => {
      let i = 0;
      this.time.addEvent({
        delay: 35,
        repeat: text.length - 1,
        callback: () => {
          label.setText(text.slice(0, ++i));
          if (i >= text.length) resolve();
        }
      });
    });
    await this.wait(Math.max(1100, text.length * 45)); // tiempo para leerlo
    label.destroy();
    bubble.destroy();
  }

  // ---------- Ayudantes: Phaser -> Promises ----------

  protected wait(ms: number) {
    return new Promise<void>((resolve) => this.time.delayedCall(ms, resolve));
  }

  protected tween(config: Phaser.Types.Tweens.TweenBuilderConfig) {
    return new Promise<void>((resolve) => {
      this.tweens.add({ ...config, onComplete: () => resolve() });
    });
  }
}
