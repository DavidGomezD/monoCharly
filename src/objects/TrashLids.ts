import Phaser from 'phaser';
import { FONT } from '../constants';
import { getBindings, keyName } from '../input/controls';
import { isTouchConsole } from '../mobile/touchConsole';
import { playSfx } from '../systems/sfx';
import { Enemy } from './Enemy';
import { Player } from './Player';

// TAPAS DE LOS BOTES DE BASURA
// Solo hay DOS por nivel: las de los dos botes metálicos pintados en la banqueta.
// (El fondo se editó para que los botes estén ABIERTOS; las tapas son sprites
//  puestos encima exactamente donde estaban, ver addAlleyBackground.)
//
//   1. El mono se para frente a un bote (en la calle) y presiona la tecla de lodo
//      (ESPACIO / B): toma la tapa y la carga ARRIBA DE LA CABEZA.
//      Mientras la carga no lanza lodo.
//   2. Vuelve a presionar: la lanza girando como frisbee, en línea recta, y cruza
//      la pantalla de lado a lado.
//   3. Cada perro que toca queda ATURDIDO unos segundos: quieto, con estrellitas
//      y sin hacer daño. La tapa sigue de largo y puede aturdir a varios.
//   4. Al salir de la pantalla se pierde. Si al mono le quitan una vida mientras
//      la carga, se le cae y también se pierde. No vuelven a aparecer en ese nivel.
//
// Es un sistema aparte, como PowerUps y Cookies: la escena lo crea, le llama
// update() y le pasa al jugador el "hook" lidAction() para la tecla de lodo.

type LidState = 'can' | 'carried' | 'flying' | 'gone';
export type LidResult = 'held' | 'picked' | 'thrown' | null;
interface Lid {
  img: Phaser.GameObjects.Image;
  state: LidState;
  hit: Set<Enemy>;   // perros que ya aturdió en este lanzamiento
}

export class TrashLids {
  static readonly FLOOR_Y = 624;       // pies del mono en la calle
  static readonly PICKUP_RANGE = 60;   // px en horizontal desde el centro del bote (los botes son chiquitos: zona amplia)
  static readonly HELD_SCALE = 1.5;    // sin arte propio: el recorte del bote se agranda en la mano
  static readonly SHEET = 'trash-lid'; // arte de la tapa en la mano (assets.ts); si no está, se usa el recorte
  static readonly SPIN_FRAME_MS = 70;  // al volar alterna los cuadros 2 (de canto) y 3 (de frente)
  static readonly HOLD_OFFSET = { x: 16, y: 26 }; // cargada: px adelante del centro y px arriba de los pies (cintura)
  static readonly THROW_SPEED = 720;   // px/s
  static readonly SPIN = 1080;         // grados/s mientras vuela
  static readonly STUN_TIME = 2200;    // ms que el perro queda aturdido

  private readonly lids: Lid[];
  private readonly hint: Phaser.GameObjects.Text;
  private now = 0; // reloj de juego (se congela en pausa), igual que el de los perros

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly player: Player,
    private readonly enemies: Phaser.Physics.Arcade.Group,
    images: Phaser.GameObjects.Image[]
  ) {
    this.lids = images.map((img) => ({ img, state: 'can' as LidState, hit: new Set<Enemy>() }));

    const key = isTouchConsole() ? 'B' : keyName(getBindings().shoot);
    this.hint = scene.add
      .text(0, 0, `${key}: tomar tapa`, { fontFamily: FONT, fontSize: '14px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(30)
      .setVisible(false);
  }

  // ---------- Lo llama Player con la tecla de lodo ----------
  // Devuelve qué pasó; cualquier cosa menos null = la tecla se usó para la tapa (no sale lodo).
  lidAction(justPressed: boolean): LidResult {
    const held = this.lids.find((l) => l.state === 'carried');
    if (held) {
      if (!justPressed) return 'held'; // cargándola nunca sale lodo
      this.throwLid(held);
      return 'thrown';
    }
    const near = this.nearLid();
    if (near && justPressed) {
      this.pickUp(near);
      return 'picked';
    }
    return null;
  }

  // Al mono le quitaron una vida: si cargaba una tapa, se le cae y se pierde
  drop() {
    const held = this.lids.find((l) => l.state === 'carried');
    if (!held) return;
    held.state = 'gone';
    this.player.carryingLid = false;
    held.img.setVisible(true).setPosition(this.player.body.center.x, this.player.body.bottom - TrashLids.HOLD_OFFSET.y);
    this.scene.tweens.add({
      targets: held.img,
      y: held.img.y + 40,
      angle: 200,
      alpha: 0,
      duration: 500,
      ease: 'Quad.easeIn',
      onComplete: () => held.img.setVisible(false)
    });
  }

  update(time: number) {
    this.now = time;
    const near = this.lids.some((l) => l.state === 'carried') ? undefined : this.nearLid();
    this.hint.setVisible(!!near);
    if (near) this.hint.setPosition(near.img.x, near.img.y - near.img.displayHeight / 2 - 4);

    const p = this.player;
    for (const lid of this.lids) {
      if (lid.state === 'carried') {
        // Con las poses "mono con tapa" la tapa ya viene dibujada en el mono
        if (this.monkeyHasLidPoses) continue;
        // A la altura de la cintura, enfrente del mono, un poco inclinada (como charola/escudo)
        const facing = p.flipX ? -1 : 1;
        lid.img
          .setPosition(p.body.center.x + facing * TrashLids.HOLD_OFFSET.x, p.body.bottom - TrashLids.HOLD_OFFSET.y + Math.sin(time / 90) * 1)
          .setAngle(this.hasSheet ? 0 : facing * -15) // el cuadro 1 ya viene inclinado
          .setFlipX(facing === -1);
      } else if (lid.state === 'flying') {
        if (this.hasSheet) lid.img.setFrame(2 + (Math.floor(time / TrashLids.SPIN_FRAME_MS) % 2));
        if (lid.img.x < -60 || lid.img.x > this.scene.scale.width + 60) {
          lid.state = 'gone';
          lid.img.setVisible(false);
          (lid.img.body as Phaser.Physics.Arcade.Body).enable = false;
        }
      }
    }
  }

  // ---------- Ayudantes ----------

  // ¿La hoja del mono trae las poses "con tapa"? (assets.ts: monkey idle-lid, walk-lid...)
  private get monkeyHasLidPoses() {
    return this.scene.anims.exists('monkey-idle-lid');
  }

  private get hasSheet() {
    return this.scene.textures.exists(TrashLids.SHEET);
  }

  // La tapa (aún en su bote) frente a la que está parado el mono, si hay
  private nearLid(): Lid | undefined {
    const pb = this.player.body;
    if (Math.abs(pb.bottom - TrashLids.FLOOR_Y) > 8) return undefined; // tiene que estar en la calle
    // La más cercana de las que siguen en su bote
    let best: Lid | undefined;
    for (const l of this.lids) {
      if (l.state !== 'can') continue;
      const d = Math.abs(pb.center.x - l.img.x);
      if (d < TrashLids.PICKUP_RANGE && (!best || d < Math.abs(pb.center.x - best.img.x))) best = l;
    }
    return best;
  }

  private pickUp(lid: Lid) {
    lid.state = 'carried';
    this.player.carryingLid = true;
    if (this.monkeyHasLidPoses) lid.img.setVisible(false); // el mono ya la trae dibujada
    // depth > mono: va enfrente. Con arte propio cambia al cuadro "inclinada"
    if (this.hasSheet) lid.img.setTexture(TrashLids.SHEET, 1).setScale(1);
    else lid.img.setScale(TrashLids.HELD_SCALE);
    lid.img.setDepth(16).setOrigin(0.5, 0.5);
    this.hint.setVisible(false);
    playSfx(this.scene, 'sfx-cookie');
  }

  private throwLid(lid: Lid) {
    const p = this.player;
    const facing: 1 | -1 = p.flipX ? -1 : 1;
    lid.hit.clear();
    lid.state = 'flying';
    this.player.carryingLid = false;
    lid.img.setVisible(true);
    if (this.hasSheet) lid.img.setTexture(TrashLids.SHEET, 3).setScale(1);
    // Sale a la altura del pecho, como el lodo: así pega a los perros del mismo piso
    lid.img.setOrigin(0.5, 0.5).setPosition(p.body.center.x + facing * 20, p.body.bottom - Player.SHOT_HEIGHT);

    this.scene.physics.add.existing(lid.img);
    const body = lid.img.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(facing * TrashLids.THROW_SPEED, 0);
    // Con arte propio el giro lo hacen los cuadros; sin arte, se rota el recorte
    body.setAngularVelocity(this.hasSheet ? 0 : facing * TrashLids.SPIN);
    lid.img.setAngle(0);

    this.scene.physics.add.overlap(lid.img, this.enemies, (_l, obj) => {
      const dog = obj as Enemy;
      if (lid.state !== 'flying' || lid.hit.has(dog)) return;
      lid.hit.add(dog);
      if (dog.stun(this.now, TrashLids.STUN_TIME)) playSfx(this.scene, 'sfx-hit');
    });
    playSfx(this.scene, 'sfx-throw');
  }
}
