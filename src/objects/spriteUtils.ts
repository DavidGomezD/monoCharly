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

// Reproduce una animación SOLO si existe (se crean en BootScene cuando hay arte real).
// Devuelve true si la reprodujo; false = no hay arte, sigue la figura quieta.
// ignoreIfPlaying = true: no la reinicia si ya está sonando (para llamarla cada frame).
export function playIfExists(sprite: Phaser.GameObjects.Sprite, key: string): boolean {
  if (!sprite.scene.anims.exists(key)) return false;
  sprite.anims.play(key, true);
  return true;
}
