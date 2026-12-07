import Phaser from 'phaser';
import { Player } from '../objects/Player';
import { Enemy } from '../objects/Enemy';
import { FONT, POINTS, REG, START_LIVES } from '../constants';

// Una "escena" es una pantalla del juego (menú, nivel, game over...).
// Ciclo de vida:
//   preload() -> carga recursos (imágenes, sonidos)
//   create()  -> arma la escena una sola vez (como un useEffect de montaje)
//   update()  -> corre ~60 veces por segundo (el "game loop")
//
// Ahora la escena solo ARMA el nivel y conecta las piezas.
// Cómo se mueve o dispara el jugador vive en src/objects/Player.ts.
export class GameScene extends Phaser.Scene {
  private player!: Player;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private enemies!: Phaser.Physics.Arcade.Group;
  private levelDone = false;
  private gameOver = false;

  // HUD (Heads-Up Display): textos fijos en pantalla
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;

  constructor() {
    super('GameScene');
  }

  preload() {
    // Todavía no tenemos arte, así que generamos texturas con figuras.
    // Más adelante aquí harás: this.load.image('player', 'assets/player.png');
    this.makeRectTexture('player', 36, 42, 0xffffff);
    this.makeRectTexture('ground', 32, 32, 0x7e2553);
    this.makeCircleTexture('snow', 7, 0xc2e6ff);
    // Enemigo BLANCO: el color se le da con tint (así se puede "pintar" de nieve)
    this.makeRectTexture('enemy', 34, 34, 0xffffff);
    this.makeCircleTexture('snowball', 17, 0xe8f6ff); // mismo tamaño que el enemigo
  }

  create() {
    const { width, height } = this.scale;
    this.levelDone = false; // importante: create() vuelve a correr al reiniciar la escena
    this.gameOver = false;

    // Si se arrancó esta escena directo (sin menú), poner valores iniciales
    if (this.registry.get(REG.LIVES) === undefined) {
      this.registry.set(REG.SCORE, 0);
      this.registry.set(REG.LIVES, START_LIVES);
      this.registry.set(REG.LEVEL, 1);
    }

    // --- Plataformas (estáticas: no se mueven ni les afecta la gravedad) ---
    this.platforms = this.physics.add.staticGroup();

    // Piso completo
    this.addPlatform(0, height - 32, width);

    // Plataformas tipo Snow Bros: pisos con huecos a los lados
    this.addPlatform(96, height - 160, width - 192);
    this.addPlatform(0, height - 288, width / 2 - 64);
    this.addPlatform(width / 2 + 64, height - 288, width / 2 - 64);
    this.addPlatform(160, height - 416, width - 320);

    // Paredes laterales invisibles para que no se salga de la pantalla
    this.physics.world.setBoundsCollision(true, true, true, false);

    // --- Jugador ---
    this.player = new Player(this, width / 2, height - 80);

    // --- Enemigos ---
    // runChildUpdate: el grupo llama update() de cada enemigo en cada frame.
    this.enemies = this.physics.add.group({
      runChildUpdate: true,
      collideWorldBounds: true
    });
    this.spawnEnemy(120, height - 450);
    this.spawnEnemy(width - 120, height - 450);
    this.spawnEnemy(width / 2, height - 200);

    // --- Choques ---
    // collider = chocan y se separan.  overlap = solo avisa que se tocan.
    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.enemies, this.platforms);

    // Disparo toca enemigo -> la bola desaparece y el enemigo se cubre de nieve.
    // El 4º parámetro (processCallback) filtra: si devuelve false, se ignora el contacto.
    // Aquí: las bolas que ya ruedan no absorben disparos.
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

    // Jugador toca enemigo:
    //   - si es una bola congelada -> la patea en la dirección opuesta al jugador
    //   - si camina SIN nieve      -> el jugador recibe daño
    //   - con algo de nieve        -> es inofensivo (como en el arcade)
    this.physics.add.overlap(this.player, this.enemies, (_playerObj, enemyObj) => {
      const enemy = enemyObj as Enemy;
      const time = this.time.now;

      if (enemy.state === 'frozen') {
        enemy.kick(enemy.x >= this.player.x ? 1 : -1);
        return;
      }
      if (enemy.isHarmful) {
        if (this.gameOver || this.player.isInvulnerable(time)) return;
        this.cameras.main.shake(150, 0.01);
        this.loseLife(time);
      }
    });

    // Bola rodando toca a otro enemigo -> lo elimina
    this.physics.add.overlap(this.enemies, this.enemies, (aObj, bObj) => {
      const a = aObj as Enemy;
      const b = bObj as Enemy;
      if (a.state === 'rolling' && b.state !== 'rolling') b.defeat(true);
      else if (b.state === 'rolling' && a.state !== 'rolling') a.defeat(true);
    });

    this.createHud();
  }

  // =============== HUD ===============

  private createHud() {
    const style = { fontFamily: FONT, fontSize: '20px', color: '#ffffff' };
    this.scoreText = this.add.text(12, 8, '', style);
    this.livesText = this.add.text(this.scale.width - 12, 8, '', style).setOrigin(1, 0);
    this.add
      .text(this.scale.width / 2, 8, `NIVEL ${this.registry.get(REG.LEVEL)}`, {
        ...style,
        color: '#ffec27'
      })
      .setOrigin(0.5, 0);
    this.updateHud();
  }

  private updateHud() {
    const score = this.registry.get(REG.SCORE) as number;
    const lives = this.registry.get(REG.LIVES) as number;
    this.scoreText.setText(`PUNTOS ${String(score).padStart(6, '0')}`);
    this.livesText.setText(`VIDAS ${'♥'.repeat(Math.max(lives, 0))}`);
  }

  private addScore(points: number) {
    this.registry.inc(REG.SCORE, points); // inc = sumar a un valor del registry
    this.updateHud();
  }

  // =============== VIDAS / GAME OVER ===============

  private loseLife(time: number) {
    this.registry.inc(REG.LIVES, -1);
    this.updateHud();

    if ((this.registry.get(REG.LIVES) as number) > 0) {
      this.player.hurt(time); // reaparece con invulnerabilidad
      return;
    }

    // Sin vidas: congelar todo y pasar a Game Over
    this.gameOver = true;
    this.physics.pause();
    this.player.setTint(0x5f574f);
    this.time.delayedCall(1500, () => this.scene.start('GameOverScene'));
  }

  // =============== ENEMIGOS ===============

  private spawnEnemy(x: number, y: number) {
    const enemy = new Enemy(this, x, y);
    this.enemies.add(enemy);

    // Escuchamos el evento que emite el enemigo al ser derrotado
    enemy.on('defeated', (byBall: boolean) => {
      this.addScore(byBall ? POINTS.BALL_KILL : POINTS.BALL_BREAK);
    });
  }

  update(time: number) {
    if (this.gameOver) return;
    this.player.update(time);
    this.checkLevelComplete();
  }

  // Si ya no queda ningún enemigo vivo -> nivel completado y reinicio
  private checkLevelComplete() {
    if (this.levelDone) return;
    const alive = this.enemies.getChildren().filter((e) => (e as Enemy).isAlive);
    if (alive.length > 0) return;

    this.levelDone = true;
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height / 2, '¡NIVEL COMPLETADO!', {
        fontFamily: 'monospace',
        fontSize: '40px',
        color: '#ffec27'
      })
      .setOrigin(0.5);

    // Siguiente nivel (por ahora es el mismo mapa; vidas y puntos se conservan)
    this.time.delayedCall(2500, () => {
      this.registry.inc(REG.LEVEL, 1);
      this.scene.restart();
    });
  }

  // ---------- Utilidades ----------

  // Crea una plataforma estirando un bloque de 32px al ancho deseado.
  private addPlatform(x: number, y: number, w: number) {
    const p = this.platforms.create(x + w / 2, y + 16, 'ground') as Phaser.Physics.Arcade.Sprite;
    p.setDisplaySize(w, 32);
    p.refreshBody(); // obligatorio en cuerpos estáticos tras cambiar tamaño

    // Plataforma atravesable ("one-way"), como en Snow Bros:
    // solo es sólida por ARRIBA. Desde abajo y por los lados se atraviesa.
    const body = p.body as Phaser.Physics.Arcade.StaticBody;
    body.checkCollision.down = false;
    body.checkCollision.left = false;
    body.checkCollision.right = false;
  }

  // Dibuja un rectángulo y lo guarda como textura reutilizable.
  private makeRectTexture(key: string, w: number, h: number, color: number) {
    if (this.textures.exists(key)) return; // ya existe (p. ej. al reiniciar la escena)
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillRect(0, 0, w, h);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  // Igual pero con un círculo (para las bolas de nieve).
  private makeCircleTexture(key: string, radius: number, color: number) {
    if (this.textures.exists(key)) return;
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillCircle(radius, radius, radius);
    g.generateTexture(key, radius * 2, radius * 2);
    g.destroy();
  }
}
