// Constantes compartidas por varias escenas.
// Tenerlas en un solo lugar evita "números mágicos" repetidos.

// Gravedad del mundo (main.ts). También la usa levels.ts para calcular
// qué tan alto alcanza el salto al revisar si un nivel es jugable.
export const GRAVITY = 1200;

export const START_LIVES = 3;

export const POINTS = {
  SNOW_HIT: 10,      // cada disparo que pega
  BALL_KILL: 500,    // enemigo arrollado por una bola
  BALL_BREAK: 100    // la bola se rompe tras rebotar / caer
} as const;

// Claves del "registry": datos globales que sobreviven al cambiar de escena
export const REG = {
  SCORE: 'score',
  LIVES: 'lives',
  LEVEL: 'level'
} as const;

export const FONT = 'monospace';
