// MANIFEST de recursos: la lista de TODO el arte que el juego sabe usar.
// Es como un package.json de assets o el "providers" de un módulo de Nest:
// un solo lugar declara qué existe, y BootScene lo carga.
//
// ---------- Cómo funciona ----------
// Cada recurso tiene una CLAVE (key). Esa clave es la textura que usan Player,
// Enemy, LevelBuilder... sin saber si viene de un PNG o de una figura generada.
//   - enabled: true  -> BootScene carga el archivo de public/assets/...
//   - enabled: false -> no se pide nada; se usa la figura generada con Graphics
//                       (src/art/placeholders.ts) con la MISMA clave.
// Si un archivo está enabled pero falla al cargar (no existe, nombre mal escrito),
// se avisa en la consola y también se usa la figura generada: el juego nunca se rompe.
//
// ---------- Cómo activar un recurso real ----------
// 1. Copia el PNG en la carpeta indicada (lee public/assets/README.md).
// 2. Revisa que frameWidth/frameHeight coincidan con tu spritesheet.
// 3. Ajusta los cuadros (frames) de cada animación si tu hoja los tiene en otro orden.
// 4. Cambia enabled a true y recarga. Las animaciones se crean solas.
//
// ¿Por qué un flag y no "detectar si el archivo existe"? Porque el navegador no puede
// listar carpetas: tendría que pedir cada archivo y esperar un 404. Con el flag,
// lo que se carga es explícito (como una variable de entorno / feature flag).

export interface AnimDef {
  name: string;               // la animación se llamará `${key}-${name}`, p. ej. 'monkey-walk'
  frames: number[];           // índices de cuadro dentro de la hoja (0 = arriba a la izquierda)
  frameRate: number;          // cuadros por segundo
  repeat: number;             // -1 = en bucle, 0 = una vez
}

export interface SpriteSheetAsset {
  key: string;
  file: string;               // relativo a public/
  frameWidth: number;
  frameHeight: number;
  enabled: boolean;
  anims: AnimDef[];
}

export interface ImageAsset {
  key: string;
  file: string;
  enabled: boolean;
}

// Arma un rango de cuadros: range(2, 5) -> [2, 3, 4, 5]
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// Animaciones de perro: TODAS las razas usan la misma distribución de cuadros
const dogAnims: AnimDef[] = [
  { name: 'walk', frames: range(0, 3), frameRate: 8, repeat: -1 },
  { name: 'mud1', frames: [4], frameRate: 1, repeat: 0 }, // poco lodo
  { name: 'mud2', frames: [5], frameRate: 1, repeat: 0 },
  { name: 'mud3', frames: [6], frameRate: 1, repeat: 0 }, // casi bola
  { name: 'defeated', frames: [7], frameRate: 1, repeat: 0 }
];

export const SPRITESHEETS: SpriteSheetAsset[] = [
  {
    // Hoja real (lección 10): 10 cuadros de 72x64 en una fila.
    // Se recortó de docs/arte/monkey-hoja-original.jpg: fondo quitado, reducido
    // y alineado por la banda roja (centro del cuadro) y los pies (borde de abajo).
    //   0-3 caminar · 4 agachado · 5 en el aire · 6 ojos cerrados · 7-9 lanzar
    // Es más ancho que alto porque la cola (izquierda) y el brazo al lanzar
    // (derecha) sobresalen; la caja de colisión sigue siendo BODY.PLAYER (36x42).
    key: 'monkey',
    file: 'assets/sprites/monkey.png',
    frameWidth: 72,
    frameHeight: 64,
    enabled: true,
    anims: [
      { name: 'idle', frames: [0], frameRate: 1, repeat: 0 },
      { name: 'walk', frames: range(0, 3), frameRate: 10, repeat: -1 },
      { name: 'jump', frames: [5], frameRate: 1, repeat: 0 },
      // 3 cuadros a 15 fps = 200 ms = Player.THROW_ANIM_TIME
      { name: 'throw', frames: range(7, 9), frameRate: 15, repeat: 0 },
      { name: 'hurt', frames: [6], frameRate: 1, repeat: 0 }
    ]
  },
  { key: 'dog-terrier', file: 'assets/sprites/dog-terrier.png', frameWidth: 48, frameHeight: 48, enabled: false, anims: dogAnims },
  { key: 'dog-bulldog', file: 'assets/sprites/dog-bulldog.png', frameWidth: 48, frameHeight: 48, enabled: false, anims: dogAnims },
  { key: 'dog-hound', file: 'assets/sprites/dog-hound.png', frameWidth: 48, frameHeight: 48, enabled: false, anims: dogAnims },
  {
    key: 'mudball',
    file: 'assets/sprites/mudball.png',
    frameWidth: 48,
    frameHeight: 48,
    enabled: false,
    anims: [{ name: 'roll', frames: range(0, 3), frameRate: 14, repeat: -1 }]
  }
];

export const IMAGES: ImageAsset[] = [
  { key: 'mud', file: 'assets/sprites/mud-shot.png', enabled: false },          // disparo
  { key: 'platform', file: 'assets/tiles/platform.png', enabled: false },       // 24x24, se repite
  { key: 'background', file: 'assets/backgrounds/alley.png', enabled: false },  // 1152x648
  { key: 'life-icon', file: 'assets/sprites/life-icon.png', enabled: true }     // 16x16 cara de mono (de la hoja del mono)
];

// Nombre completo de una animación: animKey('monkey', 'walk') -> 'monkey-walk'
export const animKey = (key: string, name: string) => `${key}-${name}`;
