import Phaser from 'phaser';

// Fondo del callejón con luces animadas.
//
// Truco: usamos DOS versiones de la misma imagen.
//   - 'background'     -> alley.png: todas las ventanas APAGADAS (es la base).
//   - 'background-lit' -> alley-lit.png: la original, con las ventanas ENCENDIDAS.
// Para "prender" una ventana ponemos encima la versión encendida recortada solo
// a ese rectángulo (setCrop), y para "apagarla" le bajamos el alpha a 0.
// Es como un <img> con clip-path encima de otro: sin dibujar nada nuevo.
//
// El farol es una textura de brillo (degradado radial) con blend ADD: suma luz
// a lo que hay debajo, así que solo aclara. Su alpha "respira" y a veces parpadea.

// Rectángulos de las ventanas encendidas en alley-lit.png (x, y, ancho, alto)
const WINDOWS = [
  { x: 955, y: 124, w: 16, h: 20 },
  { x: 779, y: 179, w: 12, h: 17 },
  { x: 830, y: 180, w: 26, h: 25 },
  { x: 984, y: 195, w: 26, h: 37 }
];
const LAMP = { x: 758, y: 324 }; // centro de la luz del farol

export function addAlleyBackground(scene: Phaser.Scene) {
  scene.add.image(0, 0, 'background').setOrigin(0, 0);

  // Con el fondo provisional (dibujado con código) no hay ventanas que animar
  if (!scene.textures.exists('background-lit')) return;

  WINDOWS.forEach((w) => addWindow(scene, w));
  addLampGlow(scene);
}

function addWindow(scene: Phaser.Scene, w: { x: number; y: number; w: number; h: number }) {
  const lit = scene.add.image(0, 0, 'background-lit').setOrigin(0, 0).setCrop(w.x, w.y, w.w, w.h);
  lit.setAlpha(Math.random() < 0.7 ? 1 : 0); // casi todas empiezan prendidas

  // Cada ventana tiene su propio "reloj": cambia cada 3-10 s, a destiempo de las demás
  const toggle = () => {
    const on = lit.alpha < 0.5;
    scene.tweens.add({ targets: lit, alpha: on ? 1 : 0, duration: on ? 80 : 250 });
    scene.time.delayedCall(Phaser.Math.Between(3000, 10000), toggle);
  };
  scene.time.delayedCall(Phaser.Math.Between(1000, 8000), toggle);
}

function addLampGlow(scene: Phaser.Scene) {
  if (!scene.textures.exists('lamp-glow')) createGlowTexture(scene, 'lamp-glow', 180);

  const glow = scene.add.image(LAMP.x, LAMP.y, 'lamp-glow')
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.35);

  // Respiración suave: sube y baja sin parar (yoyo = ida y vuelta)
  scene.tweens.add({
    targets: glow,
    alpha: 0.5,
    scale: 1.06,
    duration: 1400,
    ease: 'Sine.easeInOut',
    yoyo: true,
    repeat: -1
  });

  // De vez en cuando, un parpadeo rápido (foco viejo)
  const flicker = () => {
    scene.tweens.add({
      targets: glow,
      alpha: 0.1,
      duration: 50,
      yoyo: true,
      repeat: Phaser.Math.Between(1, 3)
    });
    scene.time.delayedCall(Phaser.Math.Between(4000, 12000), flicker);
  };
  scene.time.delayedCall(Phaser.Math.Between(2000, 6000), flicker);
}

// Degradado radial cálido dibujado en un <canvas> una sola vez
function createGlowTexture(scene: Phaser.Scene, key: string, size: number) {
  const tex = scene.textures.createCanvas(key, size, size);
  if (!tex) return;
  const ctx = tex.getContext();
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 220, 140, 1)');
  grad.addColorStop(0.25, 'rgba(255, 170, 80, 0.55)');
  grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  tex.refresh();
}
