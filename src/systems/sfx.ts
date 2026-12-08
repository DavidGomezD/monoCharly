import Phaser from 'phaser';
import { AUDIO } from '../assets';

// Reproducir un efecto de sonido por su CLAVE ('sfx-jump', 'sfx-throw'...).
// Si el archivo no existe o no está activado en assets.ts, simplemente no suena:
// el juego nunca se rompe por un sonido faltante (mismo patrón "fallback" que el arte).
//
// El volumen de cada sonido se ajusta en el manifest (assets.ts), no aquí:
// así se equilibran todos los efectos desde un solo lugar.
export function playSfx(scene: Phaser.Scene, key: string) {
  if (!scene.cache.audio.exists(key)) return;
  const volume = AUDIO.find((a) => a.key === key)?.volume ?? 1;
  scene.sound.play(key, { volume });
}
