import Phaser from 'phaser';
import { animKey } from '../assets';
import { FONT, CHAR_SCALE } from '../constants';
import { THEME } from '../theme';
import { fitBody, placeOnFeet, playIfExists } from './spriteUtils';
import { playSfx } from '../systems/sfx';
import { jumpFx, landFx } from '../systems/jumpFx';

// JEFE FINAL: el dóberman con collar de púas.
//
// Solo le hacen daño las BOLAS RODANDO (la escena llama takeHit()). El lodo no le hace nada.
// Para tener bolas, el jugador necesita perros normales: por eso uno de sus ataques
// es aullar para llamar a la pandilla.
//
// Es una máquina de estados, igual que Enemy, pero con ataques:
//   intro -> idle -> (elige ataque) -> ... -> idle -> ...
//   ataques: howl (aullido), charge (embestida), jump (salto aplastante), shake (púas)
// Cada ataque tiene un AVISO antes ("telegraph") para que el jugador pueda reaccionar.
//
// Fases según la vida:  1 = 100-60 %   2 = 60-30 %   3 = menos de 30 % (furioso)

type BossState =
  | 'intro' | 'idle'
  | 'chargePrep' | 'charge'
  | 'jumpPrep' | 'jump'
  | 'howl'
  | 'shakePrep'
  | 'dizzy' | 'hurt' | 'dead';
type Attack = 'howl' | 'charge' | 'jump' | 'shake';

// Lo que el jefe le pide a la escena (callbacks, como props de un componente)
export interface BossHooks {
  minionCount(): number;                  // perros normales vivos
  spawnMinions(count: number): void;      // aullido: que caigan perros
  onHealthChange(hp: number, max: number): void;
  onDefeated(): void;
}

export class Boss extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;

  static readonly TEXTURE = 'boss-doberman';
  static readonly MAX_HP = 8;              // bolas para derrotarlo
  static readonly BODY = { width: 64, height: 54 };

  static readonly WALK_SPEED = 55;
  static readonly CHARGE_SPEED = 430;
  static readonly JUMP_FORCE = 820;
  static readonly MAX_MINIONS = 3;
  static readonly SPIKES = 6;
  static readonly SPIKE_SPEED = 260;
  static readonly WAVE_SPEED = 330;

  // Tiempos (ms)
  static readonly INTRO_TIME = 1400;
  static readonly REST = [1500, 1100, 700]; // descanso entre ataques por fase
  static readonly CHARGE_PREP = 750;
  static readonly JUMP_PREP = 350;
  static readonly HOWL_TIME = 1000;
  static readonly SHAKE_PREP = 600;
  static readonly DIZZY_TIME = 2000;
  static readonly HURT_TIME = 450;
  static readonly INVULNERABLE = 900;

  readonly spikes: Phaser.Physics.Arcade.Group;
  readonly waves: Phaser.Physics.Arcade.Group;

  private hp = Boss.MAX_HP;
  private bossState: BossState = 'intro';
  private stateUntil = 0;
  private facing: 1 | -1 = -1;
  private lastAttack: Attack | null = null;
  private airborne = false;
  private invulnerableUntil = 0;
  private secondRingAt = -1;
  private ringAngle = 0;
  private enraged = false;
  private stars?: Phaser.GameObjects.Text;
  private readonly target: Phaser.Physics.Arcade.Sprite;
  private readonly hooks: BossHooks;

  constructor(scene: Phaser.Scene, x: number, footY: number, target: Phaser.Physics.Arcade.Sprite, hooks: BossHooks) {
    super(scene, x, footY, Boss.TEXTURE);
    this.target = target;
    this.hooks = hooks;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setScale(CHAR_SCALE); // mismo aumento que el mono y los perros
    fitBody(this, Boss.BODY.width, Boss.BODY.height);
    placeOnFeet(this, x, footY);
    this.setCollideWorldBounds(true);
    this.setDepth(15);

    this.spikes = scene.physics.add.group({ allowGravity: false });
    this.waves = scene.physics.add.group({ allowGravity: false });
  }

  get isAlive() {
    return this.bossState !== 'dead';
  }

  // Tocarlo duele, salvo mareado, golpeado o derrotado
  get isHarmful() {
    return !['dizzy', 'hurt', 'dead', 'intro'].includes(this.bossState);
  }

  get phase(): 1 | 2 | 3 {
    const ratio = this.hp / Boss.MAX_HP;
    return ratio > 0.6 ? 1 : ratio > 0.3 ? 2 : 3;
  }

  // ===================== CICLO =====================

  update(time: number) {
    if (!this.active) return;
    if (this.stateUntil === 0) this.stateUntil = time + Boss.INTRO_TIME; // primer frame
    this.cleanupProjectiles();
    this.updateStars();

    const onGround = this.body.blocked.down || this.body.touching.down;
    const speedUp = this.enraged ? 1.3 : 1;

    switch (this.bossState) {
      case 'intro':
        this.setVelocityX(0);
        this.pose('idle');
        if (time >= this.stateUntil) this.toIdle(time);
        break;

      case 'idle':
        // Se acerca despacio al mono por su piso, mirándolo
        this.faceTarget();
        this.setVelocityX(this.facing * Boss.WALK_SPEED * speedUp);
        this.pose('walk');
        if (time >= this.stateUntil && onGround) this.startAttack(time);
        break;

      case 'chargePrep':
        this.setVelocityX(0);
        this.pose('paw');
        this.x += Math.sin(time / 25) * 0.8; // tiembla: ¡ahí viene!
        if (time >= this.stateUntil) {
          this.bossState = 'charge';
          this.stateUntil = time + 3500; // por seguridad, por si nunca choca
          playSfx(this.scene, 'sfx-kick');
        }
        break;

      case 'charge':
        this.setVelocityX(this.facing * Boss.CHARGE_SPEED * speedUp);
        this.pose('run');
        if (this.body.blocked.left || this.body.blocked.right) this.getDizzy(time);
        else if (time >= this.stateUntil) this.toIdle(time);
        break;

      case 'jumpPrep':
        this.setVelocityX(0);
        this.pose('paw');
        this.setScale(1.1 * CHAR_SCALE, 0.85 * CHAR_SCALE); // se agacha
        if (time >= this.stateUntil) this.leap();
        break;

      case 'jump':
        this.pose('jump');
        if (!onGround) this.airborne = true;
        else if (this.airborne) this.land(time);
        break;

      case 'howl':
        this.setVelocityX(0);
        this.pose('howl');
        if (time >= this.stateUntil) {
          const missing = Boss.MAX_MINIONS - this.hooks.minionCount();
          this.hooks.spawnMinions(Math.max(1, Math.min(missing, this.enraged ? 3 : 2)));
          this.toIdle(time);
        }
        break;

      case 'shakePrep':
        this.setVelocityX(0);
        this.pose('shake');
        this.angle = Math.sin(time / 30) * 10; // se sacude como perro mojado
        this.setTint(Math.floor(time / 80) % 2 ? 0xffe08a : 0xffffff); // el collar "brilla"
        if (time >= this.stateUntil && this.secondRingAt < 0) {
          this.angle = 0;
          this.clearTint();
          this.fireSpikes(this.ringAngle);
          if (this.enraged) this.secondRingAt = time + 300; // furioso: segunda ronda
          else this.toIdle(time);
        }
        if (this.secondRingAt > 0 && time >= this.secondRingAt) {
          this.fireSpikes(this.ringAngle + Math.PI / 6); // girada 30°: tapa los huecos
          this.secondRingAt = -1;
          this.toIdle(time);
        }
        break;

      case 'dizzy':
        this.setVelocityX(0);
        this.pose('dizzy');
        if (time >= this.stateUntil) this.toIdle(time);
        break;

      case 'hurt':
        this.pose('hurt');
        if (time >= this.stateUntil) this.toIdle(time);
        break;

      case 'dead':
        break;
    }

    // Parpadeo mientras es invulnerable
    if (this.bossState !== 'dead') this.setAlpha(time < this.invulnerableUntil && Math.floor(time / 70) % 2 ? 0.4 : 1);
    if (this.bossState !== 'jumpPrep' && this.bossState !== 'dead') this.setScale(CHAR_SCALE);
    this.setFlipX(this.facing === -1);
    if (this.enraged && this.bossState !== 'shakePrep' && !this.isTinted) this.setTint(0xff9a9a);
  }

  // ===================== GOLPES =====================

  // Una bola rodando lo tocó. Devuelve true si le hizo daño.
  takeHit(time: number): boolean {
    if (this.bossState === 'dead' || this.bossState === 'intro' || time < this.invulnerableUntil) return false;
    this.hp -= 1;
    this.hooks.onHealthChange(this.hp, Boss.MAX_HP);
    this.invulnerableUntil = time + Boss.INVULNERABLE;
    this.clearStars();
    this.angle = 0;
    this.secondRingAt = -1;
    this.scene.cameras.main.shake(180, 0.012);

    if (this.hp <= 0) {
      this.die();
      return true;
    }
    if (this.phase === 3 && !this.enraged) this.enrage();

    this.bossState = 'hurt';
    this.stateUntil = time + Boss.HURT_TIME;
    this.setVelocity(-this.facing * 160, -260); // retrocede del golpe
    return true;
  }

  // ===================== ATAQUES =====================

  private startAttack(time: number) {
    const attack = this.chooseAttack();
    this.lastAttack = attack;
    this.faceTarget();
    switch (attack) {
      case 'howl':
        this.bossState = 'howl';
        this.stateUntil = time + Boss.HOWL_TIME;
        this.say('¡AUUUU!');
        break;
      case 'charge':
        this.bossState = 'chargePrep';
        this.stateUntil = time + Boss.CHARGE_PREP;
        this.say('¡GRRR!');
        break;
      case 'jump':
        this.bossState = 'jumpPrep';
        this.stateUntil = time + Boss.JUMP_PREP;
        break;
      case 'shake':
        this.bossState = 'shakePrep';
        this.stateUntil = time + Boss.SHAKE_PREP;
        this.ringAngle = Math.random() * Math.PI * 2; // el hueco seguro cambia cada vez
        this.secondRingAt = -1;
        break;
    }
  }

  private chooseAttack(): Attack {
    const minions = this.hooks.minionCount();
    // Sin perros no hay bolas: si no queda ninguno, aúlla sí o sí
    if (minions === 0 && this.lastAttack !== 'howl') return 'howl';

    const options: Attack[] = ['charge'];
    if (minions < Boss.MAX_MINIONS) options.push('howl');
    if (this.phase >= 2) options.push('jump', 'shake');
    const fresh = options.filter((a) => a !== this.lastAttack); // no repetir el mismo dos veces
    return Phaser.Utils.Array.GetRandom(fresh.length ? fresh : options);
  }

  // Salto calculado para caer donde está el mono (física de tiro parabólico)
  private leap() {
    const g = this.scene.physics.world.gravity.y;
    const tb = this.target.body as Phaser.Physics.Arcade.Body;
    const vy = -Boss.JUMP_FORCE;
    const dy = tb.bottom - this.body.bottom;              // < 0: el mono está más arriba
    const disc = vy * vy + 2 * g * dy;
    const t = disc > 0 ? (-vy + Math.sqrt(disc)) / g : -vy / g;
    const vx = Phaser.Math.Clamp((tb.center.x - this.body.center.x) / t, -520, 520);
    this.setScale(CHAR_SCALE);
    this.setVelocity(vx, vy);
    jumpFx(this.scene, this, 1.8); // el jefe levanta más polvo
    this.airborne = false;
    this.bossState = 'jump';
    this.facing = vx < 0 ? -1 : 1;
  }

  // Al caer: temblor y dos ondas de polvo que corren por el piso
  private land(time: number) {
    this.setVelocityX(0);
    this.scene.cameras.main.shake(220, 0.014);
    landFx(this.scene, this, 1.8);
    playSfx(this.scene, 'sfx-bounce');
    const y = this.body.bottom - 10;
    for (const dir of [-1, 1]) {
      const wave = this.waves.create(this.body.center.x + dir * 30, y, 'boss-wave') as Phaser.Physics.Arcade.Sprite;
      wave.setVelocityX(dir * Boss.WAVE_SPEED).setFlipX(dir === -1).setData('born', time).setDepth(14);
      this.scene.tweens.add({ targets: wave, alpha: 0, duration: 900, onComplete: () => wave.destroy() });
    }
    this.toIdle(time);
  }

  // 6 púas desde el centro hacia afuera, repartidas en círculo
  private fireSpikes(offset: number) {
    playSfx(this.scene, 'sfx-throw');
    const cx = this.body.center.x;
    const cy = this.body.center.y - 6;
    for (let i = 0; i < Boss.SPIKES; i++) {
      const angle = offset + (i * Math.PI * 2) / Boss.SPIKES;
      const spike = this.spikes.create(cx, cy, 'boss-spike') as Phaser.Physics.Arcade.Sprite;
      spike.setRotation(angle).setDepth(16);
      (spike.body as Phaser.Physics.Arcade.Body).setSize(10, 10);
      this.scene.physics.velocityFromRotation(angle, Boss.SPIKE_SPEED * (this.enraged ? 1.2 : 1), spike.body!.velocity);
    }
  }

  private getDizzy(time: number) {
    this.bossState = 'dizzy';
    this.stateUntil = time + Boss.DIZZY_TIME;
    this.setVelocityX(0);
    this.scene.cameras.main.shake(250, 0.016);
    playSfx(this.scene, 'sfx-bounce');
    this.stars = this.scene.add
      .text(this.x, this.y - 50, '★ ✦ ★', { fontFamily: FONT, fontSize: '18px', color: '#ffe066', stroke: '#000', strokeThickness: 3 })
      .setOrigin(0.5)
      .setDepth(60);
  }

  private enrage() {
    this.enraged = true;
    this.setTint(0xff9a9a);
    this.say('¡SE ENFURECE!', THEME.colors.danger, 26);
  }

  private die() {
    this.bossState = 'dead';
    this.setVelocity(0, 0);
    this.body.enable = false;
    this.clearTint();
    this.setAlpha(1);
    this.spikes.clear(true, true);
    this.waves.clear(true, true);
    playSfx(this.scene, 'sfx-defeat');
    // Con arte real, el cuadro 'derrotado' ya está acostado; sin arte, giramos la figura
    const lying = playIfExists(this, animKey(Boss.TEXTURE, 'defeated'));
    this.scene.tweens.add({
      targets: this,
      y: this.y + 8,
      angle: lying ? 0 : this.facing * -90,
      duration: 500,
      ease: 'Bounce.easeOut',
      onComplete: () => this.hooks.onDefeated()
    });
  }

  // ===================== AYUDANTES =====================

  private toIdle(time: number) {
    this.bossState = 'idle';
    this.stateUntil = time + Boss.REST[this.phase - 1];
    this.clearStars();
    this.angle = 0;
    if (!this.enraged) this.clearTint();
  }

  private faceTarget() {
    this.facing = this.target.x < this.x ? -1 : 1;
  }

  // Con arte real: animación de la hoja. Sin arte: se queda la figura provisional.
  private pose(name: string) {
    playIfExists(this, animKey(Boss.TEXTURE, name));
  }

  private say(text: string, color = THEME.colors.danger, size = 20) {
    const label = this.scene.add
      .text(this.x, this.y - 56, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000000', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(60);
    this.scene.tweens.add({ targets: label, y: label.y - 30, alpha: 0, delay: 500, duration: 600, onComplete: () => label.destroy() });
  }

  private updateStars() {
    if (this.stars) this.stars.setPosition(this.x, this.y - 50).setAngle(Math.sin(this.scene.time.now / 150) * 15);
  }

  private clearStars() {
    this.stars?.destroy();
    this.stars = undefined;
  }

  private cleanupProjectiles() {
    const { width, height } = this.scene.scale;
    for (const obj of this.spikes.getChildren()) {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      if (s.x < -20 || s.x > width + 20 || s.y < -20 || s.y > height + 20) s.destroy();
    }
  }
}
