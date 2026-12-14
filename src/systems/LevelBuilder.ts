import Phaser from 'phaser';
import { GRAVITY } from '../constants';
import { findLevelProblems, LevelData, TILE } from '../levels';
import { Enemy } from '../objects/Enemy';
import { Player } from '../objects/Player';
import { Point } from './safeSpawn';

// DISEÑOS DE PLATAFORMA. Cada uno es un azulejo que se repite a lo ancho.
// height: alto del DIBUJO. up: cuántos px del dibujo van ARRIBA del borde donde se
// para el mono (el barandal de la escalera de incendio); lo demás va de ahí hacia
// abajo y, si mide más de TILE (24 px), "cuelga" (tubos, soportes, armazón).
// La colisión siempre mide TILE de alto, sea cual sea el dibujo.
// Para agregar un diseño: su imagen en public/assets/tiles, su entrada en IMAGES
// (assets.ts) y una línea aquí. Los que no se cargaron se ignoran solos.
// Por ahora SOLO la cornisa de concreto. Para volver a mezclar diseños, quita el // de su línea.
// caps: true = tiene piezas de REMATE para sus orillas ('<key>-left' y '<key>-right'),
// así la plataforma no se ve "cortada". Junto a una pared del nivel no se ponen.
type PlatformStyle = { key: string; height: number; up: number; caps?: boolean };
const PLATFORM_STYLES: PlatformStyle[] = [
  // { key: 'platform', height: TILE, up: 0 },                // barda de ladrillo con aplanado (la original)
  // { key: 'platform-wood', height: 32, up: 0 },         // andamio de madera con tubería
  // { key: 'platform-crates', height: 32, up: 0 },       // tarimas con huacales de fruta
  // { key: 'platform-awning', height: 30, up: 0 },       // toldo de tienda a rayas
  // { key: 'platform-brick', height: 28, up: 0 },        // ladrillo con remate de piedra y graffiti
  { key: 'platform-cornice', height: 28, up: 0, caps: true }, // cornisa de concreto con tubo de cobre y cables
  // { key: 'platform-fireescape', height: 46, up: 14 },   // escalera de incendio (con barandal)
];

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
    // Para que no todas se vean iguales: cada PISO (fila) usa un diseño, alternando,
    // y cada nivel empieza el ciclo en un diseño distinto.
    const styles = PLATFORM_STYLES.filter((s) => this.scene.textures.exists(s.key));
    const rows = [...new Set(this.level.platforms.map((p) => p.y))].filter((y) => y !== floorRow).sort((a, b) => a - b);
    const seed = [...this.level.name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
    for (const p of this.level.platforms) {
      const style = styles[(rows.indexOf(p.y) + seed) % styles.length];
      this.addPlatform(platforms, p.x * TILE, p.y * TILE, p.width * TILE, p.y !== floorRow, style);
    }
    return platforms;
  }

  // Una plataforma son DOS cosas:
  //  - lo que se VE: un TileSprite que repite el azulejo 'platform' (madera + metal)
  //    a lo ancho, en vez de estirarlo (estirado, el arte se deformaría).
  //  - lo que CHOCA: un cuerpo estático invisible del mismo tamaño.
  // Separar vista y física es como separar el componente de UI de su lógica:
  // puedes cambiar el arte sin tocar las colisiones.
  private addPlatform(
    group: Phaser.Physics.Arcade.StaticGroup,
    x: number, y: number, w: number,
    visible = true,
    style = PLATFORM_STYLES[0]
  ) {
    if (visible) this.drawPlatform(x, y - style.up, w, style);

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

  // Lo que se VE de una plataforma: remate izquierdo + tira repetida + remate derecho
  private drawPlatform(x: number, top: number, w: number, style: PlatformStyle) {
    const left = `${style.key}-left`;
    const right = `${style.key}-right`;
    const hasCaps = !!style.caps && this.scene.textures.exists(left) && this.scene.textures.exists(right);
    const capW = hasCaps ? this.scene.textures.get(left).getSourceImage().width : 0;
    // Sin remate del lado que toca la pared del nivel (ahí "entra" al muro)
    const capL = hasCaps && x > 0 && w >= capW * 2;
    const capR = hasCaps && x + w < this.scene.scale.width && w >= capW * 2;
    const midX = x + (capL ? capW : 0);
    const midW = w - (capL ? capW : 0) - (capR ? capW : 0);
    this.scene.add.tileSprite(midX, top, midW, style.height, style.key).setOrigin(0, 0);
    if (capL) this.scene.add.image(x, top, left).setOrigin(0, 0);
    if (capR) this.scene.add.image(x + w - capW, top, right).setOrigin(0, 0);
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
