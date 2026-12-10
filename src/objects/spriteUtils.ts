import Phaser from 'phaser';

// Ayudantes para que Player y Enemy funcionen IGUAL con figuras generadas
// o con spritesheets reales de otro tamaño.

// Ajusta la caja de colisión a un tamaño FIJO, centrada abajo (en los pies).
// Si el cuadro del sprite mide 48x48 y el cuerpo 36x42, el cuerpo queda
// centrado en horizontal y apoyado en la base del dibujo.
export function fitBody(sprite: Phaser.Physics.Arcade.Sprite, width: number, height: number) {
  const body = sprite.body as Phaser.Physics.Arcade.Body;
  body.setSize(width, height, false);
  body.setOffset((sprite.width - width) / 2, sprite.height - height);
}

// Coloca un sprite con los PIES en (x, footY), mida lo que mida su dibujo.
// Como fitBody() apoya la caja de colisión en la base del cuadro y el origen
// es el centro, el centro va media altura arriba de los pies.
// Se deja un pequeño margen (SPAWN_GAP) para que aparezca apenas arriba y caiga.
//
// ¿Por qué importa? Las plataformas solo chocan por ARRIBA. Si un personaje
// aparece con los pies DENTRO de una plataforma, la física no lo "empuja"
// hacia arriba: lo deja pasar, y cae a través de todo hasta salir de la pantalla.
const SPAWN_GAP = 2;
export function placeOnFeet(sprite: Phaser.Physics.Arcade.Sprite, x: number, footY: number) {
  // Con escala (CHAR_SCALE) el dibujo mide height * scaleY en pantalla
  const y = footY - (sprite.height * Math.abs(sprite.scaleY)) / 2 - SPAWN_GAP;
  // body.reset mueve sprite Y caja juntos y pone la velocidad en 0
  (sprite.body as Phaser.Physics.Arcade.Body).reset(x, y);
}

// Reproduce una animación SOLO si existe (se crean en BootScene cuando hay arte real).
// Devuelve true si la reprodujo; false = no hay arte, sigue la figura quieta.
// ignoreIfPlaying = true: no la reinicia si ya está sonando (para llamarla cada frame).
export function playIfExists(sprite: Phaser.GameObjects.Sprite, key: string): boolean {
  if (!sprite.scene.anims.exists(key)) return false;
  sprite.anims.play(key, true);
  return true;
}
