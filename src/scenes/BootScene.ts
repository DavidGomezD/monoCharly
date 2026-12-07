import Phaser from 'phaser';

// Escena de arranque: prepara TODOS los recursos una sola vez y pasa al menú.
// Es como el "bootstrap" de una app Nest (main.ts) o el <Suspense> de React:
// nada se muestra hasta que lo necesario está listo.
//
// Antes las texturas se creaban en GameScene.preload(), así que había que
// revisar "¿ya existe?" cada vez que el nivel se reiniciaba. Las texturas viven
// en el TextureManager GLOBAL del juego, así que basta con crearlas aquí una vez.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Cuando haya arte de verdad, los archivos se cargan AQUÍ, por ejemplo:
    //   this.load.image('player', 'assets/player.png');
    //   this.load.spritesheet('enemy', 'assets/enemy.png', { frameWidth: 34, frameHeight: 34 });
    //   this.load.audio('shoot', 'assets/sfx/shoot.wav');
    // Phaser espera a que todo termine de cargar antes de llamar a create().
  }

  create() {
    // Todavía no tenemos arte, así que generamos texturas con figuras.
    this.makeRectTexture('player', 36, 42, 0xffffff);
    this.makeRectTexture('ground', 32, 32, 0x7e2553);
    this.makeCircleTexture('snow', 7, 0xc2e6ff);
    // Enemigo BLANCO: el color se le da con tint (así se puede "pintar" de nieve)
    this.makeRectTexture('enemy', 34, 34, 0xffffff);
    this.makeCircleTexture('snowball', 17, 0xe8f6ff); // mismo tamaño que el enemigo

    this.scene.start('MenuScene');
  }

  // Dibuja un rectángulo y lo guarda como textura reutilizable.
  private makeRectTexture(key: string, w: number, h: number, color: number) {
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillRect(0, 0, w, h);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  // Igual pero con un círculo (para las bolas de nieve).
  private makeCircleTexture(key: string, radius: number, color: number) {
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillCircle(radius, radius, radius);
    g.generateTexture(key, radius * 2, radius * 2);
    g.destroy();
  }
}
