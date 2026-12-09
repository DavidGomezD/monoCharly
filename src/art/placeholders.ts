import Phaser from 'phaser';
import { BODY, GAME_HEIGHT, GAME_WIDTH } from '../constants';
import { DogBreed, THEME } from '../theme';
import { createBackground } from './background';

// Figuras PROVISIONALES dibujadas con Graphics.
// Cada función genera una textura con la misma CLAVE que tendría el PNG real
// (ver src/assets.ts). Solo se generan las que NO se cargaron de archivo:
// es el patrón "fallback", como un <img onError={...}> que pone un placeholder.
//
// Todas miran hacia la DERECHA: el juego las voltea con setFlipX().

const C = THEME.colors;

export function generateMissingTextures(scene: Phaser.Scene) {
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void) => {
    if (scene.textures.exists(key)) return; // ya vino de un PNG real
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };

  make('monkey', BODY.PLAYER.width, BODY.PLAYER.height, drawMonkey);
  for (const breed of THEME.dogs) {
    make(`dog-${breed.id}`, BODY.ENEMY.width, BODY.ENEMY.height, (g) => drawDog(g, breed));
  }
  make('mudball', BODY.MUDBALL.width, BODY.MUDBALL.height, drawMudball);
  make('mud', 14, 14, drawMudShot);
  // Partícula BLANCA: Effects le pone el color con tint (varios tonos de lodo)
  make('mud-particle', 6, 6, (g) => g.fillStyle(0xffffff).fillRect(0, 0, 6, 6));
  make('platform', 24, 24, drawPlatformTile);
  make('life-icon', 16, 16, drawLifeIcon);
  make('cookie', 18, 18, drawCookie);
  make('item-soda', 12, 22, drawSoda);
  make('item-fish', 22, 12, drawFish);
  make('item-gum', 14, 14, drawGum);
  make('item-chicken', 20, 16, drawChicken);
  make('gum-blob', 30, 12, drawGumBlob);
  make('boss-doberman', 96, 80, drawDoberman);
  make('boss-spike', 18, 8, drawSpike);
  make('boss-wave', 40, 20, drawWave);
  // Carrito de Charly (introducción): carrocería, llanta y defensa por separado,
  // para que las llantas giren y la defensa pueda salir volando.
  make('car', 168, 64, drawCar);
  make('car-wheel', 26, 26, drawWheel);
  make('car-bumper', 12, 18, drawBumper);

  if (!scene.textures.exists('background')) createBackground(scene, 'background', GAME_WIDTH, GAME_HEIGHT);
}

// ---------- Mono (36x42) ----------
function drawMonkey(g: Phaser.GameObjects.Graphics) {
  // Cola (atrás, a la izquierda)
  g.fillStyle(C.monkey);
  g.fillRect(2, 22, 3, 12);
  g.fillRect(2, 22, 8, 3);
  // Cuerpo, panza y patas
  g.fillRoundedRect(9, 20, 20, 16, 5);
  g.fillStyle(C.monkeyFace);
  g.fillEllipse(20, 29, 10, 10);
  g.fillStyle(C.monkey);
  g.fillRect(11, 34, 6, 7);
  g.fillRect(21, 34, 6, 7);
  g.fillStyle(C.monkeyFace);
  g.fillRect(11, 40, 7, 2);
  g.fillRect(21, 40, 7, 2);
  // Brazo listo para lanzar
  g.fillStyle(C.monkey);
  g.fillRect(26, 22, 6, 5);
  g.fillStyle(C.monkeyFace);
  g.fillCircle(32, 24, 3);
  // Orejas
  g.fillStyle(C.monkey);
  g.fillCircle(6, 14, 4);
  g.fillCircle(30, 14, 4);
  g.fillStyle(C.monkeyFace);
  g.fillCircle(6, 14, 2);
  g.fillCircle(30, 14, 2);
  // Cabeza y hocico
  g.fillStyle(C.monkey);
  g.fillCircle(18, 13, 11);
  g.fillStyle(C.monkeyFace);
  g.fillEllipse(21, 16, 14, 11);
  // Banda roja con las puntas del nudo volando hacia atrás
  g.fillStyle(C.monkeyBand);
  g.fillRect(8, 5, 21, 4);
  g.fillTriangle(9, 6, 0, 2, 2, 9);
  g.fillTriangle(9, 7, 0, 11, 5, 12);
  // Ojos y boca
  g.fillStyle(0x000000);
  g.fillCircle(19, 13, 1.6);
  g.fillCircle(25, 13, 1.6);
  g.fillRect(21, 19, 5, 1);
}

// ---------- Perros (34x34), uno por raza ----------
function drawDog(g: Phaser.GameObjects.Graphics, breed: DogBreed) {
  const { body, detail } = breed;

  // Cola
  g.fillStyle(breed.id === 'chihuahua' ? body : detail);
  g.fillRect(1, breed.id === 'chihuahua' ? 8 : 12, 3, breed.id === 'chihuahua' ? 10 : 7);

  // Cuerpo y patas (el bulldog es más ancho y bajito)
  g.fillStyle(body);
  if (breed.id === 'bulldog') g.fillRoundedRect(3, 15, 24, 12, 6);
  else g.fillRoundedRect(3, 14, 22, 11, 5);
  const legTop = breed.id === 'bulldog' ? 25 : 23;
  for (const x of [5, 10, 17, 22]) g.fillRect(x, legTop, 4, 34 - legTop);

  switch (breed.id) {
    case 'terrier':
      // Cabeza cuadrada, orejas en punta, manchas cafés
      g.fillRoundedRect(19, 6, 13, 12, 3);
      g.fillStyle(detail);
      g.fillTriangle(20, 7, 23, 0, 25, 7);
      g.fillTriangle(25, 7, 28, 0, 30, 7);
      g.fillCircle(10, 18, 3);
      g.fillCircle(18, 16, 2);
      g.fillCircle(27, 10, 3);
      break;
    case 'bulldog':
      // Cabeza ancha, cachetes caídos, orejas chiquitas
      g.fillRoundedRect(18, 7, 15, 14, 5);
      g.fillStyle(detail);
      g.fillEllipse(28, 18, 10, 6);
      g.fillTriangle(19, 9, 20, 4, 24, 8);
      break;
    case 'chihuahua':
    default:
      // Cabeza redonda chiquita y orejas enormes en punta
      g.fillCircle(26, 12, 6);
      g.fillTriangle(20, 9, 19, 0, 25, 7);
      g.fillTriangle(28, 7, 33, 0, 32, 9);
      g.fillStyle(detail);
      g.fillTriangle(21, 8, 20, 2, 24, 7);
      g.fillTriangle(29, 7, 32, 2, 31, 8);
      break;
  }

  // Ojo y nariz
  g.fillStyle(0x000000);
  g.fillCircle(28, 10, 1.5);
  g.fillRect(32, 11, 2, 2);
}

// ---------- Bola de lodo (34x34): café oscuro con borde claro ----------
function drawMudball(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.mudballLight);
  g.fillCircle(17, 17, 17);
  g.fillStyle(C.mudballDark);
  g.fillCircle(17, 17, 14);
  // Grumos de lodo para que se note cuando rueda
  g.fillStyle(C.mudballLight);
  g.fillCircle(11, 12, 2.5);
  g.fillCircle(23, 21, 2);
  g.fillCircle(14, 25, 1.5);
}

// ---------- Disparo (bolita café, 14x14) ----------
function drawMudShot(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.mudShot);
  g.fillCircle(7, 7, 7);
  g.fillStyle(C.mudballLight);
  g.fillCircle(5, 5, 2);
}

// ---------- Plataforma (azulejo de 24x24 que se repite) ----------
// Madera arriba (donde se pisa) y una viga de metal abajo.
function drawPlatformTile(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.wood);
  g.fillRect(0, 0, 24, 16);
  g.fillStyle(C.woodDark);
  g.fillRect(0, 7, 24, 1);   // separación entre tablas
  g.fillRect(11, 0, 1, 7);   // junta de la tabla de arriba
  g.fillRect(19, 8, 1, 8);   // junta de la tabla de abajo
  g.fillStyle(C.metal);
  g.fillRect(0, 16, 24, 8);
  g.fillStyle(C.metalLight);
  g.fillRect(0, 16, 24, 1);
  g.fillCircle(5, 20, 1.2);  // remaches
  g.fillCircle(17, 20, 1.2);
}

// ---------- Carrito azul (168x64), mirando a la derecha ----------
// La ventana se deja casi transparente: el mono se dibuja DETRÁS del carro
// y se le ve la cabeza por la ventana.
function drawCar(g: Phaser.GameObjects.Graphics) {
  // Carrocería baja
  g.fillStyle(C.car);
  g.fillRoundedRect(0, 28, 160, 30, 8);
  g.fillStyle(C.carDark);
  g.fillRect(4, 48, 152, 6);              // franja inferior
  // Cabina: techo y pilares (la ventana queda hueca)
  g.fillStyle(C.car);
  g.fillRect(56, 4, 58, 7);               // techo
  g.fillTriangle(40, 30, 56, 4, 62, 30);  // pilar trasero
  g.fillTriangle(110, 30, 114, 4, 132, 30); // pilar delantero (parabrisas)
  g.fillRect(84, 8, 4, 22);               // poste entre ventanas
  // Vidrio muy transparente: se ve al mono detrás
  g.fillStyle(C.carGlass, 0.22);
  g.fillRect(60, 11, 24, 19);
  g.fillRect(88, 11, 24, 19);
  // Huecos de las llantas
  g.fillStyle(0x000000, 0.55);
  g.fillCircle(38, 58, 15);
  g.fillCircle(128, 58, 15);
  // Luces
  g.fillStyle(C.headlight);
  g.fillRect(152, 33, 8, 7);
  g.fillStyle(C.taillight);
  g.fillRect(0, 33, 6, 7);
  // Manija
  g.fillStyle(C.carDark);
  g.fillRect(92, 36, 10, 3);
}

function drawWheel(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.tire);
  g.fillCircle(13, 13, 13);
  g.fillStyle(C.metal);
  g.fillCircle(13, 13, 6);
  g.fillStyle(C.metalLight);
  g.fillRect(12, 4, 2, 18);   // rayo: deja ver que la llanta gira
}

function drawBumper(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.metal);
  g.fillRoundedRect(0, 0, 12, 18, 3);
  g.fillStyle(C.metalLight);
  g.fillRect(2, 2, 2, 14);
}

// ---------- Ícono de vida: cara de mono (16x16) ----------
// ---------- Jefe: dóberman (96x80, mirando a la derecha) ----------
function drawDoberman(g: Phaser.GameObjects.Graphics) {
  const black = 0x1c1a1f, rust = 0xa8552a;
  g.fillStyle(black);
  g.fillRect(14, 30, 8, 4);                  // cola corta
  g.fillEllipse(44, 48, 56, 30);             // cuerpo
  g.fillRect(22, 54, 9, 26); g.fillRect(56, 54, 9, 26); // patas
  g.fillStyle(rust);
  g.fillRect(22, 72, 9, 6); g.fillRect(56, 72, 9, 6);   // calcetas óxido
  g.fillStyle(black);
  g.fillEllipse(74, 32, 30, 24);             // cabeza
  g.fillRect(80, 32, 16, 12);                // hocico
  g.fillTriangle(64, 24, 70, 2, 76, 22);     // oreja parada
  g.fillStyle(rust);
  g.fillRect(84, 40, 12, 5);                 // hocico color óxido
  g.fillCircle(76, 28, 3);                   // ceja
  g.fillStyle(0xff3030).fillRect(78, 27, 4, 3); // ojo rojo
  g.fillStyle(0x6b4a2a).fillRect(60, 40, 10, 16); // collar
  g.fillStyle(0xd8d8d8);                      // púas
  for (const y of [40, 46, 52]) g.fillTriangle(58, y, 52, y + 2, 58, y + 4);
}

function drawSpike(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x2a2a2a).fillTriangle(0, 0, 18, 4, 0, 8);
  g.fillStyle(0xe6e6e6).fillTriangle(1, 1, 16, 4, 1, 7);
}

function drawWave(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x8a6a48, 0.9).fillEllipse(20, 14, 40, 12);
  g.fillStyle(0xb89a72, 0.9).fillEllipse(26, 9, 20, 10);
  g.fillEllipse(12, 11, 14, 8);
}

// ---------- Refresco (12x22): botella de vidrio naranja con corcholata ----------
function drawSoda(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x2a1408).fillRect(3, 0, 6, 3);           // corcholata
  g.fillStyle(0x3a1e0c).fillRect(3, 3, 6, 5).fillRoundedRect(0, 7, 12, 15, 3); // contorno
  g.fillStyle(0xff8a1f).fillRect(4, 3, 4, 5).fillRoundedRect(1, 8, 10, 13, 2); // refresco naranja
  g.fillStyle(0xffffff).fillRect(1, 12, 10, 4);          // etiqueta
  g.fillStyle(0xffd27a).fillRect(2, 9, 2, 10);           // brillo del vidrio
}

function drawFish(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x23364a).fillEllipse(10, 6, 20, 12).fillTriangle(16, 6, 22, 0, 22, 12); // contorno + cola
  g.fillStyle(0x8fb8d8).fillEllipse(10, 6, 17, 9).fillTriangle(17, 6, 21, 2, 21, 10);  // cuerpo azul plata
  g.fillStyle(0xd8ecff).fillEllipse(9, 8, 12, 3);                                         // panza
  g.fillStyle(0x000000).fillRect(4, 4, 2, 2);                                             // ojo
}

function drawGum(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x7a1f5c).fillRoundedRect(0, 2, 14, 10, 3);  // contorno
  g.fillStyle(0xff7ad9).fillRoundedRect(1, 3, 12, 8, 2);   // chicle rosa en cuadrito
  g.fillStyle(0xffffff).fillRect(3, 5, 8, 2);              // envoltura
}

function drawChicken(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x5a2a0a).fillEllipse(8, 8, 16, 14);         // contorno de la carne
  g.fillStyle(0xd9822b).fillEllipse(8, 8, 14, 12);         // pollo dorado
  g.fillStyle(0xffb347).fillEllipse(6, 6, 7, 5);           // brillo
  g.fillStyle(0x5a2a0a).fillRect(13, 6, 6, 4);             // hueso (contorno)
  g.fillStyle(0xfff3e0).fillRect(14, 7, 5, 2).fillCircle(19, 6, 2).fillCircle(19, 10, 2); // hueso
}

function drawGumBlob(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x7a1f5c).fillEllipse(15, 7, 30, 12);
  g.fillStyle(0xff7ad9).fillEllipse(15, 6, 27, 9);
  g.fillStyle(0xffc2ec).fillEllipse(10, 4, 8, 3);
}

// ---------- Galleta de premio (18x18) ----------
function drawCookie(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(0x3a1e0c).fillCircle(9, 9, 9);   // contorno oscuro
  g.fillStyle(0xd9963f).fillCircle(9, 9, 8);   // masa dorada
  g.fillStyle(0xf0b960).fillCircle(7, 7, 5);   // brillo de horneado
  g.fillStyle(0x4a2410);                       // chispas de chocolate
  for (const [x, y] of [[5, 6], [11, 5], [8, 10], [12, 11], [5, 12]]) g.fillRect(x, y, 2, 2);
}

function drawLifeIcon(g: Phaser.GameObjects.Graphics) {
  g.fillStyle(C.monkey);
  g.fillCircle(2.5, 9, 2.5);
  g.fillCircle(13.5, 9, 2.5);
  g.fillCircle(8, 8, 7);
  g.fillStyle(C.monkeyFace);
  g.fillEllipse(8, 10, 9, 7);
  g.fillStyle(C.monkeyBand);
  g.fillRect(2, 3, 12, 2);
  g.fillStyle(0x000000);
  g.fillRect(5, 8, 2, 2);
  g.fillRect(9, 8, 2, 2);
}
