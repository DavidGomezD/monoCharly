// Constantes compartidas por varias escenas.
// Tenerlas en un solo lugar evita "números mágicos" repetidos.

// ---------- Resolución ----------
// Resolución LÓGICA 384x216 (16:9), dibujada a x3 = 1152x648 px.
// Todas las posiciones del código están en px finales (ya multiplicados por 3).
// Si dibujas pixel art "a tamaño lógico", expórtalo escalado x3 sin suavizado.
export const PIXEL_SCALE = 3;
export const LOGICAL_WIDTH = 384;
export const LOGICAL_HEIGHT = 216;
export const GAME_WIDTH = LOGICAL_WIDTH * PIXEL_SCALE;   // 1152
export const GAME_HEIGHT = LOGICAL_HEIGHT * PIXEL_SCALE; // 648

// Gravedad del mundo (main.ts). También la usa levels.ts para calcular
// qué tan alto alcanza el salto al revisar si un nivel es jugable.
export const GRAVITY = 1200;

export const START_LIVES = 3;

export const POINTS = {
  MUD_HIT: 10,       // cada disparo de lodo que pega
  BALL_KILL: 500,    // enemigo arrollado por una bola
  BALL_BREAK: 100,   // la bola se rompe tras rebotar / caer
  COOKIE: 200,       // galleta del 1er perro de un combo; se duplica con cada perro extra
  BOSS: 5000         // derrotar al dóberman
} as const;

// Claves del "registry": datos globales que sobreviven al cambiar de escena
export const REG = {
  SCORE: 'score',
  LIVES: 'lives',
  LEVEL: 'level',
  ITEMS: 'items'   // consumibles guardados { soda, fish, gum } (se conservan entre niveles)
} as const;

// TIPOGRAFÍA (fuentes pixel con licencia libre OFL, instaladas con npm en
// @fontsource y empacadas dentro del juego: funcionan sin internet y en la APK).
//   FONT        → todo el texto (menús, HUD, diálogos): Pixelify Sans, legible y pixelada
//   FONT_TITLE  → títulos grandes (logo del menú, "PAUSA", etc.): Press Start 2P, arcade
// Si la fuente no carga, se usa monospace como respaldo.
export const FONT = '"Pixelify Sans", monospace';
export const FONT_TITLE = '"Press Start 2P", monospace';

// Tamaño de las CAJAS DE COLISIÓN (px). No dependen del dibujo: si mañana
// el sprite real mide 48x48, la física sigue usando estas medidas
// (así el arte nuevo no cambia cómo se juega).
// TAMAÑO DE LOS PERSONAJES en pantalla (mono, perros, jefe, chihuahua y el lodo).
// Se aplica como escala del sprite: Arcade Physics escala la caja de colisión
// junto con el dibujo, así que BODY sigue en medidas "de la hoja" (sin escalar).
// 1 = tamaño original; 1.2 = 20 % más grandes (se ven mejor en celular).
export const CHAR_SCALE = 1.2;

export const BODY = {
  PLAYER: { width: 36, height: 42 },
  ENEMY: { width: 34, height: 34 },
  MUDBALL: { width: 34, height: 34 }
} as const;
