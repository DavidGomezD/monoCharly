// Niveles como DATOS: el mapa ya no está escrito como código en GameScene,
// sino como objetos simples. Es como pasar de JSX "a mano" a un array que
// se recorre con .map(): para crear un nivel nuevo no tocas la lógica, solo agregas datos.
// (También es lo que harías en Nest con un seed o un archivo de configuración.)

import { GAME_HEIGHT, GAME_WIDTH, PIXEL_SCALE } from './constants';
//
// ---------- UNIDADES: CELDAS de 24 px (= 8 px lógicos x3) ----------
// La pantalla mide 1152x648 px (384x216 lógicos x3) = 48 columnas x 27 filas.
//   x: columna (0 = borde izquierdo, 48 = borde derecho)
//   y: fila    (0 = arriba, 26 = el piso)
// ¿Por qué 24 px? Es el "tile" clásico de 8x8 px lógicos, y divide exacto los
// dos lados de la pantalla (con 32 px, 648 / 32 = 20.25 filas: no cuadra).
// Las filas 0 a 2 quedan libres para el HUD.
//
//   0           12          24          36        48   <- columnas
//   +-----------+-----------+-----------+-----------+
//   | 1UP        HIGH SCORE             STAGE        |  filas 0-2: HUD
//   |                     ...                       |
//   |===============================================|  fila 26 = piso
//
// Plataforma { x, y, width }: x = columna del borde IZQUIERDO, y = fila de su cara
//   de arriba (donde se pisa), width = ancho en columnas.
// Enemigo / jugador { x, y }: x = columna del CENTRO (puede tener decimales),
//   y = fila de la plataforma sobre la que se paran. Aparecen una celda arriba y caen.

export const TILE = 8 * PIXEL_SCALE; // 24
export const COLS = GAME_WIDTH / TILE; // 48
export const ROWS = GAME_HEIGHT / TILE; // 27

export interface Cell {
  x: number;
  y: number;
}

export interface PlatformData {
  x: number;
  y: number;
  width: number;
}

export interface LevelData {
  name: string;
  platforms: PlatformData[];
  enemies: Cell[];
  playerStart: Cell;
  boss?: Cell;   // si existe, es nivel de jefe: sin temporizador y se gana derrotándolo
}

// ---------- Los niveles ----------
// Regla para que todo sea alcanzable: entre una plataforma y la de arriba
// caben como máximo 5 filas (120 px; el salto llega a ~130 px) y deben
// quedar encimadas en horizontal o casi (ver findLevelProblems más abajo).
// Todos usan los mismos pisos: filas 26 (piso), 21, 16, 11 y 6.
export const LEVELS: LevelData[] = [
  {
    // Nivel 1 = el diseño original, estirado a pantalla panorámica
    name: 'Pisos clásicos',
    platforms: [
      { x: 0, y: 26, width: 48 }, // piso
      { x: 6, y: 21, width: 36 },
      { x: 0, y: 16, width: 20 },
      { x: 28, y: 16, width: 20 },
      { x: 10, y: 11, width: 28 }
    ],
    enemies: [
      { x: 8, y: 16 },
      { x: 40, y: 16 },
      { x: 24, y: 21 }
    ],
    playerStart: { x: 24, y: 26 }
  },
  {
    name: 'Escalera',
    platforms: [
      { x: 0, y: 26, width: 48 },
      { x: 0, y: 21, width: 16 },
      { x: 32, y: 21, width: 16 },
      { x: 12, y: 16, width: 24 },
      { x: 0, y: 11, width: 16 },
      { x: 32, y: 11, width: 16 },
      { x: 16, y: 6, width: 16 }
    ],
    enemies: [
      { x: 24, y: 6 },
      { x: 6, y: 11 },
      { x: 42, y: 11 },
      { x: 24, y: 16 }
    ],
    playerStart: { x: 24, y: 26 }
  },
  {
    name: 'Pilares',
    // Huecos de 4 columnas (96 px) entre pilares del mismo piso: con 2 columnas
    // el mono (43 px de ancho a CHAR_SCALE) casi no cabía y no se podía bajar.
    platforms: [
      { x: 0, y: 26, width: 48 },
      { x: 3, y: 21, width: 11 },
      { x: 18, y: 21, width: 12 },
      { x: 34, y: 21, width: 11 },
      { x: 0, y: 16, width: 9 },
      { x: 13, y: 16, width: 22 },
      { x: 39, y: 16, width: 9 },
      { x: 6, y: 11, width: 12 },
      { x: 30, y: 11, width: 12 },
      { x: 18, y: 6, width: 12 }
    ],
    enemies: [
      { x: 24, y: 6 },
      { x: 10, y: 11 },
      { x: 36, y: 11 },
      { x: 4, y: 16 },
      { x: 43, y: 16 }
    ],
    playerStart: { x: 24, y: 26 }
  },
  {
    name: 'Zigzag',
    platforms: [
      { x: 0, y: 26, width: 48 },
      { x: 0, y: 21, width: 28 },
      { x: 40, y: 21, width: 8 },
      { x: 20, y: 16, width: 28 },
      { x: 0, y: 11, width: 28 },
      { x: 20, y: 6, width: 28 }
    ],
    enemies: [
      { x: 6, y: 21 },
      { x: 44, y: 21 },
      { x: 36, y: 16 },
      { x: 10, y: 11 },
      { x: 28, y: 6 },
      { x: 42, y: 6 }
    ],
    playerStart: { x: 34, y: 26 }
  },
  {
    // Nivel 5 = JEFE FINAL. Arena abierta: piso completo para las embestidas,
    // dos repisas a los lados para escapar y una en medio para esquivar el salto.
    // Los perros normales los trae el jefe con su aullido (son la "munición").
    name: 'Jefe del callejón',
    platforms: [
      { x: 0, y: 26, width: 48 },
      { x: 0, y: 21, width: 12 },
      { x: 36, y: 21, width: 12 },
      { x: 12, y: 16, width: 24 }
    ],
    enemies: [
      { x: 6, y: 21 },
      { x: 42, y: 21 }
    ],
    playerStart: { x: 8, y: 26 },
    boss: { x: 38, y: 26 }
  }
];

// ---------- Elegir nivel ----------
// REG.LEVEL sigue subiendo sin límite (1, 2, 3, 4, 5...). Al pasar el último
// se vuelve al primero ("vuelta 2") con enemigos más rápidos.
export const LAP_SPEED_BONUS = 0.25; // +25% de velocidad por cada vuelta
export const MAX_SPEED_MULTIPLIER = 2;

export interface LevelInfo {
  data: LevelData;
  lap: number;              // 1 = primera vuelta
  speedMultiplier: number;  // se le pasa a cada Enemy
}

export function getLevel(levelNumber: number): LevelInfo {
  const n = Math.max(levelNumber, 1) - 1; // 0-based
  const lap = Math.floor(n / LEVELS.length) + 1;
  return {
    data: LEVELS[n % LEVELS.length],
    lap,
    speedMultiplier: Math.min(1 + (lap - 1) * LAP_SPEED_BONUS, MAX_SPEED_MULTIPLIER)
  };
}

// ---------- Validación ----------
// Revisa un nivel y devuelve una lista de problemas (vacía = todo bien).
// No depende de Phaser: es una función pura, como un validador de DTO en Nest.
//   maxRisePx:   altura máxima del salto en px (v² / 2g)
//   maxSideGap:  cuántas columnas de hueco horizontal se pueden cruzar al subir/bajar
export function findLevelProblems(level: LevelData, maxRisePx: number, maxSideGap = 2): string[] {
  const problems: string[] = [];
  const ps = level.platforms;
  const maxRiseRows = Math.floor(maxRisePx / TILE);

  // Hueco horizontal entre dos plataformas (0 si se enciman o se tocan)
  const sideGap = (a: PlatformData, b: PlatformData) =>
    Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.width, b.x + b.width));

  // Búsqueda tipo "inundación": empezamos en el piso (la fila más baja)
  // y marcamos todo lo que se alcanza saltando hacia arriba o cayendo.
  const floorRow = Math.max(...ps.map((p) => p.y));
  const reachable = new Set(ps.flatMap((p, i) => (p.y === floorRow ? [i] : [])));
  let changed = true;
  while (changed) {
    changed = false;
    ps.forEach((p, i) => {
      if (reachable.has(i)) return;
      const canReach = [...reachable].some((j) => {
        const from = ps[j];
        if (sideGap(p, from) > maxSideGap) return false;
        const rise = from.y - p.y; // > 0: p está más arriba
        return rise <= maxRiseRows; // subir saltando, o bajar cayendo (rise < 0)
      });
      if (canReach) {
        reachable.add(i);
        changed = true;
      }
    });
  }
  ps.forEach((p, i) => {
    if (!reachable.has(i)) problems.push(`plataforma inalcanzable: ${JSON.stringify(p)}`);
    if (p.x < 0 || p.x + p.width > COLS || p.y < 0 || p.y >= ROWS) {
      problems.push(`plataforma fuera de pantalla: ${JSON.stringify(p)}`);
    }
  });

  // Cada personaje debe pararse sobre alguna plataforma
  const standsOnPlatform = (c: Cell) => ps.some((p) => p.y === c.y && c.x >= p.x && c.x <= p.x + p.width);
  level.enemies.forEach((e) => {
    if (!standsOnPlatform(e)) problems.push(`enemigo sin piso: ${JSON.stringify(e)}`);
  });
  if (!standsOnPlatform(level.playerStart)) problems.push('playerStart sin piso');

  return problems;
}
