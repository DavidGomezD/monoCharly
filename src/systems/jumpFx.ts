import Phaser from 'phaser';
import { animKey } from '../assets';

// EFECTOS DE SALTO TIPO CARICATURA
// Solo es decoración: no cambia la física ni las colisiones.
//
//  jumpFx(scene, sprite, size)  -> al despegar:
//     · la animación 'jump-dust' (hecha con Gemini): anillo de aire, nubes de polvo y
//       líneas de velocidad en el piso. Si la hoja no cargara, se dibuja a mano.
//     · (respaldo) líneas de velocidad que acompañan al personaje mientras sube
//  landFx(scene, sprite, size, strength) -> al caer: polvo y rayitas de impacto
//
// size: 1 = mono, 0.85 perros, 1.8 jefe.
// Para ajustar: colores, TRAIL_MS (cuánto dura la estela) y LINE_WIDTH.

const LINE_COLOR = 0xffffff;
const OUTLINE_COLOR = 0x1c0e08; // el mismo contorno oscuro de los personajes
const DUST_COLOR = 0xf1e6cf;
const DUST_SHADE = 0xc9b48e;
const LINE_WIDTH = 4;
const TRAIL_MS = 260;   // cuánto tiempo siguen saliendo líneas mientras sube
const TRAIL_EVERY = 35; // cada cuánto sale una tanda
// Los personajes van en esta capa (el jefe en 15) y el efecto justo debajo de cada uno:
// así el polvo y las líneas quedan DETRÁS del que salta, no tapándolo.
export const CHARACTER_DEPTH = 10;
let DEPTH = CHARACTER_DEPTH - 0.5;
const behind = (sprite: Phaser.GameObjects.Sprite) => { DEPTH = Math.max(1, sprite.depth - 0.5); };

export function jumpFx(scene: Phaser.Scene, sprite: Phaser.Physics.Arcade.Sprite, size = 1) {
  behind(sprite);
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  const x = body.center.x;
  const footY = body.bottom;

  // Con la hoja de Gemini basta: ya trae anillo, nubes y líneas de velocidad
  if (playDustSprite(scene, x, footY, size)) return;

  // Respaldo dibujado a mano si la hoja no cargó
  airRing(scene, x, footY, size);
  dustPuffs(scene, x, footY, size * 1.5, 3, 0.95);

  // Estela: varias tandas de líneas que siguen al personaje mientras sube
  const tandas = Math.floor(TRAIL_MS / TRAIL_EVERY);
  for (let i = 0; i < tandas; i++) {
    scene.time.delayedCall(i * TRAIL_EVERY, () => {
      if (!sprite.active || body.velocity.y >= -40) return; // ya no sube: se acaba la estela
      const fade = 1 - i / tandas; // las últimas, más cortas y tenues
      trailLines(scene, body, size, fade, i % 2 === 0);
    });
  }
}

export function landFx(scene: Phaser.Scene, sprite: Phaser.Physics.Arcade.Sprite, size = 1, strength = 1) {
  behind(sprite);
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  const s = size * Phaser.Math.Clamp(strength, 0.5, 1);
  dustPuffs(scene, body.center.x, body.bottom, s * 1.4, 3, 0.9);
  impactLines(scene, body.center.x, body.bottom, s);
}

// ---------- piezas ----------

// Animación de Gemini. El piso dentro de cada cuadro está a 197 de 214 px.
const DUST_KEY = 'jump-dust';
const DUST_GROUND = 197 / 214;
const DUST_SCALE = 0.5; // la hoja viene al doble de tamaño

function playDustSprite(scene: Phaser.Scene, x: number, footY: number, size: number) {
  const anim = animKey(DUST_KEY, 'puff');
  if (!scene.anims.exists(anim)) return false;
  const fx = scene.add.sprite(x, footY + 2, DUST_KEY, 0)
    .setOrigin(0.5, DUST_GROUND)
    .setScale(DUST_SCALE * size)
    .setDepth(DEPTH);
  fx.play(anim);
  fx.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => fx.destroy());
  return true;
}

// Línea blanca con contorno oscuro, igual que el estilo de los personajes
function outlinedLine(g: Phaser.GameObjects.Graphics, x1: number, y1: number, x2: number, y2: number, w: number) {
  g.lineStyle(w + 2.5, OUTLINE_COLOR, 0.55);
  g.lineBetween(x1, y1, x2, y2);
  g.lineStyle(w, LINE_COLOR, 1);
  g.lineBetween(x1, y1, x2, y2);
}

// Rayita afilada (punta arriba, gruesa abajo), como las líneas del arte de Gemini
function spike(g: Phaser.GameObjects.Graphics, len: number, w: number) {
  g.fillStyle(0xdfe9ff, 0.55);
  g.fillTriangle(-w * 0.8, len, w * 0.8, len, 0, -1);
  g.fillStyle(LINE_COLOR, 1);
  g.fillTriangle(-w * 0.45, len, w * 0.45, len, 0, 0);
}

// Anillo de aire aplastado que se abre desde los pies
function airRing(scene: Phaser.Scene, x: number, footY: number, size: number) {
  const g = scene.add.graphics({ x, y: footY }).setDepth(DEPTH);
  g.lineStyle(5.5 * size, OUTLINE_COLOR, 0.4);
  g.strokeEllipse(0, 0, 34 * size, 10 * size);
  g.lineStyle(3 * size, LINE_COLOR, 0.95);
  g.strokeEllipse(0, 0, 34 * size, 10 * size);
  scene.tweens.add({
    targets: g,
    scaleX: 2.6,
    scaleY: 1.6,
    alpha: 0,
    duration: 280,
    ease: 'Cubic.easeOut',
    onComplete: () => g.destroy()
  });
}

// Nubecitas redondas (dos tonos) que salen hacia los lados y se inflan
function dustPuffs(scene: Phaser.Scene, x: number, footY: number, size: number, perSide: number, alpha: number) {
  for (const dir of [-1, 1]) {
    for (let i = 0; i < perSide; i++) {
      const r = (5 + Math.random() * 3) * size * (1 - i * 0.18);
      const cx = x + dir * (6 + i * 5) * size;
      const cy = footY - r * 0.6;
      const puff = scene.add.container(cx, cy).setDepth(DEPTH);
      puff.add(scene.add.circle(0, r * 0.25, r, DUST_SHADE, alpha));
      puff.add(scene.add.circle(-r * 0.2, 0, r * 0.82, DUST_COLOR, alpha));
      puff.setScale(0.5);
      scene.tweens.add({
        targets: puff,
        x: cx + dir * (14 + i * 9) * size,
        y: cy - (3 + i * 3) * size,
        scale: 1.25,
        alpha: 0,
        duration: 300 + i * 70,
        delay: i * 25,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy()
      });
    }
  }
}

// Líneas verticales a los costados y debajo del personaje que va subiendo.
// Nacen pegadas a él y se quedan atrás estirándose: se lee como "velocidad".
function trailLines(scene: Phaser.Scene, body: Phaser.Physics.Arcade.Body, size: number, fade: number, wide: boolean) {
  const halfW = body.width / 2;
  const spots = wide
    ? [-halfW - 4 * size, halfW + 4 * size]            // a los costados
    : [-halfW * 0.55, 0, halfW * 0.55];              // por debajo, más juntas
  const baseY = wide ? body.bottom - body.height * 0.35 : body.bottom + 2;
  spots.forEach((dx, k) => {
    const len = (wide ? 26 : 20) * size * (0.55 + 0.45 * fade) * (k === 1 ? 1 : 0.8);
    const g = scene.add.graphics({ x: body.center.x + dx, y: baseY }).setDepth(DEPTH);
    spike(g, len, LINE_WIDTH * size * (0.6 + 0.4 * fade));
    g.setAlpha(0.95 * (0.5 + 0.5 * fade));
    scene.tweens.add({
      targets: g,
      y: baseY + 14 * size,
      scaleY: 1.9,
      alpha: 0,
      duration: 230,
      ease: 'Quad.easeOut',
      onComplete: () => g.destroy()
    });
  });
}

// Rayitas de impacto en diagonal al caer (como un "¡pum!")
function impactLines(scene: Phaser.Scene, x: number, footY: number, size: number) {
  for (const dir of [-1, 1]) {
    for (const angle of [25, 55]) {
      const rad = Phaser.Math.DegToRad(angle);
      const g = scene.add.graphics({ x: x + dir * 12 * size, y: footY - 4 * size }).setDepth(DEPTH);
      const len = (angle === 25 ? 14 : 11) * size;
      outlinedLine(g, 0, 0, dir * Math.cos(rad) * len, -Math.sin(rad) * len, 3 * size);
      scene.tweens.add({
        targets: g,
        x: g.x + dir * 8 * size,
        y: g.y - 4 * size,
        alpha: 0,
        duration: 220,
        ease: 'Quad.easeOut',
        onComplete: () => g.destroy()
      });
    }
  }
}
