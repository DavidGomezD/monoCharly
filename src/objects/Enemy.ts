import Phaser from 'phaser';

// Estados del enemigo (una "máquina de estados"):
//   walk    -> camina; puede tener algo de nieve encima (0..MAX_SNOW-1)
//   frozen  -> es una bola de nieve SÓLIDA: se puede pisar y empujar; con Z sale rodando
//   rolling -> rueda, rebota en paredes y elimina a otros enemigos
//   dead    -> derrotado (se anima y desaparece)
export type EnemyState = 'walk' | 'frozen' | 'rolling' | 'dead';

const ENEMY_COLOR = 0xff004d;
const SNOW_COLOR = 0xe8f6ff;

export class Enemy extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  // --- Caminar ---
  static readonly SPEED = 90;
  static readonly JUMP_FORCE = 560;
  static readonly JUMP_CHANCE = 0.35;   // probabilidad de saltar en cada "decisión"
  static readonly DROP_CHANCE = 0.4;    // probabilidad de dejarse caer en una orilla

  // --- Nieve ---
  static readonly MAX_SNOW = 4;         // disparos para convertirlo en bola
  static readonly MELT_DELAY = 1200;    // ms sin recibir disparos antes de empezar a derretirse
  static readonly MELT_STEP = 700;      // ms para perder un nivel de nieve
  static readonly FROZEN_TIME = 5000;   // ms que dura como bola antes de escapar
  static readonly PUSH_SPEED = 70;      // px/s al empujar la bola caminando (lento a propósito)

  // --- Rodar ---
  static readonly ROLL_SPEED = 460;
  static readonly MAX_BOUNCES = 4;      // rebotes en pared antes de romperse

  state: EnemyState = 'walk';
  private snow = 0;
  private direction: 1 | -1;
  private lastHitAt = 0;
  private nextMeltAt = 0;
  private frozenUntil = 0;
  private bounces = 0;
  private nextDecisionAt = 0;
  private edgeDecisionDone = false;
  private pushDir: 1 | -1 = 1;
  private pushedUntil = 0;
  // Multiplicador de velocidad al caminar (vuelta 2, 3...). Se recibe en el
  // constructor como una "prop": las constantes estáticas no cambian.
  private readonly speedMultiplier: number;

  constructor(scene: Phaser.Scene, x: number, y: number, speedMultiplier = 1) {
    // Textura BLANCA + tint de color: así podemos "pintarlo" de nieve gradualmente.
    super(scene, x, y, 'enemy');
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setTint(ENEMY_COLOR);
    this.speedMultiplier = speedMultiplier;

    this.direction = Phaser.Math.Between(0, 1) === 0 ? -1 : 1;
    this.nextDecisionAt = scene.time.now + Phaser.Math.Between(1500, 3000);
  }

  get isAlive() {
    return this.state !== 'dead';
  }

  // Solo hace daño si camina sin nada de nieve encima
  get isHarmful() {
    return this.state === 'walk' && this.snow === 0;
  }

  // Lo llama el grupo automáticamente (runChildUpdate: true) en cada frame.
  update(time: number) {
    switch (this.state) {
      case 'walk':    return this.updateWalk(time);
      case 'frozen':  return this.updateFrozen(time);
      case 'rolling': return this.updateRolling();
      case 'dead':    return;
    }
  }

  // =============== WALK ===============
  private updateWalk(time: number) {
    // Derretirse poco a poco si dejan de dispararle
    if (this.snow > 0 && time - this.lastHitAt > Enemy.MELT_DELAY && time >= this.nextMeltAt) {
      this.setSnow(this.snow - 1);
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

    // Saltar de vez en cuando (no si trae nieve encima)
    if (onGround && this.snow === 0 && time >= this.nextDecisionAt) {
      if (Math.random() < Enemy.JUMP_CHANCE) this.setVelocityY(-Enemy.JUMP_FORCE);
      this.nextDecisionAt = time + Phaser.Math.Between(1500, 3000);
    }

    // Mientras más nieve, más lento
    const slow = 1 - this.snow / Enemy.MAX_SNOW;
    this.setVelocityX(this.direction * Enemy.SPEED * this.speedMultiplier * slow);
    this.setFlipX(this.direction === -1);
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
      // Escapa con casi toda la nieve, que se irá derritiendo
      this.state = 'walk';
      this.setPushable(true);
      this.setAngle(0);
      this.setTexture('enemy');
      this.setSnow(Enemy.MAX_SNOW - 1);
      this.lastHitAt = time;
    }
  }

  // =============== ROLLING ===============
  private updateRolling() {
    if (this.body.blocked.left || this.body.blocked.right) {
      this.direction = this.body.blocked.left ? 1 : -1;
      this.bounces++;
      this.scene.cameras.main.shake(60, 0.004);
      if (this.bounces > Enemy.MAX_BOUNCES) return this.defeat();
    }

    // Si cae por abajo de la pantalla, se acabó
    if (this.y > this.scene.scale.height + 60) return this.defeat();

    this.setVelocityX(this.direction * Enemy.ROLL_SPEED);
    this.angle += this.direction * 12; // giro visual (el body sigue siendo una caja)
  }

  // =============== ACCIONES (las llama la escena) ===============

  // Una bola de nieve del jugador lo tocó
  hit(time: number) {
    if (this.state === 'walk') {
      this.lastHitAt = time;
      this.nextMeltAt = time + Enemy.MELT_STEP;
      this.setSnow(this.snow + 1);
      if (this.snow >= Enemy.MAX_SNOW) this.freeze(time);
    } else if (this.state === 'frozen') {
      // Seguir disparándole a la bola la mantiene congelada
      this.frozenUntil = time + Enemy.FROZEN_TIME;
    }
  }

  // El jugador camina contra la bola: se desliza lento mientras la empuje
  push(direction: 1 | -1, time: number) {
    if (this.state !== 'frozen') return;
    this.pushDir = direction;
    this.pushedUntil = time + 60; // ~4 frames de margen
  }

  // El jugador la pateó (Z estando pegado a ella)
  kick(direction: 1 | -1) {
    if (this.state !== 'frozen') return;
    this.state = 'rolling';
    this.setPushable(true);
    this.direction = direction;
    this.bounces = 0;
    this.setAngle(0);
  }

  // byBall = true  -> lo arrolló otra bola
  // byBall = false -> ERA la bola y terminó de rodar
  defeat(byBall = false) {
    if (this.state === 'dead') return;
    this.state = 'dead';

    // Todo GameObject es un EventEmitter: avisamos a quien escuche (la escena)
    // sin que el enemigo tenga que saber nada de puntajes.
    this.emit('defeated', byBall);
    this.disableBody(false, false); // sin física, pero aún visible para la animación

    this.scene.tweens.add({
      targets: this,
      y: this.y - 60,
      angle: this.angle + 360,
      alpha: 0,
      scale: 0.4,
      duration: 450,
      ease: 'Quad.easeOut',
      onComplete: () => this.destroy()
    });
  }

  // =============== AYUDANTES ===============

  private freeze(time: number) {
    this.state = 'frozen';
    this.frozenUntil = time + Enemy.FROZEN_TIME;
    this.setTexture('snowball');
    this.clearTint();
    // pushable = false: otros cuerpos dinámicos (el jugador) no la mueven al chocar;
    // rebotan contra ella. Así se puede pisar como una plataforma y el empuje
    // lo controlamos nosotros con push(). OJO: no usamos immovable, porque un
    // cuerpo immovable dejaría de chocar con las plataformas estáticas y se caería.
    this.setPushable(false);
  }

  // Cambia el nivel de nieve y mezcla el color: rojo -> blanco
  private setSnow(value: number) {
    this.snow = Phaser.Math.Clamp(value, 0, Enemy.MAX_SNOW);
    const t = (this.snow / Enemy.MAX_SNOW) * 100;
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(ENEMY_COLOR),
      Phaser.Display.Color.ValueToColor(SNOW_COLOR),
      100,
      t
    );
    this.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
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
