import Phaser from 'phaser';
import { animKey } from '../assets';
import { BODY, CHAR_SCALE, FONT } from '../constants';
import { DogBreed, THEME } from '../theme';
import { fitBody, placeOnFeet, playIfExists } from './spriteUtils';
import { playSfx } from '../systems/sfx';
import { CHARACTER_DEPTH, jumpFx } from '../systems/jumpFx';

// El enemigo: un perro callejero de raza al azar.
// Estados (una "máquina de estados"):
//   walk    -> camina; puede tener algo de lodo encima (0..MAX_MUD-1)
//   frozen  -> atrapado en una bola de lodo SÓLIDA: se puede pisar y empujar; con la tecla de lodo (ESPACIO) sale rodando
//   rolling -> rueda, rebota en paredes y elimina a otros enemigos
//   dead    -> derrotado (se anima y desaparece)
// ('frozen' es el nombre de la MECÁNICA: el perro queda inmóvil dentro de la bola.)
export type EnemyState = 'walk' | 'frozen' | 'rolling' | 'dead';

const MUDBALL_TEXTURE = 'mudball';

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  // --- Caminar ---
  static readonly SPEED = 90;
  static readonly JUMP_FORCE = 560;
  static readonly JUMP_CHANCE = 0.35;   // probabilidad de saltar en cada "decisión"
  static readonly DROP_CHANCE = 0.4;    // probabilidad de dejarse caer en una orilla

  // --- Vista: si ve al mono enfrente, se enoja y corre ---
  static readonly SIGHT_RANGE = 320;    // px hacia adelante que alcanza a ver
  static readonly SIGHT_HEIGHT = 24;    // diferencia de altura de los pies para "estar en el mismo piso"
  static readonly CHASE_SPEED = 1.7;    // multiplica la velocidad al correr
  static readonly CHASE_MEMORY = 1200;  // ms que sigue enojado después de perderlo de vista
  static readonly ANGRY_TINT = 0xff7070;

  // --- Lodo ---
  static readonly MAX_MUD = 4;          // disparos para convertirlo en bola
  static readonly MELT_DELAY = 1200;    // ms sin recibir disparos antes de empezar a secarse
  static readonly MELT_STEP = 700;      // ms para perder un nivel de lodo
  static readonly FROZEN_TIME = 5000;   // ms que dura como bola antes de escapar
  static readonly PUSH_SPEED = 70;      // px/s al empujar la bola caminando (lento a propósito)

  // --- Rodar ---
  static readonly ROLL_SPEED = 460;
  static readonly MAX_BOUNCES = 4;      // rebotes en pared antes de romperse

  state: EnemyState = 'walk';
  // Perros que ha arrollado esta bola desde que la patearon (para el combo de galletas)
  combo = 0;
  private mud = 0;
  private direction: 1 | -1;
  private lastHitAt = 0;
  private nextMeltAt = 0;
  private frozenUntil = 0;
  private bounces = 0;
  private nextDecisionAt = 0;
  private edgeDecisionDone = false;
  private pushDir: 1 | -1 = 1;
  private pushedUntil = 0;
  private angryUntil = 0;
  private stuckUntil = 0;   // chicle: inmóvil hasta este momento
  private stunUntil = 0;    // tapa de bote: aturdido (quieto y sin hacer daño) hasta este momento
  private stars?: Phaser.GameObjects.Text;
  private gumBlob?: Phaser.GameObjects.Image;   // mientras time < angryUntil, corre y se pone rojo
  private tintedAngry = false;
  // Multiplicador de velocidad al caminar (vuelta 2, 3...). Se recibe en el
  // constructor como una "prop": las constantes estáticas no cambian.
  private readonly speedMultiplier: number;
  // Raza y su textura ('dog-terrier', 'dog-bulldog'...). Las animaciones
  // de esa raza se llaman 'dog-terrier-walk', 'dog-terrier-mud1', etc.
  readonly breed: DogBreed;
  private readonly dogTexture: string;

  constructor(scene: Phaser.Scene, x: number, y: number, speedMultiplier = 1) {
    // La raza se elige ANTES de super() porque define la textura inicial
    const breed = Phaser.Utils.Array.GetRandom([...THEME.dogs]) as DogBreed;
    super(scene, x, y, `dog-${breed.id}`);
    this.breed = breed;
    this.dogTexture = `dog-${breed.id}`;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    // Capa de personajes: arriba del fondo, para que el polvo del salto quede DETRÁS de ellos
    this.setDepth(CHARACTER_DEPTH);
    this.setScale(CHAR_SCALE); // más grande en pantalla; la caja crece igual
    fitBody(this, BODY.ENEMY.width, BODY.ENEMY.height);
    placeOnFeet(this, x, y); // (x, y) son los PIES, igual que el jugador
    this.speedMultiplier = speedMultiplier;

    this.direction = Phaser.Math.Between(0, 1) === 0 ? -1 : 1;
    this.nextDecisionAt = -1; // se programa en el primer update(), con el reloj de juego
  }

  get isAlive() {
    return this.state !== 'dead';
  }

  // Solo hace daño si camina sin nada de lodo encima
  get isHarmful() {
    return this.state === 'walk' && this.mud === 0 && !this.stars; // aturdido no muerde
  }

  // Lo llama el grupo automáticamente (runChildUpdate: true) en cada frame.
  // target: a quién buscar con la vista (el jugador). Es opcional para que
  // el perro siga funcionando aunque no haya a quién ver.
  update(time: number, target?: Phaser.Physics.Arcade.Sprite) {
    switch (this.state) {
      case 'walk':    return this.updateWalk(time, target);
      case 'frozen':  return this.updateFrozen(time);
      case 'rolling': return this.updateRolling();
      case 'dead':    return;
    }
  }

  // =============== WALK ===============
  private updateWalk(time: number, target?: Phaser.Physics.Arcade.Sprite) {
    // Pegado con chicle: no se mueve (pero el lodo sí le pega)
    if (time < this.stuckUntil) {
      this.setVelocityX(0);
      this.anims.pause();
      this.gumBlob?.setPosition(this.x, this.body.bottom - 6);
      return;
    }
    if (this.gumBlob) this.unstick();

    // Aturdido por una tapa de bote: quieto, con estrellitas girando
    if (time < this.stunUntil) {
      this.setVelocityX(0);
      // Con arte: se tambalea (cuadros 15-16). Sin arte: se queda congelado.
      if (!playIfExists(this, animKey(this.dogTexture, 'stunned'))) this.anims.pause();
      this.stars?.setPosition(this.x, this.body.top - 2).setAngle(Math.sin(time / 120) * 15);
      return;
    }
    if (this.stars) this.clearStun();

    if (this.nextDecisionAt < 0) this.nextDecisionAt = time + Phaser.Math.Between(1500, 3000);
    // El lodo se seca y se cae poco a poco si dejan de dispararle
    if (this.mud > 0 && time - this.lastHitAt > Enemy.MELT_DELAY && time >= this.nextMeltAt) {
      this.setMud(this.mud - 1);
      this.nextMeltAt = time + Enemy.MELT_STEP;
    }

    const onGround = this.body.blocked.down || this.body.touching.down;

    // Pared: darse la vuelta
    if (this.body.blocked.left) this.direction = 1;
    else if (this.body.blocked.right) this.direction = -1;

    // Orilla: decidir UNA vez si se voltea o se deja caer
    if (onGround) {
      if (!this.hasGroundAhead()) {
        if (!this.edgeDecisionDone) {
          this.edgeDecisionDone = true;
          if (Math.random() > Enemy.DROP_CHANCE) this.turnAround();
        }
      } else {
        this.edgeDecisionDone = false;
      }
    }

    // Saltar de vez en cuando (no si trae lodo encima)
    if (onGround && this.mud === 0 && time >= this.nextDecisionAt) {
      if (Math.random() < Enemy.JUMP_CHANCE) {
        this.setVelocityY(-Enemy.JUMP_FORCE);
        jumpFx(this.scene, this, 0.85);
      }
      this.nextDecisionAt = time + Phaser.Math.Between(1500, 3000);
    }

    // ¿Ve al mono? Entonces se enoja un rato (aunque lo pierda de vista un instante)
    if (this.mud === 0 && target && this.canSee(target)) this.angryUntil = time + Enemy.CHASE_MEMORY;
    if (this.mud > 0) this.angryUntil = 0; // enlodado se le baja el coraje
    const angry = time < this.angryUntil;

    // Mientras más lodo, más lento. Enojado, más rápido.
    const slow = 1 - this.mud / Enemy.MAX_MUD;
    const run = angry ? Enemy.CHASE_SPEED : 1;
    this.setVelocityX(this.direction * Enemy.SPEED * this.speedMultiplier * slow * run);
    this.setFlipX(this.direction === -1);
    this.setAngryLook(angry);

    // Sin lodo: animación de caminar (si hay arte real). Con lodo, setMud() ya puso su cuadro.
    if (this.mud === 0) playIfExists(this, animKey(this.dogTexture, 'walk'));
  }

  // =============== FROZEN ===============
  private updateFrozen(time: number) {
    // Quieta, salvo que el jugador la esté empujando (push() se llama cada frame
    // mientras la empuja; si deja de hacerlo, pushedUntil vence y se detiene).
    this.setVelocityX(time < this.pushedUntil ? this.pushDir * Enemy.PUSH_SPEED : 0);

    // En el último segundo tiembla: aviso de que está por escapar
    const remaining = this.frozenUntil - time;
    this.setAngle(remaining < 1000 ? Phaser.Math.Between(-6, 6) : 0);

    if (remaining <= 0) {
      // Escapa con casi todo el lodo, que se irá secando
      this.state = 'walk';
      this.setPushable(true);
      this.setAngle(0);
      this.setDogTexture();
      this.setMud(Enemy.MAX_MUD - 1);
      this.lastHitAt = time;
    }
  }

  // =============== ROLLING ===============
  private updateRolling() {
    if (this.body.blocked.left || this.body.blocked.right) {
      this.direction = this.body.blocked.left ? 1 : -1;
      this.bounces++;
      this.scene.cameras.main.shake(60, 0.004);
      playSfx(this.scene, 'sfx-bounce');
      if (this.bounces > Enemy.MAX_BOUNCES) return this.defeat();
    }

    // Si cae por abajo de la pantalla, se acabó
    if (this.y > this.scene.scale.height + 60) return this.defeat();

    this.setVelocityX(this.direction * Enemy.ROLL_SPEED);
    // Con arte real se usa la animación 'mudball-roll'; si no, giramos la figura
    // (es solo visual: el body sigue siendo una caja)
    this.setFlipX(this.direction === -1);
    // Con arte real: la bola rodando de SU raza; si no, la genérica; si tampoco, giramos la figura
    const animated =
      playIfExists(this, animKey(this.dogTexture, 'roll')) ||
      playIfExists(this, animKey(MUDBALL_TEXTURE, 'roll'));
    if (!animated) this.angle += this.direction * 12;
  }

  // =============== ACCIONES (las llama la escena) ===============

  // Un disparo de lodo del jugador lo tocó
  hit(time: number) {
    if (this.state === 'walk') {
      this.lastHitAt = time;
      this.nextMeltAt = time + Enemy.MELT_STEP;
      this.setMud(this.mud + 1);
      if (this.mud >= Enemy.MAX_MUD) this.freeze(time);
    } else if (this.state === 'frozen') {
      // Seguir disparándole a la bola la mantiene atrapada
      this.frozenUntil = time + Enemy.FROZEN_TIME;
    }
  }

  // El jugador camina contra la bola: se desliza lento mientras la empuje
  push(direction: 1 | -1, time: number) {
    if (this.state !== 'frozen') return;
    this.pushDir = direction;
    this.pushedUntil = time + 60; // ~4 frames de margen
  }

  // El jugador la pateó (tecla de lodo estando pegado a ella)
  kick(direction: 1 | -1) {
    if (this.state !== 'frozen') return;
    this.state = 'rolling';
    this.setPushable(true);
    this.direction = direction;
    this.bounces = 0;
    this.setAngle(0);
    playSfx(this.scene, 'sfx-kick');
  }

  // byBall = true  -> lo arrolló otra bola
  // byBall = false -> ERA la bola y terminó de rodar
  defeat(byBall = false) {
    if (this.state === 'dead') return;
    if (this.stars) this.clearStun();
    const wasRolling = this.state === 'rolling';
    this.unstick();
    this.state = 'dead';

    // Todo GameObject es un EventEmitter: avisamos a quien escuche (la escena)
    // sin que el enemigo tenga que saber nada de puntajes.
    this.emit('defeated', byBall);
    this.disableBody(false, false); // sin física, pero aún visible para la animación

    // Un perro arrollado muestra su pose de derrota (si hay arte real).
    // Una bola que se rompe tras rodar se queda como bola.
    // (Antes se revisaba la textura, pero ahora la bola y el perro están en la MISMA hoja.)
    this.anims.stop();
    if (!wasRolling) playIfExists(this, animKey(this.dogTexture, 'defeated'));

    this.scene.tweens.add({
      targets: this,
      y: this.y - 60,
      angle: this.angle + 360,
      alpha: 0,
      scale: 0.4 * CHAR_SCALE,
      duration: 450,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy()
    });
  }

  // Chicle: queda pegado al piso unos segundos (solo si está caminando)
  stick(time: number, ms: number): boolean {
    if (this.state !== 'walk') return false;
    this.stuckUntil = time + ms;
    this.angryUntil = 0;
    if (!this.gumBlob) {
      this.gumBlob = this.scene.add.image(this.x, this.body.bottom - 6, 'gum-blob').setDepth(this.depth + 1);
      this.scene.tweens.add({ targets: this.gumBlob, scale: { from: 0.2, to: CHAR_SCALE }, duration: 200, ease: 'Back.easeOut' });
    }
    return true;
  }

  // Tapa de bote: queda aturdido unos segundos (solo si está caminando)
  stun(time: number, ms: number): boolean {
    if (this.state !== 'walk') return false;
    this.stunUntil = time + ms;
    this.angryUntil = 0;
    this.setAngryLook(false);
    this.setVelocityX(0);
    if (!this.stars) {
      this.stars = this.scene.add
        .text(this.x, this.body.top - 2, '★ ★ ★', { fontFamily: FONT, fontSize: '14px', color: '#ffe066', stroke: '#3a1d0a', strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setDepth(this.depth + 1);
    }
    return true;
  }

  private clearStun() {
    this.stunUntil = 0;
    this.stars?.destroy();
    this.stars = undefined;
    this.anims.resume();
  }

  private unstick() {
    this.stuckUntil = 0;
    this.anims.resume();
    this.gumBlob?.destroy();
    this.gumBlob = undefined;
  }

  // Pescado: el aroma lo manda volando lejos (cuenta como derrotado)
  blowAway(direction: 1 | -1) {
    if (this.state === 'dead') return;
    if (this.stars) this.clearStun();
    this.unstick();
    this.state = 'dead';
    this.emit('defeated', true);
    this.disableBody(false, false);
    this.anims.stop();
    playIfExists(this, animKey(this.dogTexture, 'defeated')); // pose de golpeado
    this.clearTint();
    this.scene.tweens.add({
      targets: this,
      x: this.x + direction * 420,
      y: this.y - 260,
      angle: direction * 900,
      alpha: 0,
      duration: 800,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy()
    });
  }

  // =============== AYUDANTES ===============

  private freeze(time: number) {
    this.unstick();
    if (this.stars) this.clearStun();
    this.state = 'frozen';
    this.angryUntil = 0;
    this.setAngryLook(false);
    this.frozenUntil = time + Enemy.FROZEN_TIME;
    this.anims.stop(); // si no, la animación del perro volvería a poner su textura
    // Con arte real: la bola con la cara de SU raza (cuadro 'trapped' de su hoja).
    // Sin arte: la bola genérica generada con Graphics.
    if (!playIfExists(this, animKey(this.dogTexture, 'trapped'))) this.setTexture(MUDBALL_TEXTURE);
    fitBody(this, BODY.MUDBALL.width, BODY.MUDBALL.height);
    this.clearTint();
    // pushable = false: otros cuerpos dinámicos (el jugador) no la mueven al chocar;
    // rebotan contra ella. Así se puede pisar como una plataforma y el empuje
    // lo controlamos nosotros con push(). OJO: no usamos immovable, porque un
    // cuerpo immovable dejaría de chocar con las plataformas estáticas y se caería.
    this.setPushable(false);
    playSfx(this.scene, 'sfx-trapped'); // ¡plop! quedó atrapado
  }

  private setDogTexture() {
    this.anims.stop();
    this.setTexture(this.dogTexture);
    fitBody(this, BODY.ENEMY.width, BODY.ENEMY.height);
  }

  // Cambia el nivel de lodo.
  //  - Con arte real: muestra el cuadro 'mud1', 'mud2' o 'mud3' de su raza.
  //  - Sin arte: tint que va del color del perro -> café lodo.
  //    (tint MULTIPLICA el color: blanco 0xffffff = sin cambio; por eso el
  //     punto de partida es blanco y no el color de la raza)
  private setMud(value: number) {
    this.mud = Phaser.Math.Clamp(value, 0, Enemy.MAX_MUD);
    this.tintedAngry = false; // de aquí en adelante el tint lo decide el lodo

    if (this.mud > 0 && playIfExists(this, animKey(this.dogTexture, `mud${this.mud}`))) {
      this.clearTint();
      return;
    }
    if (this.mud === 0) {
      this.clearTint();
      return;
    }
    const t = (this.mud / Enemy.MAX_MUD) * 100;
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(0xffffff),
      Phaser.Display.Color.ValueToColor(THEME.colors.mud),
      100,
      t
    );
    this.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
  }

  // "Visión": el mono está ENFRENTE (hacia donde camina), cerca y en el mismo piso.
  // Es una regla simple, sin rayos: las plataformas se pueden atravesar desde abajo,
  // así que no hay paredes que tapen la vista dentro de un mismo piso.
  private canSee(target: Phaser.Physics.Arcade.Sprite) {
    if (!target.active || !target.visible) return false;
    const tb = target.body as Phaser.Physics.Arcade.Body;
    const dx = tb.center.x - this.body.center.x;
    const inFront = Math.sign(dx) === this.direction;
    const sameFloor = Math.abs(tb.bottom - this.body.bottom) <= Enemy.SIGHT_HEIGHT;
    return inFront && sameFloor && Math.abs(dx) <= Enemy.SIGHT_RANGE;
  }

  // Enojado: tinte rojo y la animación de caminar más rápida (parece que corre).
  // Solo toca el tint si él lo puso, para no borrar el tint del lodo (arte provisional).
  private setAngryLook(angry: boolean) {
    this.anims.timeScale = angry ? Enemy.CHASE_SPEED : 1;
    if (angry && !this.tintedAngry) {
      this.setTint(Enemy.ANGRY_TINT);
      this.tintedAngry = true;
    } else if (!angry && this.tintedAngry) {
      this.clearTint();
      this.tintedAngry = false;
    }
  }

  private turnAround() {
    this.direction = this.direction === 1 ? -1 : 1;
  }

  // "Sensor": ¿hay plataforma justo enfrente y abajo de sus pies?
  private hasGroundAhead() {
    const probeX = this.x + this.direction * (this.body.width / 2 + 4);
    const probeY = this.body.bottom + 4;
    const bodies = this.scene.physics.overlapRect(probeX - 2, probeY - 2, 4, 4, false, true);
    return bodies.length > 0;
  }
}
