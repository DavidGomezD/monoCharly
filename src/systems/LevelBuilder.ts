import Phaser from 'phaser';
import { GRAVITY } from '../constants';
import { findLevelProblems, LevelData, TILE } from '../levels';
import { Enemy } from '../objects/Enemy';
import { Player } from '../objects/Player';
import { Point } from './safeSpawn';

// Convierte un LevelData (datos puros) en objetos de Phaser.
// Es una "fábrica": la escena le dice QUÉ nivel quiere y el builder sabe CÓMO
// armarlo. Como un provider de Nest que la escena "inyecta" y usa.
export class LevelBuilder {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly level: LevelData
  ) {
    // Si el nivel tiene errores de diseño, avisar en la consola del navegador (F12).
    // Altura máxima del salto: v² / (2·g)  →  560² / 2400 ≈ 130 px
    const maxJump = Player.JUMP_FORCE ** 2 / (2 * GRAVITY);
    for (const problem of findLevelProblems(level, maxJump)) {
      console.warn(`[nivel "${level.name}"] ${problem}`);
    }
  }

  // ---------- Plataformas ----------

  createPlatforms(): Phaser.Physics.Arcade.StaticGroup {
    const platforms = this.scene.physics.add.staticGroup();
    // El PISO (la fila más baja) no se dibuja: el fondo ya trae la banqueta y la
    // calle, así que el mono camina sobre ellas. Sigue siendo sólido (cuerpo invisible).
    const floorRow = Math.max(...this.level.platforms.map((p) => p.y));
    for (const p of this.level.platforms) {
      this.addPlatform(platforms, p.x * TILE, p.y * TILE, p.width * TILE, p.y !== floorRow);
    }
    return platforms;
  }

  // Una plataforma son DOS cosas:
  //  - lo que se VE: un TileSprite que repite el azulejo 'platform' (madera + metal)
  //    a lo ancho, en vez de estirarlo (estirado, el arte se deformaría).
  //  - lo que CHOCA: un cuerpo estático invisible del mismo tamaño.
  // Separar vista y física es como separar el componente de UI de su lógica:
  // puedes cambiar el arte sin tocar las colisiones.
  private addPlatform(group: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, w: number, visible = true) {
    if (visible) this.scene.add.tileSprite(x, y, w, TILE, 'platform').setOrigin(0, 0);

    const p = group.create(x + w / 2, y + TILE / 2, 'platform') as Phaser.Physics.Arcade.Sprite;
    p.setDisplaySize(w, TILE).setVisible(false);
    // El piso de la calle nunca se atraviesa (ni con ↓): así no te sales del nivel
    p.setData('floor', !visible);
    p.refreshBody(); // obligatorio en cuerpos estáticos tras cambiar tamaño

    // Plataforma atravesable ("one-way"): solo es sólida por ARRIBA.
    // Desde abajo y por los lados se atraviesa.
    const body = p.body as Phaser.Physics.Arcade.StaticBody;
    body.checkCollision.down = false;
    body.checkCollision.left = false;
    body.checkCollision.right = false;
  }

  // ---------- Enemigos ----------

  // La escena llama update() de cada enemigo en cada frame, con el RELOJ DE JUEGO
  // (antes lo hacía el grupo con runChildUpdate, pero pasaba el reloj de Phaser,
  // que sigue corriendo durante la pausa).
  createEnemies(speedMultiplier: number): Phaser.Physics.Arcade.Group {
    const enemies = this.scene.physics.add.group({
      collideWorldBounds: true
    });
    for (const e of this.level.enemies) {
      const pos = LevelBuilder.toPixels(e);
      enemies.add(new Enemy(this.scene, pos.x, pos.y, speedMultiplier));
    }
    return enemies;
  }

  // ---------- Puntos de aparición (en px) ----------

  get playerStart(): Point {
    return LevelBuilder.toPixels(this.level.playerStart);
  }

  // Puntos donde el jugador podría reaparecer: sobre cada plataforma,
  // en el centro y cerca de cada orilla si es ancha.
  get spawnPoints(): Point[] {
    return this.level.platforms.flatMap((p) => {
      const cols = p.width >= 6 ? [p.x + 2, p.x + p.width / 2, p.x + p.width - 2] : [p.x + p.width / 2];
      return cols.map((x) => LevelBuilder.toPixels({ x, y: p.y }));
    });
  }

  // Celda -> px de los PIES: el borde superior de la plataforma de esa fila.
  // Antes devolvía el CENTRO del personaje (una celda arriba), lo que solo
  // funcionaba con dibujos de ~42 px de alto: con el sprite real del mono
  // (64 px) sus pies quedaban dentro del piso y caía a través de todo.
  // Ahora cada personaje calcula su centro según su tamaño (placeOnFeet).
  static toPixels(cell: Point): Point {
    return { x: cell.x * TILE, y: cell.y * TILE };
  }
}
