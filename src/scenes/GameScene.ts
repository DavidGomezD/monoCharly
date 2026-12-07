import Phaser from 'phaser';
import { Player } from '../objects/Player';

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

  constructor() {
    super('GameScene');
  }

  preload() {
    // Todavía no tenemos arte, así que generamos texturas con figuras.
    // Más adelante aquí harás: this.load.image('player', 'assets/player.png');
    this.makeRectTexture('player', 36, 42, 0xffffff);
    this.makeRectTexture('ground', 32, 32, 0x7e2553);
    this.makeCircleTexture('snow', 7, 0xc2e6ff);
  }

  create() {
    const { width, height } = this.scale;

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

    // --- Choques ---
    this.physics.add.collider(this.player, this.platforms);

    this.add.text(12, 10, 'Flechas: mover  |  Arriba: saltar  |  Z: disparar', {
      fontFamily: 'monospace',
      fontSize: '16px',
      color: '#ffccaa'
    });
  }

  update(time: number) {
    this.player.update(time);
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
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillRect(0, 0, w, h);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  // Igual pero con un círculo (para las bolas de nieve).
  private makeCircleTexture(key: string, radius: number, color: number) {
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillCircle(radius, radius, radius);
    g.generateTexture(key, radius * 2, radius * 2);
    g.destroy();
  }
}
