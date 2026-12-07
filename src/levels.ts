// Niveles como DATOS: el mapa ya no está escrito como código en GameScene,
// sino como objetos simples. Es como pasar de JSX "a mano" a un array que
// se recorre con .map(): para crear un nivel nuevo no tocas la lógica, solo agregas datos.
// (También es lo que harías en Nest con un seed o un archivo de configuración.)
//
// ---------- UNIDADES: CELDAS de 32 px ----------
// La pantalla mide 768x672 px = 24 columnas x 21 filas de 32 px.
//   x: columna (0 = borde izquierdo, 24 = borde derecho)
//   y: fila    (0 = arriba, 20 = el piso)
// ¿Por qué celdas y no la resolución lógica 256x224? Porque el bloque de plataforma
// mide 32 px y el diseño original cae exacto en esta cuadrícula; en 256x224 el piso
// quedaría en y = 213.33. Además, con celdas es fácil contar "4 filas = un salto".
//
//   0         6         12        18      24   <- columnas
//   +---------+---------+---------+---------+
//   |                                       |  fila 0
//   |                ...                    |
//   |=======================================|  fila 20 = piso
//
// Plataforma { x, y, width }: x = columna del borde IZQUIERDO, y = fila de su cara
//   de arriba (donde se pisa), width = ancho en columnas.
// Enemigo / jugador { x, y }: x = columna del CENTRO (puede tener decimales),
//   y = fila de la plataforma sobre la que se paran. Aparecen una celda arriba y caen.

export const TILE = 32;
export const COLS = 24;
export const ROWS = 21;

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
}

// ---------- Los niveles ----------
// Regla para que todo sea alcanzable: entre una plataforma y la de arriba
// caben como máximo 4 filas (128 px; el salto llega a ~130 px) y deben
// quedar encimadas en horizontal o casi (ver findLevelProblems más abajo).
export const LEVELS: LevelData[] = [
  {
    // Nivel 1 = el diseño original de las lecciones anteriores
    name: 'Pisos clásicos',
    platforms: [
      { x: 0, y: 20, width: 24 }, // piso
      { x: 3, y: 16, width: 18 },
      { x: 0, y: 12, width: 10 },
      { x: 14, y: 12, width: 10 },
      { x: 5, y: 8, width: 14 }
    ],
    enemies: [
      { x: 4, y: 12 },
      { x: 20, y: 12 },
      { x: 12, y: 16 }
    ],
    playerStart: { x: 12, y: 20 }
  },
  {
    name: 'Escalera',
    platforms: [
      { x: 0, y: 20, width: 24 },
      { x: 0, y: 16, width: 8 },
      { x: 16, y: 16, width: 8 },
      { x: 6, y: 12, width: 12 },
      { x: 0, y: 8, width: 8 },
      { x: 16, y: 8, width: 8 },
      { x: 8, y: 4, width: 8 }
    ],
    enemies: [
      { x: 12, y: 4 },
      { x: 3, y: 8 },
      { x: 20, y: 8 },
      { x: 12, y: 12 }
    ],
    playerStart: { x: 12, y: 20 }
  },
  {
    name: 'Pilares',
    platforms: [
      { x: 0, y: 20, width: 24 },
      { x: 2, y: 16, width: 6 },
      { x: 9, y: 16, width: 6 },
      { x: 16, y: 16, width: 6 },
      { x: 0, y: 12, width: 5 },
      { x: 6, y: 12, width: 12 },
      { x: 19, y: 12, width: 5 },
      { x: 3, y: 8, width: 6 },
      { x: 15, y: 8, width: 6 },
      { x: 9, y: 4, width: 6 }
    ],
    enemies: [
      { x: 12, y: 4 },
      { x: 5, y: 8 },
      { x: 18, y: 8 },
      { x: 2, y: 12 },
      { x: 21, y: 12 }
    ],
    playerStart: { x: 12, y: 20 }
  },
  {
    name: 'Zigzag',
    platforms: [
      { x: 0, y: 20, width: 24 },
      { x: 0, y: 16, width: 14 },
      { x: 20, y: 16, width: 4 },
      { x: 10, y: 12, width: 14 },
      { x: 0, y: 8, width: 14 },
      { x: 10, y: 4, width: 14 }
    ],
    enemies: [
      { x: 3, y: 16 },
      { x: 22, y: 16 },
      { x: 18, y: 12 },
      { x: 5, y: 8 },
      { x: 14, y: 4 },
      { x: 21, y: 4 }
    ],
    playerStart: { x: 17, y: 20 }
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
