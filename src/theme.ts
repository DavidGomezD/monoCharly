// TEMA del juego: colores y textos en UN solo archivo.
// Es como un "theme" de styled-components / Tailwind en React, o un archivo
// de i18n: las mecánicas no saben de colores ni de textos, solo leen de aquí.
// Para cambiar de tema (otro personaje, otra ambientación) se toca este archivo
// y el arte; la lógica de Player, Enemy y las escenas no cambia.

export interface DogBreed {
  id: string;        // se usa en la clave de textura: 'dog-terrier'
  name: string;
  body: number;      // color principal
  detail: number;    // manchas / orejas
}

export const THEME = {
  title: 'MONO LODOSO',
  subtitle: 'un mono contra la jauría del callejón',

  colors: {
    // Mono
    monkey: 0x8b5a2b,
    monkeyFace: 0xd9a066,
    monkeyBand: 0xd62f2f,

    // Lodo
    mud: 0x6b4423,         // color final del tint al cubrir a un perro
    mudShot: 0x7a4a24,     // disparo
    mudballDark: 0x4a2f17, // bola (centro)
    mudballLight: 0x8b5a2b,// bola (borde)

    // Escenario
    wood: 0xa0522d,
    woodDark: 0x7a3b1d,
    metal: 0x6e7681,
    metalLight: 0x9aa3ad,
    skyTop: 0x3b1d5e,      // morado
    skyBottom: 0x0f1633,   // azul oscuro
    building: 0x161a2e,
    window: 0xffd27a,
    brick: 0x5a2a27,
    brickLine: 0x3a1a18,

    // Interfaz (en formato CSS porque los usan los textos)
    text: '#ffffff',
    accent: '#ffd27a',
    danger: '#ff5a4f',
    soft: '#d9a066'
  },

  // Razas de perro: cada enemigo elige una al azar al nacer
  dogs: [
    { id: 'terrier', name: 'Terrier', body: 0xf2efe6, detail: 0x8b5a2b }, // blanco con manchas cafés
    { id: 'bulldog', name: 'Bulldog', body: 0xd9b382, detail: 0x9c7448 }, // beige
    { id: 'chihuahua', name: 'Chihuahua', body: 0xd9a066, detail: 0xe8a0a0 } // canela, orejas rosas
  ] as DogBreed[],

  texts: {
    pressStart: 'Presiona ENTER para jugar',
    controls: 'Flechas: mover   Arriba: saltar   Z: lanzar lodo / patear',
    levelComplete: '¡CALLEJÓN LIMPIO!',
    newLap: (lap: number) => `VUELTA ${lap}: ¡perros más rápidos!`,
    gameOver: 'GAME OVER',
    gameOverSub: 'La jauría se quedó con el callejón',
    newRecord: '¡NUEVO RÉCORD!',
    backToMenu: 'ENTER para volver al menú',
    record: 'RÉCORD',
    score: 'PUNTAJE'
  }
} as const;
