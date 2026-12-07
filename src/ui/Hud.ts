import Phaser from 'phaser';
import { FONT } from '../constants';

// HUD (Heads-Up Display): los textos fijos de arriba (puntos, nivel, vidas).
// Es un "componente de presentación" como en React: no sabe de reglas del juego,
// solo recibe datos en update() y los pinta. Quien decide CUÁNDO actualizar es la escena.
export class Hud {
  private readonly scoreText: Phaser.GameObjects.Text;
  private readonly levelText: Phaser.GameObjects.Text;
  private readonly livesText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    const style = { fontFamily: FONT, fontSize: '20px', color: '#ffffff' };
    const { width } = scene.scale;

    this.scoreText = scene.add.text(12, 8, '', style);
    this.levelText = scene.add.text(width / 2, 8, '', { ...style, color: '#ffec27' }).setOrigin(0.5, 0);
    this.livesText = scene.add.text(width - 12, 8, '', style).setOrigin(1, 0);
  }

  // lap = vuelta (1 = primera). Solo se muestra a partir de la vuelta 2.
  update(score: number, lives: number, level: number, lap = 1) {
    this.scoreText.setText(`PUNTOS ${String(score).padStart(6, '0')}`);
    this.levelText.setText(lap > 1 ? `NIVEL ${level} · VUELTA ${lap}` : `NIVEL ${level}`);
    this.livesText.setText(`VIDAS ${'♥'.repeat(Math.max(lives, 0))}`);
  }
}
