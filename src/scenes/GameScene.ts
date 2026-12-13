import Phaser from 'phaser';
import { Player } from '../objects/Player';
import { TrashLids } from '../objects/TrashLids';
import { Enemy } from '../objects/Enemy';
import { FONT, POINTS, REG, START_LIVES } from '../constants';
import { getLevel, LevelInfo } from '../levels';
import { LevelBuilder } from '../systems/LevelBuilder';
import { pickSafeSpawn } from '../systems/safeSpawn';
import { Hud } from '../ui/Hud';
import { addAlleyBackground } from '../art/alleyBackground';
import { Cookies } from '../objects/Cookies';
import { EMPTY_INVENTORY, PowerUps } from '../objects/PowerUps';
import { Hunter } from '../objects/Hunter';
import { Boss } from '../objects/Boss';
import { PAD, PadButtons } from '../input/gamepad';
import { BossBar } from '../ui/BossBar';
import { LevelBuilder as LB } from '../systems/LevelBuilder';
import { TILE } from '../levels';
import { Effects } from '../systems/Effects';
import { THEME } from '../theme';
import { getHighScore } from '../utils/highScore';
import { PAUSE_KEYS } from '../input/controls';
import { playSfx } from '../systems/sfx';
import { duckMusic, playMusic, stopMusic } from '../systems/music';

// Una "escena" es una pantalla del juego (menú, nivel, game over...).
// Ciclo de vida:
//   create()  -> arma la escena (como un useEffect de montaje). Vuelve a correr en restart().
//   update()  -> corre ~60 veces por segundo (el "game loop")
//
// GameScene es ahora un ORQUESTADOR, como un controller de Nest: no sabe CÓMO
// se arma un nivel (LevelBuilder), ni cómo se pinta el HUD (Hud), ni cómo se
// mueven jugador y enemigos (Player, Enemy). Solo los crea y conecta sus reglas.
// Las texturas se crean una sola vez en BootScene; los colores y textos vienen de theme.ts.
export class GameScene extends Phaser.Scene {
  // Distancia (px) a la que el jugador puede patear una bola que tiene enfrente
  static readonly KICK_REACH = 10;

  private player!: Player;
  private enemies!: Phaser.Physics.Arcade.Group;
  private builder!: LevelBuilder;
  private hud!: Hud;
  private effects!: Effects;
  private cookies!: Cookies;
  private powerUps!: PowerUps;
  private pad!: PadButtons; // START del control = pausa
  // Temporizador: al llegar a 0 sale el chihuahua que persigue al mono
  static readonly LEVEL_TIME = 60000;
  private hurryAt = 0;
  private lastShownSecond = -1;
  private hunter?: Hunter;
  private boss?: Boss;
  private bossBar?: BossBar;
  private level!: LevelInfo;
  private levelDone = false;
  private gameOver = false;
  private highScore = 0; // récord guardado, leído una vez por nivel

  // RELOJ DE JUEGO: milisegundos jugados en este nivel. Solo avanza en update(),
  // así que se detiene durante la pausa. NO usar this.time.now para la lógica:
  // el reloj de Phaser sigue corriendo aunque la escena esté pausada, y al volver
  // de una pausa larga la bola "ya habría escapado", la invulnerabilidad "ya
  // habría terminado", etc.
  private gameTime = 0;
  private lids!: TrashLids;

  constructor() {
    super('GameScene');
  }

  create() {
    this.levelDone = false; // importante: create() vuelve a correr al reiniciar la escena
    this.gameOver = false;
    this.gameTime = 0;
    this.hurryAt = GameScene.LEVEL_TIME;
    this.lastShownSecond = -1;
    this.hunter = undefined;
    this.boss = undefined;
    this.bossBar = undefined;

    // Si se arrancó esta escena directo (sin menú), poner valores iniciales
    if (this.registry.get(REG.LIVES) === undefined) {
      this.registry.set(REG.SCORE, 0);
      this.registry.set(REG.LIVES, START_LIVES);
      this.registry.set(REG.LEVEL, 1);
      this.registry.set(REG.ITEMS, { ...EMPTY_INVENTORY });
    }

    this.highScore = getHighScore();

    // --- Fondo (callejón). Primero = queda atrás de todo ---
    const alley = addAlleyBackground(this); // con ventanas y farol animados (y las tapas de los botes)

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

    // --- Efectos visuales (partículas) ---
    this.effects = new Effects(this);

    // --- Enemigos ---
    this.enemies = this.builder.createEnemies(this.level.speedMultiplier);
    for (const obj of this.enemies.getChildren()) this.hookEnemy(obj as Enemy);

    // Tapas de los botes de basura: se toman y se lanzan con la tecla de lodo
    this.lids = new TrashLids(this, this.player, this.enemies, alley.lids);
    this.player.onLidAction = (justPressed) => this.lids.lidAction(justPressed);

    // Con ↓ el mono atraviesa la plataforma en la que está (menos el piso de la calle)
    this.physics.add.collider(this.player, platforms, undefined, (_player, platform) =>
      !(this.player.isDroppingThrough(this.gameTime) && !(platform as Phaser.GameObjects.GameObject).getData('floor')));
    this.physics.add.collider(this.enemies, platforms);
    // Galletas de premio (las sueltan los perros arrollados por una bola)
    this.cookies = new Cookies(this, platforms, this.player, (value) => this.addScore(value));
    this.setupCollisions();

    this.hud = new Hud(this, () => this.openPause());
    // Consumibles (refresco, pescado, chicle, pollo): su indicador va en el HUD, por eso se crean después
    this.powerUps = new PowerUps(this, platforms, this.player, {
      addScore: (points) => this.addScore(points),
      addLife: () => this.addLife(),
      stickDogs: (ms) => this.stickDogs(ms)
    });
    // Nivel de jefe (tiene que ir después del HUD: le quita el temporizador)
    if (this.level.data.boss) this.createBoss(platforms);
    this.refreshHud();
    this.setupPause();

    // Música: si ya suena (venimos de otro nivel), sigue sin reiniciarse
    playMusic(this);
    duckMusic(this, false);
  }

  update(_time: number, delta: number) {
    this.pad.update();
    if (this.pad.justPressed(PAD.START) && !this.gameOver && !this.levelDone) {
      this.openPause();
      return;
    }
    if (this.gameOver) return;
    this.gameTime += delta;
    const now = this.gameTime;
    this.player.update(now);
    this.cookies.update(now);
    this.lids.update(now);
    this.powerUps.update(now);
    this.updateTimer(now, delta);
    this.boss?.update(now);
    for (const obj of this.enemies.getChildren()) (obj as Enemy).update(now, this.player);
    this.checkLevelComplete();
  }

  // =============== PAUSA ===============
  // P / ESC (o el botón del HUD) pausan ESTA escena y abren PauseScene encima.
  // scene.pause() detiene update, física, tweens y temporizadores; la escena
  // se sigue dibujando, por eso el juego se ve congelado detrás del menú.
  private setupPause() {
    this.pad = new PadButtons(this);
    const keyboard = this.input.keyboard!;
    const onKey = (event: KeyboardEvent) => {
      if (!event.repeat && PAUSE_KEYS.includes(event.keyCode)) this.openPause();
    };
    keyboard.on('keydown', onKey);

    // Al volver de la pausa: soltar teclas "pegadas" y tomar los controles nuevos
    const onResume = () => {
      keyboard.resetKeys();
      this.pad = new PadButtons(this); // que el START con el que cerraste la pausa no la vuelva a abrir
      this.player.reloadControls();
      this.powerUps.refreshHud();
      duckMusic(this, false); // volumen normal al volver
    };
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);

    // Limpieza al salir de la escena (como el cleanup de un useEffect):
    // los eventos de la escena sobreviven a restart() y se acumularían.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard.off('keydown', onKey);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
    });
  }

  private openPause() {
    if (this.gameOver || this.levelDone || this.scene.isPaused()) return;
    this.scene.pause();
    duckMusic(this, true); // la música sigue, pero más bajita
    this.scene.launch('PauseScene');
  }

  // =============== REGLAS DE CHOQUE ===============
  // Se quedan en la escena (en un método aparte) a propósito: cada regla
  // toca el ESTADO de la partida (puntos, vidas, gameOver, cámara).
  // Sacarlas a otro archivo obligaría a pasarle todo eso por parámetro,
  // como hacer "prop drilling" en React. Aquí se leen como una lista de reglas.
  private setupCollisions() {
    // 1. Disparo toca enemigo -> el disparo desaparece y el perro se cubre de lodo.
    //    El 4º parámetro (processCallback) filtra: si devuelve false, se ignora.
    //    Las bolas que ya ruedan no absorben disparos.
    this.physics.add.overlap(
      this.player.shots,
      this.enemies,
      (shotObj, enemyObj) => {
        const shot = shotObj as Phaser.Physics.Arcade.Sprite;
        this.effects.splat(shot.x, shot.y); // antes de desactivarlo: aún tiene su posición
        shot.disableBody(true, true);
        (enemyObj as Enemy).hit(this.gameTime);
        this.addScore(POINTS.MUD_HIT);
        playSfx(this, 'sfx-hit');
      },
      (_shotObj, enemyObj) => {
        const state = (enemyObj as Enemy).state;
        return state === 'walk' || state === 'frozen';
      }
    );

    // 2. Bola de lodo = SÓLIDA (collider solo para estado 'frozen'):
    //    el jugador puede pararse encima, y si camina contra ella, la empuja.
    this.physics.add.collider(
      this.player,
      this.enemies,
      (_playerObj, enemyObj) => {
        const enemy = enemyObj as Enemy;
        const body = this.player.body;
        // Solo empuja si choca de LADO (parado encima no cuenta)
        if (body.touching.right && enemy.x > this.player.x) enemy.push(1, this.gameTime);
        else if (body.touching.left && enemy.x < this.player.x) enemy.push(-1, this.gameTime);
      },
      (_playerObj, enemyObj) => (enemyObj as Enemy).state === 'frozen'
    );

    // 3. Jugador toca un perro que camina SIN lodo -> pierde una vida.
    //    Con algo de lodo es inofensivo; la bola de lodo se maneja arriba.
    this.physics.add.overlap(this.player, this.enemies, (_playerObj, enemyObj) => {
      const time = this.gameTime;
      const enemy = enemyObj as Enemy;
      if (!enemy.isHarmful) return;
      // Con el aroma del pescado activo: lo manda volando
      if (this.powerUps.shieldActive) {
        enemy.blowAway(enemy.x < this.player.x ? -1 : 1);
        return;
      }
      if (this.gameOver || this.player.isInvulnerable(time)) return;
      // Pescado de reserva: se lo come en automático y no pierde la vida
      if (this.powerUps.fishSave()) {
        enemy.blowAway(enemy.x < this.player.x ? -1 : 1);
        return;
      }
      this.cameras.main.shake(150, 0.01);
      this.loseLife(time);
    });

    // 4. Bola rodando toca a otro enemigo -> lo elimina
    this.physics.add.overlap(this.enemies, this.enemies, (aObj, bObj) => {
      const a = aObj as Enemy;
      const b = bObj as Enemy;
      if (a.state === 'rolling' && b.state !== 'rolling') this.runOver(a, b);
      else if (b.state === 'rolling' && a.state !== 'rolling') this.runOver(b, a);
    });
  }

  // Escuchamos el evento que emite cada enemigo al ser derrotado
  // (también los que llegan después, con el aullido del jefe)
  private hookEnemy(enemy: Enemy) {
    enemy.on('defeated', (byBall: boolean) => {
      this.addScore(byBall ? POINTS.BALL_KILL : POINTS.BALL_BREAK);
      // byBall = false -> ERA una bola y se rompió: explosión de lodo
      if (!byBall) this.effects.burst(enemy.x, enemy.y);
      // byBall = true -> una bola rodando lo arrolló: el momento más satisfactorio
      else playSfx(this, 'sfx-defeat');
    });
  }

  // =============== JEFE ===============

  private createBoss(platforms: Phaser.Physics.Arcade.StaticGroup) {
    const pos = LB.toPixels(this.level.data.boss!);
    this.boss = new Boss(this, pos.x, pos.y, this.player, {
      minionCount: () => this.enemies.getChildren().filter((e) => (e as Enemy).isAlive).length,
      spawnMinions: (count) => this.spawnMinions(count),
      onHealthChange: (hp, max) => this.bossBar?.set(hp, max),
      onDefeated: () => this.onBossDefeated()
    });
    this.bossBar = new BossBar(this, THEME.texts.bossName);
    this.hud.clearTime();

    const boss = this.boss;
    this.physics.add.collider(boss, platforms);

    // Bola rodando contra el jefe: le quita vida y la bola se rompe
    this.physics.add.overlap(boss, this.enemies, (_b, e) => {
      const ball = e as Enemy;
      if (ball.state !== 'rolling') return;
      if (boss.takeHit(this.gameTime)) ball.defeat(false);
    });

    // El lodo no le hace nada: salpica y desaparece
    this.physics.add.overlap(boss, this.player.shots, (_b, s) => {
      const shot = s as Phaser.Physics.Arcade.Sprite;
      if (!shot.active || !boss.isAlive) return;
      this.effects.splat(shot.x, shot.y);
      shot.disableBody(true, true);
    });

    // Lo que le quita vida al mono: tocar al jefe, sus púas y las ondas del salto
    const hurtPlayer = () => {
      const time = this.gameTime;
      if (this.gameOver || this.levelDone || this.player.isInvulnerable(time)) return;
      if (this.powerUps.fishSave()) return; // el pescado de reserva lo salva
      this.cameras.main.shake(150, 0.01);
      this.loseLife(time);
    };
    this.physics.add.overlap(this.player, boss, () => boss.isHarmful && !this.powerUps.shieldActive && hurtPlayer());
    this.physics.add.overlap(this.player, boss.spikes, (_p, s) => {
      (s as Phaser.GameObjects.GameObject).destroy();
      hurtPlayer();
    });
    // La onda solo te alcanza si estás PARADO en el piso (saltando la esquivas)
    this.physics.add.overlap(this.player, boss.waves, () => this.player.body.blocked.down && hurtPlayer());

    // Presentación
    const { width, height } = this.scale;
    const title = this.add
      .text(width / 2, height / 2 - 20, THEME.texts.bossIntro, { fontFamily: FONT, fontSize: '40px', color: THEME.colors.danger, stroke: '#000000', strokeThickness: 6 })
      .setOrigin(0.5).setDepth(90);
    const hint = this.add
      .text(width / 2, height / 2 + 26, THEME.texts.bossHint, { fontFamily: FONT, fontSize: '22px', color: THEME.colors.text, stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5).setDepth(90);
    this.tweens.add({ targets: [title, hint], alpha: 0, delay: 2000, duration: 500, onComplete: () => { title.destroy(); hint.destroy(); } });
  }

  // Aullido: caen perros normales desde arriba, lejos del jefe
  private spawnMinions(count: number) {
    for (let i = 0; i < count; i++) {
      const col = Phaser.Math.Between(4, 44);
      const enemy = new Enemy(this, col * TILE, 4 * TILE, this.level.speedMultiplier);
      this.enemies.add(enemy);
      this.hookEnemy(enemy);
    }
  }

  private onBossDefeated() {
    this.addScore(POINTS.BOSS);
    this.effects.burst(this.boss!.x, this.boss!.y);
    // La pandilla se dispersa
    for (const obj of this.enemies.getChildren().slice()) {
      const e = obj as Enemy;
      if (e.isAlive) e.defeat(false);
    }
  }

  // =============== TEMPORIZADOR ===============

  private updateTimer(now: number, delta: number) {
    if (this.levelDone || this.boss) return; // en el jefe no hay temporizador
    const seconds = Math.max(0, Math.ceil((this.hurryAt - now) / 1000));
    if (seconds !== this.lastShownSecond) {
      this.lastShownSecond = seconds;
      this.hud.setTime(seconds);
      if (seconds === 0) this.releaseHunter();
    }
    this.hunter?.update(now, delta);
  }

  private releaseHunter() {
    const { width, height } = this.scale;
    // Aviso grande en pantalla
    const title = this.add
      .text(width / 2, height / 2 - 20, THEME.texts.hurry, {
        fontFamily: FONT, fontSize: '40px', color: THEME.colors.danger, stroke: '#000000', strokeThickness: 6
      })
      .setOrigin(0.5)
      .setDepth(90);
    const sub = this.add
      .text(width / 2, height / 2 + 26, THEME.texts.hurrySub, {
        fontFamily: FONT, fontSize: '22px', color: THEME.colors.text, stroke: '#000000', strokeThickness: 4
      })
      .setOrigin(0.5)
      .setDepth(90);
    this.tweens.add({ targets: [title, sub], alpha: 0, delay: 1600, duration: 500, onComplete: () => { title.destroy(); sub.destroy(); } });
    this.cameras.main.shake(200, 0.008);

    // Sale por la esquina de arriba más lejana al mono
    const x = this.player.x < width / 2 ? width - 40 : 40;
    this.hunter = new Hunter(this, x, 60, this.player);
    this.physics.add.overlap(this.player, this.hunter, () => {
      const time = this.gameTime;
      if (this.powerUps.shieldActive) {
        this.hunter?.repel(time, this.player.x); // inmune al lodo, pero no al olor a pescado
        return;
      }
      if (this.gameOver || this.levelDone || this.player.isInvulnerable(time)) return;
      if (this.powerUps.fishSave()) {
        this.hunter?.repel(time, this.player.x);
        return;
      }
      this.cameras.main.shake(150, 0.01);
      this.loseLife(time);
    });
  }

  // Una bola rodando arrolla a un perro: cuenta para el combo y SIEMPRE suelta su galleta.
  // Además puede soltar un consumible de premio extra (más probable en combos largos).
  private runOver(ball: Enemy, victim: Enemy) {
    if (!victim.isAlive) return;
    victim.defeat(true);
    ball.combo += 1;
    this.cookies.drop(victim.x, victim.y - 10, ball.combo, this.gameTime);
    this.powerUps.tryDrop(victim.x, victim.y - 10, ball, ball.combo, this.gameTime);
  }

  // Patada: el jugador presionó la tecla de lodo (ESPACIO por defecto). Si tiene una bola de lodo pegada enfrente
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
    this.hud.update({
      score: this.registry.get(REG.SCORE) as number,
      highScore: this.highScore,
      lives: this.registry.get(REG.LIVES) as number,
      level: this.registry.get(REG.LEVEL) as number,
      lap: this.level.lap
    });
  }

  private addScore(points: number) {
    this.registry.inc(REG.SCORE, points); // inc = sumar a un valor del registry
    this.refreshHud();
  }

  static readonly MAX_LIVES = 6;

  // Pierna de pollo: +1 vida (hasta el máximo; si no cabe, PowerUps da puntos)
  private addLife(): boolean {
    if ((this.registry.get(REG.LIVES) as number) >= GameScene.MAX_LIVES) return false;
    this.registry.inc(REG.LIVES, 1);
    this.refreshHud();
    return true;
  }

  // Chicle: pega a todos los perros que caminan (y al chihuahua del tiempo)
  private stickDogs(ms: number): number {
    let count = 0;
    for (const obj of this.enemies.getChildren()) if ((obj as Enemy).stick(this.gameTime, ms)) count++;
    if (this.hunter?.active) {
      this.hunter.stick(this.gameTime, ms);
      count++;
    }
    return count;
  }

  private loseLife(time: number) {
    playSfx(this, 'sfx-hurt');
    this.lids.drop(); // si cargaba una tapa, se le cae
    this.registry.inc(REG.LIVES, -1);
    this.refreshHud();

    if ((this.registry.get(REG.LIVES) as number) > 0) {
      // Reaparecer lejos de perros que caminan (aunque traigan lodo, se les seca pronto)
      const threats = this.enemies
        .getChildren()
        .map((obj) => obj as Enemy)
        .filter((e) => e.state === 'walk');
      const spot = pickSafeSpawn(this.builder.playerStart, this.builder.spawnPoints, threats);
      this.player.hurt(time, spot.x, spot.y); // reaparece con invulnerabilidad
      return;
    }

    // Sin vidas: detener todo y pasar a Game Over
    this.gameOver = true;
    stopMusic(this);
    this.physics.pause();
    this.player.setTint(0x5f574f);
    this.time.delayedCall(1500, () => this.scene.start('GameOverScene'));
  }

  // =============== FIN DE NIVEL ===============

  // Si ya no queda ningún enemigo vivo -> nivel completado y pasar al siguiente
  private checkLevelComplete() {
    if (this.levelDone) return;
    const alive = this.enemies.getChildren().filter((e) => (e as Enemy).isAlive);
    // También se espera a que recoja (o se pierdan) las galletas que quedan
    if (alive.length > 0 || this.cookies.remaining > 0) return;
    if (this.boss && this.boss.isAlive) return; // nivel de jefe: se gana derrotándolo

    this.levelDone = true;
    this.player.celebrate();
    playSfx(this, 'sfx-level');
    this.hunter?.leave(); // nivel limpio: el chihuahua se va corriendo
    const nextLevel = (this.registry.get(REG.LEVEL) as number) + 1;
    const nextLap = getLevel(nextLevel).lap;

    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, this.boss ? THEME.texts.bossDown : THEME.texts.levelComplete, {
        fontFamily: FONT,
        fontSize: '44px',
        color: THEME.colors.accent,
        stroke: '#000000',
        strokeThickness: 6
      })
      .setOrigin(0.5);

    // Se acabaron los niveles: aviso de que empieza otra vuelta
    if (nextLap > this.level.lap) {
      this.add
        .text(width / 2, height / 2 + 52, THEME.texts.newLap(nextLap), {
          fontFamily: FONT,
          fontSize: '24px',
          color: THEME.colors.danger,
          stroke: '#000000',
          strokeThickness: 4
        })
        .setOrigin(0.5);
    }

    // Vidas y puntos se conservan; create() leerá el nuevo REG.LEVEL
    this.time.delayedCall(2500, () => {
      this.registry.set(REG.LEVEL, nextLevel);
      // Después del jefe va la escena final; si no, el siguiente nivel
      if (this.boss) this.scene.start('EndingScene');
      else this.scene.restart();
    });
  }
}
