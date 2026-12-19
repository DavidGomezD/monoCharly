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

// Animaciones de perro: TODAS las razas usan la misma distribución de cuadros.
// Hoja real (lección 11): 9 cuadros de 52x44 por raza, recortados de
// docs/arte/perros-hoja-v3.jpg (versión mejorada con fondo liso; la primera es perros-hoja-original.jpg).
// Perros a la escala del mono; bolas de 38 px. 44 de alto por las orejas del chihuahua en su bola
// y 52 de ancho por el bulldog.
//   0-2 caminar · 3 poco lodo · 4 mucho lodo · 5 atrapado en la bola · 6-8 bola rodando
const DOG_FRAME = { frameWidth: 52, frameHeight: 44 };
// Hoja de cada perro (18 cuadros de 52x44):
//   0-2 caminar (versión anterior, ya no se usa) · 3-4 con lodo · 5 bola con su cara · 6-8 bola rodando
//   9-14 caminar (ciclo de 6, hecho con Gemini: docs/arte/perro-<raza>-caminar.jpg)
//   15-16 aturdido (tapa de bote) · 17 golpeado, sale volando (docs/arte/perro-<raza>-aturdido.jpg)
const dogAnims: AnimDef[] = [
  { name: 'walk', frames: range(9, 14), frameRate: 12, repeat: -1 },
  // El enemigo tiene 3 etapas de lodo antes de ser bola (Enemy.MAX_MUD = 4);
  // el arte trae 2, así que la 2 y la 3 comparten cuadro.
  { name: 'mud1', frames: [3], frameRate: 1, repeat: 0 }, // poco lodo
  { name: 'mud2', frames: [4], frameRate: 1, repeat: 0 },
  { name: 'mud3', frames: [4], frameRate: 1, repeat: 0 }, // casi bola
  { name: 'trapped', frames: [5], frameRate: 1, repeat: 0 }, // bola con la cara de SU raza
  { name: 'roll', frames: range(6, 8), frameRate: 14, repeat: -1 },
  { name: 'stunned', frames: [15, 16], frameRate: 3, repeat: -1 }, // tambaleándose (las estrellitas las pone Enemy)
  { name: 'defeated', frames: [17], frameRate: 1, repeat: 0 }      // sale volando con cara de dolor
];

export const SPRITESHEETS: SpriteSheetAsset[] = [
  {
    // Hoja real: 46 cuadros de 72x64 en una fila.
    // Versión 4: poses nuevas de Nano Banana (docs/arte/mono-v4-*.jpg) recortadas del verde,
    // escaladas para que la cabeza mida lo mismo en todas, alineadas por la banda roja
    // (centro del cuadro) y los pies (borde de abajo), con contorno oscuro de 1 px.
    //   0-3   quieto (respira, mueve la cola, 3 = parpadeo)
    //   4-11  caminar (ciclo de 8)
    //   12    agachado (aterrizaje) · 13-14 subiendo · 15-16 cayendo
    //   17-19 patada · 20-21 golpeado · 22-24 victoria
    //   25-27 lanzar (de la hoja v3)
    //   28-31 quieto con tapa · 32-39 caminar con tapa · 40-42 saltar/caer con tapa · 43-45 lanzar la tapa
    // Es más ancho que alto porque la cola (izquierda) y el brazo al lanzar
    // (derecha) sobresalen; la caja de colisión sigue siendo BODY.PLAYER (36x42).
    key: 'monkey',
    file: 'assets/sprites/monkey.png',
    frameWidth: 72,
    frameHeight: 64,
    enabled: true,
    anims: [
      // Respira despacio y de vez en cuando parpadea (cuadro 3)
      { name: 'idle', frames: [0, 1, 0, 2, 0, 1, 0, 3], frameRate: 5, repeat: -1 },
      { name: 'walk', frames: range(4, 11), frameRate: 14, repeat: -1 },
      { name: 'jump', frames: [13, 14], frameRate: 10, repeat: 0 },   // subiendo
      { name: 'fall', frames: [15, 16], frameRate: 8, repeat: 0 },    // cayendo
      { name: 'land', frames: [12], frameRate: 1, repeat: 0 },        // aterrizaje (Player.LAND_ANIM_TIME)
      // 3 cuadros a 15 fps = 200 ms = Player.THROW_ANIM_TIME
      { name: 'throw', frames: range(25, 27), frameRate: 15, repeat: 0 },
      { name: 'kick', frames: range(17, 19), frameRate: 15, repeat: 0 },
      // 2 cuadros a 5 fps = 400 ms = Player.HURT_ANIM_TIME
      { name: 'hurt', frames: [20, 21], frameRate: 5, repeat: 0 },
      { name: 'victory', frames: [22, 23, 24, 23], frameRate: 6, repeat: -1 },
      // CON TAPA DE BOTE (docs/arte/mono-tapa-*.jpg): se usan mientras la carga
      { name: 'idle-lid', frames: [28, 29, 28, 30, 28, 29, 28, 31], frameRate: 5, repeat: -1 },
      { name: 'walk-lid', frames: range(32, 39), frameRate: 14, repeat: -1 },
      { name: 'jump-lid', frames: [40, 41], frameRate: 10, repeat: 0 },
      { name: 'fall-lid', frames: [42], frameRate: 1, repeat: 0 },
      { name: 'throw-lid', frames: range(43, 45), frameRate: 15, repeat: 0 }
    ]
  },
  { key: 'dog-terrier', file: 'assets/sprites/dog-terrier.png', ...DOG_FRAME, enabled: true, anims: dogAnims },
  { key: 'dog-chihuahua', file: 'assets/sprites/dog-chihuahua.png', ...DOG_FRAME, enabled: true, anims: dogAnims },
  { key: 'dog-bulldog', file: 'assets/sprites/dog-bulldog.png', ...DOG_FRAME, enabled: true, anims: dogAnims },
  {
    // Bola GENÉRICA: solo se usa si un perro no tiene arte real
    // (con arte, cada raza usa su propia bola: cuadros 5-8 de su hoja).
    key: 'mudball',
    file: 'assets/sprites/mudball.png',
    frameWidth: 48,
    frameHeight: 48,
    enabled: false,
    anims: [{ name: 'roll', frames: range(0, 3), frameRate: 14, repeat: -1 }]
  },
  {
    // Disparo: bola de lodo de 4 cuadros que gira en el aire (docs/arte/lodo-original.jpg)
    key: 'mud',
    file: 'assets/sprites/mud-shot.png',
    frameWidth: 14,
    frameHeight: 14,
    enabled: true,
    anims: [{ name: 'spin', frames: range(0, 3), frameRate: 14, repeat: -1 }]
  },
  {
    // Tapa de bote en manos del mono (docs/arte/tapa-original.jpg). 4 cuadros de 40x40:
    // 0 en reposo · 1 inclinada (cargada a la cintura) · 2 de canto y 3 de frente (girando al volar).
    // Las tapas SOBRE los botes son recortes del fondo (can-lid-1/2), para que combinen con la pintura.
    key: 'trash-lid',
    file: 'assets/sprites/trash-lid.png',
    frameWidth: 40,
    frameHeight: 40,
    enabled: true,
    anims: []
  },
  {
    // Efecto de salto (docs/arte/efecto-salto-original.jpeg, hecho con Gemini): anillo de aire,
    // nubes de polvo y líneas de velocidad. 6 cuadros de 192x214 al DOBLE de tamaño: se
    // dibuja a escala 0.5 (más grande para el jefe sin que se vea borroso).
    key: 'jump-dust',
    file: 'assets/sprites/jump-dust.png',
    frameWidth: 192,
    frameHeight: 214,
    enabled: true,
    anims: [{ name: 'puff', frames: range(0, 5), frameRate: 20, repeat: 0 }]
  },
  {
    // JEFE: dóberman con collar de púas. Hoja de 10 cuadros (5x2) mirando a la derecha:
    // 0 parado, 1-2 corriendo, 3 raspando el piso, 4 aullando,
    // 5 saltando, 6 sacudiéndose, 7 mareado, 8 golpeado, 9 derrotado
    key: 'boss-doberman',
    file: 'assets/sprites/boss-doberman.png',
    frameWidth: 96,
    frameHeight: 80,
    enabled: true, // docs/arte/doberman-hoja.jpg
    anims: [
      { name: 'idle', frames: [0], frameRate: 1, repeat: -1 },
      { name: 'walk', frames: [1, 0, 2, 0], frameRate: 6, repeat: -1 },
      { name: 'run', frames: [1, 2], frameRate: 12, repeat: -1 },
      { name: 'paw', frames: [3, 0], frameRate: 8, repeat: -1 },
      { name: 'howl', frames: [4], frameRate: 1, repeat: -1 },
      { name: 'jump', frames: [5], frameRate: 1, repeat: -1 },
      { name: 'shake', frames: [6], frameRate: 1, repeat: -1 },
      { name: 'dizzy', frames: [7], frameRate: 1, repeat: -1 },
      { name: 'hurt', frames: [8], frameRate: 1, repeat: -1 },
      { name: 'defeated', frames: [9], frameRate: 1, repeat: 0 }
    ]
  }
];

export const IMAGES: ImageAsset[] = [
  { key: 'platform', file: 'assets/tiles/platform.png', enabled: true },        // 125x24, se repite a lo ancho (docs/arte/plataforma-original.jpg)
  // Más diseños de plataforma (ver PLATFORM_STYLES en systems/LevelBuilder.ts)
  { key: 'platform-wood', file: 'assets/tiles/platform-wood.png', enabled: true }, // 119x32: andamio de madera con tubería (docs/arte/plataforma-madera-original.jpg)
  { key: 'platform-crates', file: 'assets/tiles/platform-crates.png', enabled: true }, // 87x32: tarimas con huacales de fruta (docs/arte/plataforma-cajas-original.jpg)
  { key: 'platform-awning', file: 'assets/tiles/platform-awning.png', enabled: true }, // 78x30: toldo de tienda a rayas (docs/arte/plataforma-toldo-original.jpg)
  { key: 'platform-brick', file: 'assets/tiles/platform-brick.png', enabled: true }, // 146x28: ladrillo con remate de piedra y graffiti (docs/arte/plataforma-ladrillo-original.jpg)
  { key: 'platform-cornice', file: 'assets/tiles/platform-cornice.png', enabled: true }, // 144x28: cornisa de concreto con tubo de cobre y cables (docs/arte/plataforma-cornisa-original.jpg)
  // Remates de las orillas de la cornisa, 57x29 (docs/arte/plataforma-cornisa-remates-original.jpg)
  { key: 'platform-cornice-left', file: 'assets/tiles/platform-cornice-left.png', enabled: true },
  { key: 'platform-cornice-right', file: 'assets/tiles/platform-cornice-right.png', enabled: true },
  { key: 'platform-fireescape', file: 'assets/tiles/platform-fireescape.png', enabled: true }, // 125x46: escalera de incendio (con barandal) (docs/arte/plataforma-escalera-incendio-original.jpg)
  { key: 'background', file: 'assets/backgrounds/alley.png', enabled: true },   // 1152x648, ventanas apagadas (docs/arte/fondo-original.jpg)
  { key: 'boss-spike', file: 'assets/sprites/boss-spike.png', enabled: true },   // 24x14 púa del collar, apunta a la derecha (docs/arte/puas-polvo-original.jpg)
  { key: 'boss-wave', file: 'assets/sprites/boss-wave.png', enabled: true },     // 52x24 onda de polvo del salto, corre a la derecha
  // Consumibles (src/objects/PowerUps.ts)
  // (arte: docs/arte/consumibles-original.jpg)
  { key: 'item-soda', file: 'assets/sprites/item-soda.png', enabled: true },        // 9x24 refresco: velocidad [Q]
  { key: 'item-fish', file: 'assets/sprites/item-fish.png', enabled: true },        // 25x14 pescado: escudo de olor [W]
  { key: 'item-gum', file: 'assets/sprites/item-gum.png', enabled: true },          // 18x14 chicle: pega a los perros [E]
  { key: 'item-chicken', file: 'assets/sprites/item-chicken.png', enabled: true },  // 22x17 pierna de pollo: +1 vida
  { key: 'gum-blob', file: 'assets/sprites/gum-blob.png', enabled: true },          // 29x14 chicle pegado bajo un perro
  { key: 'cookie', file: 'assets/sprites/cookie.png', enabled: true },          // 18x18 galleta de premio
  { key: 'background-lit', file: 'assets/backgrounds/alley-lit.png', enabled: true }, // la misma con ventanas prendidas (src/art/alleyBackground.ts)
  // Tapas de los 2 botes de basura del fondo (recortadas de la imagen original; en alley.png
  // los botes quedaron ABIERTOS). Se pueden tomar y lanzar: ver objects/TrashLids.ts
  { key: 'can-lid-1', file: 'assets/sprites/can-lid-1.png', enabled: true },
  { key: 'can-lid-2', file: 'assets/sprites/can-lid-2.png', enabled: true },
  { key: 'life-icon', file: 'assets/sprites/life-icon.png', enabled: true },    // 16x16 cara de mono (de la hoja del mono)
  // Introducción: el carrito de Charly (mirando a la derecha, ventana transparente)
  { key: 'car', file: 'assets/sprites/car.png', enabled: true },                // 168x69, sin llantas ni defensa (docs/arte/carro-original.jpg)
  { key: 'car-wheel', file: 'assets/sprites/car-wheel.png', enabled: true },    // 31x31
  { key: 'car-bumper', file: 'assets/sprites/car-bumper.png', enabled: true },  // 30x18, la defensa delantera
  { key: 'logo', file: 'assets/ui/logo.png', enabled: true }                   // 860x223 logo gótico cromado del menú (docs/arte/logo-original.jpg)
];

// ---------- Sonido ----------
// Efectos de sonido (archivos en public/assets/audio/). Igual que el arte:
// enabled: false -> no se carga y el juego queda en silencio para ese efecto.
// volume: 0 a 1, para equilibrar unos efectos contra otros.
// Para crear efectos retro: https://sfxr.me (botón para descargar .wav).
export interface AudioAsset {
  key: string;
  // Una ruta, o varias en orden de preferencia: el navegador usa la primera que pueda leer
  file: string | string[];
  enabled: boolean;
  volume?: number;
}

export const AUDIO: AudioAsset[] = [
  { key: 'sfx-jump', file: 'assets/audio/jump.wav', enabled: true, volume: 0.5 },  // el mono salta
  { key: 'sfx-throw', file: 'assets/audio/throw.wav', enabled: true, volume: 0.4 }, // lanza lodo (suena seguido: más bajo)
  { key: 'sfx-bounce', file: 'assets/audio/bounce.wav', enabled: true, volume: 0.5 }, // la bola rodando choca con una pared
  { key: 'sfx-hit', file: 'assets/audio/hit.wav', enabled: true, volume: 0.8 },       // el lodo le pega a un perro (es muy corto y suave: más alto)
  { key: 'sfx-hurt', file: 'assets/audio/hurt.wav', enabled: true, volume: 0.7 },     // un perro toca al mono: pierde una vida
  { key: 'sfx-defeat', file: 'assets/audio/defeat.wav', enabled: true, volume: 1 },   // una bola rodando arrolla a un perro (el archivo es bajito)
  { key: 'sfx-bark', file: 'assets/audio/bark.wav', enabled: true, volume: 1 },       // ladrido del chihuahua del tiempo (es bajito: volumen al máximo)
  { key: 'sfx-cookie', file: 'assets/audio/cookie.wav', enabled: true, volume: 0.5 },  // recoger galleta o consumible
  { key: 'sfx-trapped', file: 'assets/audio/trapped.wav', enabled: true, volume: 0.6 }, // un perro queda atrapado en la bola de lodo
  { key: 'sfx-level', file: 'assets/audio/level.wav', enabled: true, volume: 0.6 },     // nivel completado
  { key: 'sfx-kick', file: 'assets/audio/kick.wav', enabled: true, volume: 0.6 },     // patada: la bola sale rodando (el archivo es fuerte)

  // Música de fondo (loop de 8 compases a 140 BPM = 13.714 s exactos).
  // OGG primero: conserva la duración exacta y el loop no tiene cortes.
  // MP3 de respaldo: al codificarse agrega ~26 ms de silencio (se nota un saltito al repetir).
  {
    key: 'music-game',
    file: ['assets/audio/music-game.ogg', 'assets/audio/music-game.mp3'],
    enabled: true,
    volume: 0.4 // de fondo: que no tape los efectos
  }
  // Próximos: sfx-trap (bola atrapada), sfx-level (nivel completado)
];

// Nombre completo de una animación: animKey('monkey', 'walk') -> 'monkey-walk'
export const animKey = (key: string, name: string) => `${key}-${name}`;
