import Phaser from 'phaser';
import { addAlleyBackground } from '../art/alleyBackground';

// Fondo del callejón con un velo oscuro encima, para las pantallas de texto
// (menú y Game Over). Reutilizable como un componente <Layout> de React.
export function addBackdrop(scene: Phaser.Scene, dim = 0.55) {
  const { width, height } = scene.scale;
  addAlleyBackground(scene);
  scene.add.rectangle(0, 0, width, height, 0x000000, dim).setOrigin(0, 0);
}
