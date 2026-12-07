import Phaser from 'phaser';
import { Player } from '../objects/Player';
import { Enemy } from '../objects/Enemy';
import { FONT, POINTS, REG, START_LIVES } from '../constants';
import { getLevel, LevelInfo } from '../levels';
import { LevelBuilder } from '../systems/LevelBuilder';
import { pickSafeSpawn } from '../systems/safeSpawn';
import { Hud } from '../ui/Hud';

// Una "escena" es una pantalla del juego (menú, nivel, game over...).
// Ciclo de vida:
//   create()  -> arma la escena (como un useEffect de montaje). Vuelve a correr en restart().
//   update()  -> corre ~60 veces por segundo (el "game loop")
//
// GameScene es ahora un ORQUESTADOR, como un controller de Nest: no sabe CÓMO
// se arma un nivel (LevelBuilder), ni cómo se pinta el HUD (Hud), ni cómo se
// mueven jugador y enemigos (Player, Enemy). Solo los crea y conecta sus reglas.
// Las texturas se crean una sola vez en BootScene.
export class GameScene extends Phaser.Scene {
  // Distancia (px) a la que el jugador puede patear una bola que tiene enfrente
  static readonly KICK_REACH = 10;

  private player!: Player;
  private enemies!: Phaser.Physics.Arcade.Group;
  private builder!: LevelBuilder;
  private hud!: Hud;
  private level!: LevelInfo;
  private levelDone = false;
  private gameOver = false;

  constructor() {
    super('GameScene');
  }

  create() {
    this.levelDone = false; // importante: create() vuelve a correr al reiniciar la escena
    this.gameOver = false;

    // Si se arrancó esta escena directo (sin menú), poner valores iniciales
    if (this.registry.get(REG.LIVES) === undefined) {
      this.registry.set(REG.SCORE, 0);
      this.registry.set(REG.LIVES, START_LIVES);
      this.registry.set(REG.LEVEL, 1);
    }

    // --- Nivel (datos -> objetos) ---
    this.level = getLevel(this.registry.get(REG.LEVEL) as number);
    this.builder = new LevelBuilder(this, this.level.data);
    const platforms = this.builder.createPlatforms();

    // Paredes laterales y techo; abajo abierto (lo que cae, se pierde)
    this.physics.world.setBoundsCollision(true, true, true, false);

    // --- Jugador ---
    const start = this.builder.playerStart;
    this.player = new Player(this, start.x, start.y);
    this.player.onKickAttempt = (facing) => this.tryKick(facing);

    // --- Enemigos ---
    this.enemies = this.builder.createEnemies(this.level.speedMultiplier);
    for (const obj of this.enemies.getChildren()) {
      // Escuchamos el evento que emite el enemigo al ser derrotado
      obj.on('defeated', (byBall: boolean) => {
        this.addScore(byBall ? POINTS.BALL_KILL : POINTS.BALL_BREAK);
      });
    }

    this.physics.add.collider(this.player, platforms);
    this.physics.add.collider(this.enemies, platforms);
    this.setupCollisions();

    this.hud = new Hud(this);
    this.refreshHud();
  }

  update(time: number) {
    if (this.gameOver) return;
    this.player.update(time);
    this.checkLevelComplete();
  }

  // =============== REGLAS DE CHOQUE ===============
  // Se quedan en la escena (en un método aparte) a propósito: cada regla
  // toca el ESTADO de la partida (puntos, vidas, gameOver, cámara).
  // Sacarlas a otro archivo obligaría a pasarle todo eso por parámetro,
  // como hacer "prop drilling" en React. Aquí se leen como una lista de reglas.
  private setupCollisions() {
    // 1. Disparo toca enemigo -> la bola desaparece y el enemigo se cubre de nieve.
    //    El 4º parámetro (processCallback) filtra: si devuelve false, se ignora.
    //    Las bolas que ya ruedan no absorben disparos.
    this.physics.add.overlap(
      this.player.shots,
      this.enemies,
      (shotObj, enemyObj) => {
        (shotObj as Phaser.Physics.Arcade.Sprite).disableBody(true, true);
        (enemyObj as Enemy).hit(this.time.now);
        this.addScore(POINTS.SNOW_HIT);
      },
      (_shotObj, enemyObj) => {
        const state = (enemyObj as Enemy).state;
        return state === 'walk' || state === 'frozen';
      }
    );

    // 2. Bola congelada = SÓLIDA (collider solo para estado 'frozen'):
    //    el jugador puede pararse encima, y si camina contra ella, la empuja.
    this.physics.add.collider(
      this.player,
      this.enemies,
      (_playerObj, enemyObj) => {
        const enemy = enemyObj as Enemy;
        const body = this.player.body;
        // Solo empuja si choca de LADO (parado encima no cuenta)
        if (body.touching.right && enemy.x > this.player.x) enemy.push(1, this.time.now);
        else if (body.touching.left && enemy.x < this.player.x) enemy.push(-1, this.time.now);
      },
      (_playerObj, enemyObj) => (enemyObj as Enemy).state === 'frozen'
    );

    // 3. Jugador toca enemigo que camina SIN nieve -> pierde una vida.
    //    Con algo de nieve es inofensivo; la bola congelada se maneja arriba.
    this.physics.add.overlap(this.player, this.enemies, (_playerObj, enemyObj) => {
      const time = this.time.now;
      if (!(enemyObj as Enemy).isHarmful) return;
      if (this.gameOver || this.player.isInvulnerable(time)) return;
      this.cameras.main.shake(150, 0.01);
      this.loseLife(time);
    });

    // 4. Bola rodando toca a otro enemigo -> lo elimina
    this.physics.add.overlap(this.enemies, this.enemies, (aObj, bObj) => {
      const a = aObj as Enemy;
      const b = bObj as Enemy;
      if (a.state === 'rolling' && b.state !== 'rolling') b.defeat(true);
      else if (b.state === 'rolling' && a.state !== 'rolling') a.defeat(true);
    });
  }

  // Patada: el jugador presionó Z. Si tiene una bola congelada pegada enfrente
  // (a la misma altura, del lado al que mira), sale rodando y NO se dispara.
  private tryKick(facing: 1 | -1): boolean {
    const p = this.player.body;
    const ball = this.enemies.getChildren().find((obj) => {
      const e = obj as Enemy;
      if (e.state !== 'frozen') return false;
      const b = e.body;
      const inFront = (e.x - this.player.x) * facing > 0;
      const sameHeight = p.bottom > b.top + 4 && p.top < b.bottom - 4;
      const gap = facing === 1 ? b.left - p.right : p.left - b.right;
      return inFront && sameHeight && gap <= GameScene.KICK_REACH;
    }) as Enemy | undefined;

    ball?.kick(facing);
    return ball !== undefined;
  }

  // =============== PUNTOS / VIDAS ===============

  private refreshHud() {
    this.hud.update(
      this.registry.get(REG.SCORE) as number,
      this.registry.get(REG.LIVES) as number,
      this.registry.get(REG.LEVEL) as number,
      this.level.lap
    );
  }

  private addScore(points: number) {
    this.registry.inc(REG.SCORE, points); // inc = sumar a un valor del registry
    this.refreshHud();
  }

  private loseLife(time: number) {
    this.registry.inc(REG.LIVES, -1);
    this.refreshHud();

    if ((this.registry.get(REG.LIVES) as number) > 0) {
      // Reaparecer lejos de enemigos que caminan (aunque traigan nieve, se derrite pronto)
      const threats = this.enemies
        .getChildren()
        .map((obj) => obj as Enemy)
        .filter((e) => e.state === 'walk');
      const spot = pickSafeSpawn(this.builder.playerStart, this.builder.spawnPoints, threats);
      this.player.hurt(time, spot.x, spot.y); // reaparece con invulnerabilidad
      return;
    }

    // Sin vidas: congelar todo y pasar a Game Over
    this.gameOver = true;
    this.physics.pause();
    this.player.setTint(0x5f574f);
    this.time.delayedCall(1500, () => this.scene.start('GameOverScene'));
  }

  // =============== FIN DE NIVEL ===============

  // Si ya no queda ningún enemigo vivo -> nivel completado y pasar al siguiente
  private checkLevelComplete() {
    if (this.levelDone) return;
    const alive = this.enemies.getChildren().filter((e) => (e as Enemy).isAlive);
    if (alive.length > 0) return;

    this.levelDone = true;
    const nextLevel = (this.registry.get(REG.LEVEL) as number) + 1;
    const nextLap = getLevel(nextLevel).lap;

    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, '¡NIVEL COMPLETADO!', {
        fontFamily: FONT,
        fontSize: '40px',
        color: '#ffec27'
      })
      .setOrigin(0.5);

    // Se acabaron los niveles: aviso de que empieza otra vuelta
    if (nextLap > this.level.lap) {
      this.add
        .text(width / 2, height / 2 + 48, `VUELTA ${nextLap}: ¡enemigos más rápidos!`, {
          fontFamily: FONT,
          fontSize: '22px',
          color: '#ff77a8'
        })
        .setOrigin(0.5);
    }

    // Vidas y puntos se conservan; create() leerá el nuevo REG.LEVEL
    this.time.delayedCall(2500, () => {
      this.registry.set(REG.LEVEL, nextLevel);
      this.scene.restart();
    });
  }
}
