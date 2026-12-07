import Phaser from 'phaser';
import { THEME } from '../theme';

// Efectos visuales ("juice"): no cambian las reglas del juego, solo cómo SE SIENTE.
// La escena llama effects.splat(...) o effects.burst(...) y no necesita saber
// cómo funcionan las partículas. Es como un servicio inyectado en Nest:
// una sola instancia por escena, con métodos de alto nivel.
//
// Un "emitter" de partículas es una fuente que lanza muchas imágenes pequeñas
// con velocidad, gravedad y tiempo de vida al azar dentro de rangos.
// Con emitting: false no lanza nada solo; nosotros pedimos "ráfagas" con explode().
export class Effects {
  static readonly DEPTH = 50; // encima de personajes, debajo del HUD (100)

  private readonly scene: Phaser.Scene;
  private readonly splatEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly burstEmitter: Phaser.GameObjects.Particles.ParticleEmitter;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const C = THEME.colors;
    // La textura de partícula es blanca: el tint le da el color (uno al azar de la lista)
    const mudTints = [C.mud, C.mudShot, C.mudballDark, C.mudballLight];

    // Salpicadura pequeña: cuando un disparo de lodo pega
    this.splatEmitter = scene.add.particles(0, 0, 'mud-particle', {
      emitting: false,
      speed: { min: 60, max: 180 },
      angle: { min: 200, max: 340 },   // abanico hacia ARRIBA (en Phaser 270° = arriba)
      gravityY: 900,                   // vuelven a caer como lodo de verdad
      lifespan: { min: 250, max: 450 },
      scale: { start: 1, end: 0.2 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 360 },
      tint: mudTints
    });
    this.splatEmitter.setDepth(Effects.DEPTH);

    // Explosión grande: cuando una bola de lodo se rompe
    this.burstEmitter = scene.add.particles(0, 0, 'mud-particle', {
      emitting: false,
      speed: { min: 150, max: 380 },
      angle: { min: 0, max: 360 },     // en todas direcciones
      gravityY: 900,
      lifespan: { min: 400, max: 800 },
      scale: { start: 1.8, end: 0.3 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 360 },
      tint: mudTints
    });
    this.burstEmitter.setDepth(Effects.DEPTH);
  }

  // Un disparo pegó en (x, y)
  splat(x: number, y: number) {
    this.splatEmitter.explode(8, x, y);
  }

  // Una bola se rompió en (x, y)
  burst(x: number, y: number) {
    this.burstEmitter.explode(26, x, y);
    this.scene.cameras.main.shake(120, 0.006);
  }
}
