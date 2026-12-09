import Phaser from 'phaser';
import { isTouchConsole } from '../mobile/touchConsole';

// BRILLO de galletas y consumibles.
//
// En la laptop se usa el FX de Phaser (preFX: glow + shine). Se ve muy bien, pero
// cada objeto con FX se dibuja primero en su propia "textura temporal" y luego en
// la pantalla. En muchas GPUs de celular/tableta eso falla: el objeto sale como
// cuadro negro, se corta o ni aparece.
//
// En móvil usamos un truco barato que funciona en cualquier GPU: un HALO (una
// mancha de luz redonda) detrás del objeto, con mezcla ADD (suma luz, como un
// foco) y que "respira". El halo no tiene física: cada frame se pone donde está
// el objeto con syncItemGlow().

const HALO_KEY = 'item-halo';

// FX pesados solo en escritorio. Para probar el modo móvil en la laptop: ?consola
export const useHeavyFx = () => !isTouchConsole();

export function addItemGlow(scene: Phaser.Scene, sprite: Phaser.Physics.Arcade.Sprite, color: number) {
  if (useHeavyFx() && sprite.preFX) {
    sprite.preFX.setPadding(10); // espacio para que el halo no se corte en la orilla
    sprite.preFX.addGlow(color, 3, 0, false, 0.1, 10);
    sprite.preFX.addShine(0.8, 0.35, 4);
    return;
  }

  ensureHaloTexture(scene);
  const size = Math.max(sprite.width, sprite.height) * 2.2;
  const halo = scene.add
    .image(sprite.x, sprite.y, HALO_KEY)
    .setDisplaySize(size, size)
    .setTint(color)
    .setBlendMode(Phaser.BlendModes.ADD)
    .setAlpha(0.85)
    .setDepth(sprite.depth - 0.5);
  scene.tweens.add({ targets: halo, alpha: 0.45, duration: 450, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });

  sprite.setData('halo', halo);
  // Si el objeto se destruye (lo recoges o caduca), el halo se va con él
  sprite.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.tweens.killTweensOf(halo);
    halo.destroy();
  });
}

// Llamar cada frame en el update del manager (Cookies / PowerUps)
export function syncItemGlow(sprite: Phaser.Physics.Arcade.Sprite) {
  const halo = sprite.getData('halo') as Phaser.GameObjects.Image | undefined;
  if (!halo || !halo.active) return;
  halo.setPosition(sprite.x, sprite.y).setVisible(sprite.visible);
}

// Textura del halo: un círculo blanco que se desvanece hacia la orilla.
// Se dibuja una sola vez con el canvas 2D y luego se tiñe del color de cada objeto.
function ensureHaloTexture(scene: Phaser.Scene) {
  if (scene.textures.exists(HALO_KEY)) return;
  const size = 64;
  const canvas = scene.textures.createCanvas(HALO_KEY, size, size);
  if (!canvas) return;
  const ctx = canvas.getContext();
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  canvas.refresh();
  // Que el halo se vea suave aunque el juego use pixelArt (sin suavizado)
  canvas.setFilter(Phaser.Textures.FilterMode.LINEAR);
}
