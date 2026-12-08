import Phaser from 'phaser';
import { FONT } from '../constants';
import { THEME } from '../theme';

// Barra de vida del jefe, arriba al centro. Componente de presentación:
// solo pinta lo que la escena le dice con set(hp, max).
export class BossBar {
  static readonly WIDTH = 320;
  static readonly HEIGHT = 14;
  static readonly DEPTH = 100;

  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly ghost: Phaser.GameObjects.Rectangle; // la parte que "se va" despacio
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, name: string) {
    this.scene = scene;
    const x = scene.scale.width / 2 - BossBar.WIDTH / 2;
    const y = 72;
    scene.add
      .text(scene.scale.width / 2, y - 4, name, { fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: THEME.colors.danger, stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(BossBar.DEPTH);
    scene.add.rectangle(x - 3, y - 3, BossBar.WIDTH + 6, BossBar.HEIGHT + 6, 0x000000, 0.8).setOrigin(0, 0).setDepth(BossBar.DEPTH);
    this.ghost = scene.add.rectangle(x, y, BossBar.WIDTH, BossBar.HEIGHT, 0xffffff, 0.8).setOrigin(0, 0).setDepth(BossBar.DEPTH);
    this.fill = scene.add.rectangle(x, y, BossBar.WIDTH, BossBar.HEIGHT, 0xd83a3a).setOrigin(0, 0).setDepth(BossBar.DEPTH);
  }

  set(hp: number, max: number) {
    const w = Math.max(0, (hp / max) * BossBar.WIDTH);
    this.fill.width = w;
    // La franja blanca baja con retraso: se nota cuánto le quitaste
    this.scene.tweens.add({ targets: this.ghost, width: w, delay: 250, duration: 400, ease: 'Quad.easeOut' });
  }
}
