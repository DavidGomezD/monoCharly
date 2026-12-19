import Phaser from 'phaser';
import { animKey } from '../assets';
import { BODY, CHAR_SCALE } from '../constants';
import { fitBody, placeOnFeet, playIfExists } from './spriteUtils';
import { Action } from '../input/controls';
import { InputSource } from '../input/InputSource';
import { playSfx } from '../systems/sfx';
import { CHARACTER_DEPTH, jumpFx, landFx } from '../systems/jumpFx';

// El jugador: un mono que lanza bolas de lodo.
// Extiende Arcade.Sprite: ES un sprite con físicas, y además sabe moverse,
// saltar y disparar. La escena solo lo crea y le dice "actualízate" cada frame.
// (Es como sacar un componente grande de React a su propio archivo.)
export class Player extends Phaser.Physics.Arcade.Sprite {
  // Le decimos a TypeScript que nuestro body siempre es dinámico (no estático)
  declare body: Phaser.Physics.Arcade.Body;

  // Números del "game feel": juega con ellos y ve cómo cambia la sensación.
  static readonly SPEED = 220;
  static readonly JUMP_FORCE = 560;
  static readonly SHOT_SPEED = 520;    // velocidad horizontal del disparo
  static readonly SHOT_LIFE = 450;     // ms que dura en pantalla (alcance corto)
  static readonly SHOT_COOLDOWN = 180; // ms mínimos entre disparos
  static readonly MAX_SHOTS = 4;       // máximo de disparos en pantalla
  // Altura de salida del disparo, medida desde los PIES (no desde el centro del dibujo).
  // 18 px ≈ media altura de un perro (su caja mide 34): el lodo sube ~16 px en su arco
  // y aun así sigue pasando a la altura de sus cuerpos.
  static readonly SHOT_HEIGHT = 22; // 18 x CHAR_SCALE (los perros también crecieron)
  static readonly INVULNERABLE_TIME = 1500; // ms de invulnerabilidad tras recibir daño

  // Público: la escena lo necesitará para los choques con enemigos (lección 3)
  readonly shots: Phaser.Physics.Arcade.Group;

  // "Callback prop": la escena le pasa una función que intenta patear una bola
  // pegada al jugador. Si devuelve true, ese disparo se convierte en patada.
  // Es como <Player onKick={...} /> en React: el jugador no conoce a los enemigos,
  // solo avisa "quiero disparar hacia acá" y la escena decide.
  onKickAttempt: ((facing: 1 | -1) => boolean) | null = null;
  // Tapas de bote: la escena conecta TrashLids.lidAction. Va ANTES que el lodo y la patada.
  onLidAction: ((justPressed: boolean) => 'held' | 'picked' | 'thrown' | null) | null = null;

  // Una tecla por ACCIÓN (izquierda, derecha, saltar, lanzar). Cuál tecla es
  // cada una lo decide la configuración de controles (src/input/controls.ts).
  // Teclado + control juntos: Player solo pregunta por ACCIONES
  private readonly controls: InputSource; // (no "input": ese nombre ya lo usa GameObject)
  // Multiplicador de velocidad al caminar (el refresco lo sube un rato)
  speedBoost = 1;
  private facing: 1 | -1 = 1;  // 1 = derecha, -1 = izquierda
  private nextShotAt = 0;      // momento (ms) en que se puede volver a disparar
  private invulnerableUntil = 0;
  private lastThrowAt = -Infinity; // para la animación 'throw'
  private lastHurtAt = -Infinity;  // para la animación 'hurt'
  private lastKickAt = -Infinity;  // para la animación 'kick'
  private landedAt = -Infinity;    // para la pose de aterrizaje
  private celebrating = false;     // nivel terminado: baile de victoria
  private lastLidThrowAt = -Infinity; // para la animación 'throw-lid'
  // Lo prende TrashLids mientras el mono carga una tapa: usa las poses "con tapa"
  carryingLid = false;
  private dropUntil = -Infinity;   // mientras time < dropUntil, atraviesa la plataforma de abajo

  // --- Squash & stretch (solo visual) ---
  // Escala VISUAL, separada de la física. Si escaláramos el sprite directamente,
  // Arcade Physics también encogería la caja de colisión: al aplastarse al aterrizar,
  // sus pies se despegarían del piso y el personaje "temblaría".
  // Por eso la escala solo se aplica justo antes de DIBUJAR y se quita antes de la física.
  static readonly LAND_SQUASH = { x: 1.3, y: 0.72 }; // al aterrizar: ancho y bajito
  static readonly JUMP_STRETCH = { x: 0.78, y: 1.25 }; // al saltar: delgado y alto
  static readonly SQUASH_TIME = 140;                   // ms para volver a la forma normal
  static readonly MIN_LAND_SPEED = 250;                // caídas más suaves no aplastan
  private readonly visualScale = { x: 1, y: 1 };
  private visualOffsetY = 0;
  private wasOnGround = true;
  private lastFallSpeed = 0;

  // Clave de la textura y prefijo de sus animaciones ('monkey-walk', 'monkey-jump'...)
  static readonly TEXTURE = 'monkey';
  static readonly THROW_ANIM_TIME = 200; // ms que se ve la pose de lanzar
  static readonly HURT_ANIM_TIME = 400;  // ms que se ve la pose de golpe
  static readonly LAND_ANIM_TIME = 90;   // ms que se ve agachado al aterrizar
  // Bajar de una plataforma: cuánto tiempo la ignora. Alcanza para atravesarla
  // (24 px) pero no para pasarse también la de abajo (está a 120 px).
  static readonly DROP_TIME = 220;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, Player.TEXTURE);

    // Un sprite creado con "new" no aparece solo: hay que agregarlo
    // a la escena (para dibujarlo) y al mundo de físicas (para que tenga body).
    scene.add.existing(this);
    scene.physics.add.existing(this);
    // Capa de personajes: arriba del fondo, para que el polvo del salto quede DETRÁS de ellos
    this.setDepth(CHARACTER_DEPTH);

    this.setCollideWorldBounds(true);
    this.setScale(CHAR_SCALE); // más grande en pantalla; la caja crece igual
    // La caja de colisión es fija aunque el dibujo cambie de tamaño
    fitBody(this, BODY.PLAYER.width, BODY.PLAYER.height);
    // (x, y) son los PIES: así no importa si el dibujo mide 42 o 64 px de alto
    placeOnFeet(this, x, y);

    // Controles (teclado y control)
    this.controls = new InputSource(scene);

    // Pool de disparos: se reciclan en vez de crearse y destruirse.
    this.shots = scene.physics.add.group({
      defaultKey: 'mud',
      maxSize: Player.MAX_SHOTS
    });

    // Squash & stretch: engancharnos al ciclo de cada frame de la escena.
    //   PRE_UPDATE  (antes de la física) -> quitar la escala visual
    //   POST_UPDATE (después de la física, antes de dibujar) -> ponerla
    // Así la física siempre ve al jugador a escala 1 y la pantalla lo ve deformado.
    // Es como separar el "estado" del "render" en React.
    scene.events.on(Phaser.Scenes.Events.PRE_UPDATE, this.removeVisualScale, this);
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.applyVisualScale, this);
    // Al destruirse (p. ej. al reiniciar la escena) dejamos de escuchar,
    // como el "cleanup" de un useEffect: si no, quedarían listeners huérfanos.
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      scene.events.off(Phaser.Scenes.Events.PRE_UPDATE, this.removeVisualScale, this);
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.applyVisualScale, this);
    });
  }

  // La escena llama esto en su update(), ~60 veces por segundo.
  update(time: number) {
    this.controls.update(); // leer teclado y control UNA vez por frame
    this.handleMovement();
    this.handleJump();
    this.handleDrop(time);
    this.handleShooting(time);
    this.cleanupShots(time);
    this.updateAnimation(time);
    this.checkLanding(time);
  }

  // ¿Se acaba de presionar la tecla de esta acción? (una vez por pulsación)
  justPressed(action: Action) {
    return this.controls.justPressed(action);
  }

  // ---------- Comportamientos ----------

  private handleMovement() {
    const speed = Player.SPEED * this.speedBoost;
    if (this.controls.isDown('left')) {
      this.setVelocityX(-speed);
      this.setFlipX(true);
      this.facing = -1;
    } else if (this.controls.isDown('right')) {
      this.setVelocityX(speed);
      this.setFlipX(false);
      this.facing = 1;
    } else {
      this.setVelocityX(0);
    }
  }

  // ↓ estando parado en una plataforma: la atraviesa y cae al piso de abajo.
  // La escena pregunta isDroppingThrough() en el collider con las plataformas.
  private handleDrop(time: number) {
    if (time < this.dropUntil || !this.isOnGround() || !this.controls.wantsDrop()) return;
    if (this.controls.isDown('jump')) return; // saltar tiene prioridad
    this.dropUntil = time + Player.DROP_TIME;
    this.setVelocityY(60); // un empujoncito hacia abajo para despegarse
  }

  isDroppingThrough(time: number) {
    return time < this.dropUntil;
  }

  private handleJump() {
    // Solo salta si está en el piso. JustDown evita saltos en bucle.
    if (this.controls.justPressed('jump') && this.isOnGround()) {
      this.setVelocityY(-Player.JUMP_FORCE);
      jumpFx(this.scene, this); // líneas de aire y polvito, como caricatura
      this.squash(Player.JUMP_STRETCH.x, Player.JUMP_STRETCH.y);
      playSfx(this.scene, 'sfx-jump');
    }
  }

  private handleShooting(time: number) {
    // Tapa de bote: tomarla, cargarla (no sale lodo) o lanzarla
    const lid = this.onLidAction?.(this.controls.justPressed('shoot')) ?? null;
    if (lid) {
      if (lid !== 'held') this.nextShotAt = time + Player.SHOT_COOLDOWN * 2; // que no salga lodo pegado
      if (lid === 'thrown') this.lastLidThrowAt = time;                      // pose de lanzar la tapa
      return;
    }
    // isDown + cooldown = disparo continuo dejando la tecla presionada.
    if (this.controls.isDown('shoot') && time >= this.nextShotAt) {
      if (this.onKickAttempt?.(this.facing)) {
        this.nextShotAt = time + Player.SHOT_COOLDOWN; // la patada también "gasta" el turno
        this.lastKickAt = time;
        return;
      }
      this.shoot(time);
    }
  }

  private shoot(time: number) {
    // Se calcula desde la CAJA DE COLISIÓN, que no cambia aunque cambie el arte.
    // (Antes era this.y - 6: el centro del DIBUJO. Con el sprite real de 64 px el centro
    //  subió y el lodo pasaba por encima de los perros; solo pegaba a quemarropa.)
    const x = this.body.center.x + this.facing * (this.body.halfWidth + 6);
    const y = this.body.bottom - Player.SHOT_HEIGHT;

    // get() da un disparo libre del pool; null si ya hay MAX_SHOTS en pantalla.
    const shot = this.shots.get(x, y) as Phaser.Physics.Arcade.Sprite | null;
    if (!shot) return;

    // Reactivar el objeto reciclado en la nueva posición
    shot.enableBody(true, x, y, true, true);
    shot.setScale(CHAR_SCALE);
    const body = shot.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(true);
    body.setGravityY(-1000); // 1200 del mundo - 1000 = cae poquito: arco suave

    shot.setVelocity(this.facing * Player.SHOT_SPEED, -80);
    // Que gire hacia donde vuela: al voltear el dibujo, el giro se invierte
    shot.setFlipX(this.facing < 0);
    playIfExists(shot, animKey('mud', 'spin'));
    shot.setData('born', time);

    this.nextShotAt = time + Player.SHOT_COOLDOWN;
    this.lastThrowAt = time;
    playSfx(this.scene, 'sfx-throw'); // solo si el disparo salió (había lugar en el pool)
  }

  // Devuelve al pool los disparos viejos o fuera de pantalla.
  private cleanupShots(time: number) {
    const screenWidth = this.scene.scale.width;
    for (const obj of this.shots.getChildren()) {
      const shot = obj as Phaser.Physics.Arcade.Sprite;
      if (!shot.active) continue;
      const born = shot.getData('born') as number;
      const outOfScreen = shot.x < -20 || shot.x > screenWidth + 20;
      if (time - born > Player.SHOT_LIFE || outOfScreen) {
        shot.disableBody(true, true);
      }
    }
  }

  // La escena lo llama al salir de la pausa: si el jugador cambió los controles,
  // se sueltan las teclas viejas y se toman las nuevas.
  reloadControls() {
    this.controls.reload();
  }

  // ---------- Daño ----------

  // Lo llama la escena cuando un enemigo lo toca.
  // (x, footY) = dónde reaparecer (los pies): lo elige la escena, que sabe dónde hay enemigos.
  hurt(time: number, x: number, footY: number) {
    if (this.isInvulnerable(time)) return;

    this.invulnerableUntil = time + Player.INVULNERABLE_TIME;
    this.lastHurtAt = time;
    placeOnFeet(this, x, footY); // también pone la velocidad en 0

    // Parpadeo mientras es invulnerable (un "tween" anima una propiedad en el tiempo)
    this.scene.tweens.add({
      targets: this,
      alpha: 0.2,
      duration: 100,
      yoyo: true,
      repeat: Math.floor(Player.INVULNERABLE_TIME / 200) - 1,
      onComplete: () => this.setAlpha(1)
    });
  }

  isInvulnerable(time: number) {
    return time < this.invulnerableUntil;
  }

  // ---------- Animación ----------
  // Elige la animación según lo que está haciendo, de mayor a menor prioridad.
  // Es una función "derivada del estado", como calcular un className en React:
  // no guarda nada, solo mira el estado actual. Si no hay arte real, no hace nada.
  private updateAnimation(time: number) {
    const onGround = this.isOnGround();
    let anim =
      time - this.lastHurtAt < Player.HURT_ANIM_TIME ? 'hurt'
      : time - this.lastLidThrowAt < Player.THROW_ANIM_TIME ? 'throw-lid'
      : this.celebrating && onGround && this.body.velocity.x === 0 ? 'victory'
      : time - this.lastKickAt < Player.THROW_ANIM_TIME ? 'kick'
      : time - this.lastThrowAt < Player.THROW_ANIM_TIME ? 'throw'
      : !onGround ? (this.body.velocity.y < 0 ? 'jump' : 'fall')
      : time - this.landedAt < Player.LAND_ANIM_TIME ? 'land'
      : this.body.velocity.x !== 0 ? 'walk'
      : 'idle';
    // Cargando una tapa: las mismas acciones, pero con sus poses "con tapa"
    if (this.carryingLid) {
      const withLid: Record<string, string> = { idle: 'idle-lid', land: 'idle-lid', walk: 'walk-lid', jump: 'jump-lid', fall: 'fall-lid' };
      if (withLid[anim] && this.scene.anims.exists(animKey(Player.TEXTURE, withLid[anim]))) anim = withLid[anim];
    }
    // Solo se cambia si es otra animación: si no, las de una sola vuelta
    // (saltar, caer, golpe) volverían a empezar en cada frame.
    const key = animKey(Player.TEXTURE, anim);
    if (this.anims.currentAnim?.key !== key) playIfExists(this, key);
    this.anims.timeScale = anim === 'walk' || anim === 'walk-lid' ? this.speedBoost : 1; // con refresco, las patitas van más rápido
  }

  // ---------- Squash & stretch ----------

  // Detecta el momento exacto de aterrizar: en el frame anterior estaba en el aire
  // y en este ya toca piso. Se usa la velocidad de caída del frame ANTERIOR porque
  // al chocar con el piso la física ya la puso en 0.
  private checkLanding(time: number) {
    const onGround = this.isOnGround();
    if (onGround && !this.wasOnGround) this.landedAt = time; // pose de aterrizaje
    if (onGround && !this.wasOnGround && this.lastFallSpeed >= Player.MIN_LAND_SPEED) {
      // Mientras más fuerte la caída, más se aplasta (entre 40% y 100% del efecto)
      const strength = Phaser.Math.Clamp(this.lastFallSpeed / Player.JUMP_FORCE, 0.4, 1);
      landFx(this.scene, this, 1, strength); // polvito y rayitas de impacto
      this.squash(
        1 + (Player.LAND_SQUASH.x - 1) * strength,
        1 + (Player.LAND_SQUASH.y - 1) * strength
      );
    }
    this.wasOnGround = onGround;
    this.lastFallSpeed = Math.max(this.body.velocity.y, 0);
  }

  // Deforma de golpe y regresa a 1 con un tween con "rebote" (Back.easeOut).
  private squash(sx: number, sy: number) {
    this.scene.tweens.killTweensOf(this.visualScale); // si había uno a medias, se reemplaza
    this.visualScale.x = sx;
    this.visualScale.y = sy;
    this.scene.tweens.add({
      targets: this.visualScale,
      x: 1,
      y: 1,
      duration: Player.SQUASH_TIME,
      ease: 'Back.easeOut'
    });
  }

  private applyVisualScale() {
    if (!this.active) return;
    this.setScale(CHAR_SCALE * this.visualScale.x, CHAR_SCALE * this.visualScale.y);
    // El origen está al centro: al aplastarse, los pies "flotarían".
    // Bajamos el dibujo para que los pies sigan en el mismo lugar.
    this.visualOffsetY = (this.height * CHAR_SCALE * (1 - this.visualScale.y)) / 2;
    this.y += this.visualOffsetY;
  }

  private removeVisualScale() {
    if (!this.active) return;
    this.y -= this.visualOffsetY;
    this.visualOffsetY = 0;
    this.setScale(CHAR_SCALE, CHAR_SCALE); // la física siempre lo ve a su escala base
  }

  // La escena lo llama al terminar el nivel: baila mientras espera el siguiente
  celebrate() {
    this.celebrating = true;
  }

  // ---------- Utilidades ----------

  isOnGround() {
    return this.body.blocked.down || this.body.touching.down;
  }
}
