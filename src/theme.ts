// TEMA del juego: colores y textos en UN solo archivo.
// Es como un "theme" de styled-components / Tailwind en React, o un archivo
// de i18n: las mecánicas no saben de colores ni de textos, solo leen de aquí.
// Para cambiar de tema (otro personaje, otra ambientación) se toca este archivo
// y el arte; la lógica de Player, Enemy y las escenas no cambia.
//
// Textos de CONTROLES: en celular/tableta no hay teclado, así que los que mencionan
// teclas (ENTER, ESC...) se escriben con onTouch(escritorio, móvil). Son "getters":
// se calculan al leerlos, así las escenas no tienen que saber en qué versión están.

import { isTouchConsole } from './mobile/touchConsole';

const onTouch = (desktop: string, touch: string) => (isTouchConsole() ? touch : desktop);

export interface DogBreed {
  id: string;        // se usa en la clave de textura: 'dog-terrier'
  name: string;
  body: number;      // color principal
  detail: number;    // manchas / orejas
}

export const THEME = {
  title: 'MONO CHARLY',
  subtitle: 'contra los perros temerarios del callejón',

  colors: {
    // Mono
    monkey: 0x8b5a2b,
    monkeyFace: 0xd9a066,
    monkeyBand: 0xd62f2f,

    // Carrito azul de Charly (introducción)
    car: 0x2f6fdf,
    carDark: 0x1d4a9e,
    carGlass: 0xbfe6ff,
    tire: 0x1a1a1a,
    headlight: 0xffe27a,
    taillight: 0xd62f2f,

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
    // Versión móvil (consola táctil)
    touch: {
      pressStart: 'Presiona A o + para jugar',
      controls: 'Stick: mover   A: saltar   B: lanzar lodo / patear   +: pausa\n' +
        'Los consumibles se activan solos · el pescado te salva de un golpe',
      menuHint: '−: top 10',
      music: 'Toca aquí: música'
    },
    levelComplete: '¡CALLEJÓN LIMPIO!',
    hurry: '¡SE ACABÓ EL TIEMPO!',
    bossName: 'DÓBERMAN, JEFE DEL CALLEJÓN',
    bossIntro: '¡EL JEFE DEL CALLEJÓN!',
    bossHint: 'Solo le duelen las bolas rodando',
    bossDown: '¡EL JEFE CAYÓ!',
    hurrySub: '¡Ahí viene el chihuahua!',
    newLap: (lap: number) => `VUELTA ${lap}: ¡perros más rápidos!`,
    gameOver: 'GAME OVER',
    gameOverSub: 'La jauría se quedó con el callejón',
    newRecord: '¡NUEVO RÉCORD!',
    get backToMenu() { return onTouch('ENTER / A para continuar', 'A para continuar'); },
    scores: {
      title: 'MEJORES PUNTUACIONES',
      entered: '¡ENTRASTE AL TOP 10!',
      enterName: 'Escribe tu nombre',
      keyboardHelp: 'Teclado: escribe   ←→ moverte   BORRAR corregir   ENTER listo',
      padHelp: 'Control: ↑↓ letra   ←→ moverte   B borrar   A listo',
      touchHelp: 'Toca las casillas para escribir con el teclado del celular',
      touchHelp2: 'o usa el stick: ↑↓ letra   ←→ moverte   B borrar   A listo',
      empty: 'Todavía no hay puntuaciones. ¡Sé el primero!',
      get back() { return onTouch('ENTER / A: volver al menú', 'A: volver al menú'); },
      menuHint: 'T / Y: top 10'
    },
    record: 'RÉCORD',
    score: 'PUNTAJE',

    // Diálogos de la introducción (IntroScene). Edítalos aquí sin tocar la escena.
    intro: {
      terrier1: '¡Oye, tú! ¡Bájale a tu desmadre!',
      charly1: 'No tengo su tiempo.',
      terrier2: '¿Ah, no? ¡Muchachos!',
      charly2: '¡Mi defensa!',
      charly3: 'Ahora sí... ¡van a ver!',
      fight: '¡A PELEAR!',
      get skip() { return onTouch('ENTER / A: saltar', 'A: saltar'); }
    },
    ending: {
      doberman: 'Auuu... ¡retirada, muchachos!',
      charly1: '¡Y no regresen!',
      charly2: 'Ven acá, preciosa.',
      charly3: '¡Como nueva!',
      end: 'FIN',
      thanks: '¡Gracias por jugar!',
      score: 'PUNTOS',
      record: '¡NUEVO RÉCORD!',
      get again() { return onTouch('ENTER / A: seguir jugando (vuelta 2)', 'A: seguir jugando (vuelta 2)'); },
      get menu() { return onTouch('ESC / B: menú', 'B: menú'); },
      get skip() { return onTouch('ENTER / A: saltar', 'A: saltar'); }
    }
  }
} as const;
