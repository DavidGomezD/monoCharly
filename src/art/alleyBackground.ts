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

// Tapas de los dos botes metálicos: esquina de arriba a la izquierda de cada recorte.
// En alley.png los botes están ABIERTOS; estas tapas van encima exactamente donde estaban,
// así el fondo se ve igual hasta que el mono toma una (ver objects/TrashLids.ts).
const CAN_LIDS = [
  { key: 'can-lid-1', x: 365, y: 565 },
  { key: 'can-lid-2', x: 399, y: 561 }
];

export function addAlleyBackground(scene: Phaser.Scene): { lids: Phaser.GameObjects.Image[] } {
  scene.add.image(0, 0, 'background').setOrigin(0, 0);
  const lids = addCanLids(scene);

  // Con el fondo provisional (dibujado con código) no hay ventanas que animar
  if (!scene.textures.exists('background-lit')) return { lids };

  WINDOWS.forEach((w) => addWindow(scene, w));
  addLampGlow(scene);
  return { lids };
}

function addCanLids(scene: Phaser.Scene) {
  return CAN_LIDS.filter((l) => scene.textures.exists(l.key)).map((l) => {
    // Filtro suave: en la mano del mono se ven más grandes (x1.5)
    scene.textures.get(l.key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const img = scene.add.image(l.x, l.y, l.key).setOrigin(0, 0);
    // Origen al centro (lo que usa TrashLids), sin moverla de lugar
    return img.setOrigin(0.5, 0.5).setPosition(l.x + img.width / 2, l.y + img.height / 2);
  });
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
