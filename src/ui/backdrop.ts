import Phaser from 'phaser';

// Fondo del callejón con un velo oscuro encima, para las pantallas de texto
// (menú y Game Over). Reutilizable como un componente <Layout> de React.
export function addBackdrop(scene: Phaser.Scene, dim = 0.55) {
  const { width, height } = scene.scale;
  scene.add.image(0, 0, 'background').setOrigin(0, 0);
  scene.add.rectangle(0, 0, width, height, 0x000000, dim).setOrigin(0, 0);
}
