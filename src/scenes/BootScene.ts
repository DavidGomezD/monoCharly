import Phaser from 'phaser';
import { animKey, AUDIO, IMAGES, SPRITESHEETS } from '../assets';
import { generateMissingTextures } from '../art/placeholders';

// Escena de arranque: prepara TODOS los recursos una sola vez y pasa al menú.
// Es como el "bootstrap" de una app Nest (main.ts) o el <Suspense> de React:
// nada se muestra hasta que lo necesario está listo.
//
// Orden:
//   preload() -> carga los PNG reales que estén activados en src/assets.ts
//   create()  -> 1. crea las animaciones de esos PNG
//                2. genera con Graphics todo lo que falte (figuras provisionales)
//                3. pasa al menú
// Las texturas y animaciones son GLOBALES del juego: cualquier escena las usa.
export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    // Si un archivo activado no existe, avisamos y seguimos: create() pondrá la figura.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file: Phaser.Loader.File) => {
      console.warn(`[assets] no se pudo cargar "${file.src}"; se usará la figura generada (o silencio, si es un sonido)`);
    });

    for (const s of SPRITESHEETS) {
      if (!s.enabled) continue;
      this.load.spritesheet(s.key, s.file, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
    for (const img of IMAGES) {
      if (img.enabled) this.load.image(img.key, img.file);
    }
    for (const a of AUDIO) {
      if (a.enabled) this.load.audio(a.key, a.file);
    }
  }

  create() {
    // 1. Animaciones: SOLO de las hojas reales que sí se cargaron.
    //    Player y Enemy preguntan "¿existe 'monkey-walk'?" y si no, usan la figura quieta.
    for (const s of SPRITESHEETS) {
      if (!s.enabled || !this.textures.exists(s.key)) continue;
      for (const a of s.anims) {
        this.anims.create({
          key: animKey(s.key, a.name),
          frames: this.anims.generateFrameNumbers(s.key, { frames: a.frames }),
          frameRate: a.frameRate,
          repeat: a.repeat
        });
      }
    }

    // Las hojas de personajes se dibujan a CHAR_SCALE (x1.2). Con el filtro "pixelado"
    // (NEAREST) algunas filas de píxeles saldrían dobles y otras no; con LINEAR el
    // arte, que es tipo render 3D, se escala parejo.
    for (const s of SPRITESHEETS) {
      if (s.enabled && this.textures.exists(s.key)) this.textures.get(s.key).setFilter(Phaser.Textures.FilterMode.LINEAR);
    }

    // 2. Figuras provisionales para todo lo que no vino de archivo
    generateMissingTextures(this);

    this.scene.start('MenuScene');
  }
}
