import Phaser from 'phaser';
import { THEME } from '../theme';

// Fondo PROVISIONAL del callejón, dibujado con Graphics UNA sola vez y guardado
// como textura. Después es una imagen estática más: no se redibuja cada frame
// (sería como recalcular un componente pesado en cada render en vez de memoizarlo).
//
// Para reemplazarlo por arte real: pon public/assets/backgrounds/alley.png
// (1152x648) y activa 'background' en src/assets.ts. Esta función ya no se usa.
//
// Capas, de atrás hacia adelante:
//   cielo (degradado) -> luna -> edificios con ventanas -> muro de ladrillo con
//   grafiti -> botes de basura -> muros laterales -> velo oscuro (para que el
//   fondo no compita con los personajes)

const C = THEME.colors;

export function createBackground(scene: Phaser.Scene, key: string, width: number, height: number) {
  const g = scene.add.graphics();
  // Generador con "semilla": siempre da el mismo callejón (no cambia al recargar)
  const rnd = new Phaser.Math.RandomDataGenerator(['callejon']);
  const wallTop = Math.round(height * 0.64);

  drawSky(g, width, wallTop);
  drawBuildings(g, rnd, width, wallTop);
  drawBrickWall(g, 0, wallTop, width, height - wallTop, 24, 12);
  drawGraffiti(g, rnd, width, wallTop, height);
  drawTrashCans(g, width, height);

  // Muros laterales del callejón (más claros para que se lean como "paredes")
  drawBrickWall(g, 0, 0, 24, height, 12, 8);
  drawBrickWall(g, width - 24, 0, 24, height, 12, 8);

  // Velo oscuro: baja el contraste del fondo
  g.fillStyle(0x000000, 0.3);
  g.fillRect(0, 0, width, height);

  g.generateTexture(key, width, height);
  g.destroy();
}

// Degradado hecho con franjas (fillGradientStyle solo funciona en WebGL)
function drawSky(g: Phaser.GameObjects.Graphics, width: number, height: number) {
  const top = Phaser.Display.Color.ValueToColor(C.skyTop);
  const bottom = Phaser.Display.Color.ValueToColor(C.skyBottom);
  const bands = 40;
  for (let i = 0; i < bands; i++) {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(top, bottom, bands - 1, i);
    g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    g.fillRect(0, Math.floor((i * height) / bands), width, Math.ceil(height / bands) + 1);
  }
  // Luna
  g.fillStyle(0xf4ecd0, 0.9);
  g.fillCircle(width * 0.78, 90, 34);
  g.fillStyle(C.skyTop, 0.9);
  g.fillCircle(width * 0.78 + 14, 82, 30);
}

function drawBuildings(g: Phaser.GameObjects.Graphics, rnd: Phaser.Math.RandomDataGenerator, width: number, groundY: number) {
  let x = 0;
  while (x < width) {
    const w = rnd.between(90, 170);
    const top = rnd.between(110, 300);
    g.fillStyle(C.building);
    g.fillRect(x, top, w - 6, groundY - top);

    // Ventanas: rejilla; algunas encendidas al azar
    for (let wy = top + 14; wy < groundY - 16; wy += 22) {
      for (let wx = x + 10; wx < x + w - 20; wx += 18) {
        const lit = rnd.frac() < 0.28;
        g.fillStyle(lit ? C.window : 0x0b0e1e, lit ? 0.85 : 1);
        g.fillRect(wx, wy, 8, 11);
      }
    }
    x += w;
  }
}

function drawBrickWall(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  brickW: number,
  brickH: number
) {
  g.fillStyle(C.brick);
  g.fillRect(x, y, w, h);
  g.fillStyle(C.brickLine);
  for (let row = 0; row * brickH < h; row++) {
    const by = y + row * brickH;
    g.fillRect(x, by, w, 2); // junta horizontal
    const offset = row % 2 === 0 ? 0 : brickW / 2; // hileras intercaladas
    for (let bx = x + offset; bx < x + w; bx += brickW) g.fillRect(bx, by, 2, brickH);
  }
}

// Trazos de grafiti: líneas en zigzag de colores, semitransparentes
function drawGraffiti(g: Phaser.GameObjects.Graphics, rnd: Phaser.Math.RandomDataGenerator, width: number, top: number, bottom: number) {
  const colors = [0xff5a4f, 0x4fd1ff, 0x9dff5a, 0xffd27a, 0xd77bff];
  for (let i = 0; i < 7; i++) {
    const cx = rnd.between(80, width - 200);
    const cy = rnd.between(top + 30, bottom - 90);
    g.lineStyle(rnd.between(4, 7), rnd.pick(colors), 0.55);
    g.beginPath();
    g.moveTo(cx, cy);
    for (let p = 1; p <= 6; p++) g.lineTo(cx + p * rnd.between(12, 22), cy + rnd.between(-22, 22));
    g.strokePath();
  }
}

function drawTrashCans(g: Phaser.GameObjects.Graphics, width: number, height: number) {
  const floorTop = height - 24;
  for (const x of [70, width * 0.42, width - 140]) {
    g.fillStyle(0x3d4450);
    g.fillRect(x, floorTop - 46, 30, 46);
    g.fillStyle(0x59616e);
    g.fillRect(x - 3, floorTop - 51, 36, 6);
    g.fillRect(x + 11, floorTop - 55, 8, 4); // asa de la tapa
    g.fillStyle(0x2b3039);
    for (const rx of [x + 7, x + 15, x + 23]) g.fillRect(rx, floorTop - 42, 2, 38);
  }
  // Un contenedor grande
  g.fillStyle(0x2f5d3a);
  g.fillRect(width * 0.7, floorTop - 60, 100, 60);
  g.fillStyle(0x24482d);
  g.fillRect(width * 0.7 - 4, floorTop - 66, 108, 8);
}
