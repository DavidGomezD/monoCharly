import Phaser from 'phaser';
import { FONT, REG } from '../constants';
import { THEME } from '../theme';
import { keyName, getBindings } from '../input/controls';
import { playSfx } from '../systems/sfx';
import type { Player } from './Player';

// REFRESCOS (power-up de velocidad)
//
//  1. Salen de los COMBOS: cuando una bola arrolla a 2+ perros, puede caer uno.
//       2 perros = 30 %   3 perros = 60 %   4 o más = seguro   (máximo uno por bola)
//  2. Al recogerlo se GUARDA (hasta 3). No se usa solo.
//  3. Con Q (configurable en la pausa) te lo tomas: corres 1.5x durante 6 s.
//     Una barra en el HUD muestra cuánto te queda, y el mono deja una estela.
//
// Los guardados viven en el registry (REG.SODAS): se conservan entre niveles.
// Igual que Cookies, es un "manager": la escena llama tryDrop(), update() y listo.
export class Sodas {
  static readonly MAX = 3;
  static readonly BOOST_TIME = 6000;     // ms que dura el efecto
  static readonly BOOST_SPEED = 1.5;     // multiplica la velocidad del mono
  static readonly LIFE = 7000;           // ms que dura en el piso antes de irse
  static readonly BLINK_AT = 2000;
  static readonly FULL_BONUS = 300;      // puntos si lo recoges con el inventario lleno
  static readonly TRAIL_EVERY = 45;      // ms entre "fantasmas" de la estela

  private readonly scene: Phaser.Scene;
  private readonly player: Player;
  private readonly onBonus: (points: number) => void;
  private readonly group: Phaser.Physics.Arcade.Group;
  private boostUntil = 0;
  private nextTrailAt = 0;
  private lastTime = 0;

  // HUD: icono, cantidad + tecla, y la barra de tiempo
  private readonly icon: Phaser.GameObjects.Image;
  private readonly label: Phaser.GameObjects.Text;
  private readonly barBack: Phaser.GameObjects.Rectangle;
  private readonly bar: Phaser.GameObjects.Rectangle;
  static readonly BAR_W = 80;

  constructor(scene: Phaser.Scene, platforms: Phaser.Physics.Arcade.StaticGroup, player: Player, onBonus: (points: number) => void) {
    this.scene = scene;
    this.player = player;
    this.onBonus = onBonus;
    this.group = scene.physics.add.group({ allowGravity: true });
    scene.physics.add.collider(this.group, platforms);
    scene.physics.add.overlap(player, this.group, (_p, s) => this.collect(s as Phaser.Physics.Arcade.Sprite));

    const x = 250;
    this.icon = scene.add.image(x, 48, 'soda').setDepth(100);
    this.label = scene.add
      .text(x + 14, 37, '', { fontFamily: FONT, fontSize: '18px', color: THEME.colors.text, stroke: '#000000', strokeThickness: 4 })
      .setDepth(100);
    this.barBack = scene.add.rectangle(x - 8, 63, Sodas.BAR_W + 4, 8, 0x000000, 0.8).setOrigin(0, 0.5).setDepth(100);
    this.bar = scene.add.rectangle(x - 6, 63, Sodas.BAR_W, 4, 0x4fc3ff).setOrigin(0, 0.5).setDepth(100);
    player.speedBoost = 1;
    this.refreshHud(0);
  }

  get stored() {
    return (this.scene.registry.get(REG.SODAS) as number) ?? 0;
  }

  get active() {
    return this.boostUntil > 0;
  }

  // La escena lo llama cuando una bola arrolla a un perro.
  // Devuelve true si soltó un refresco (entonces ese perro no suelta galleta).
  tryDrop(x: number, y: number, ball: Phaser.GameObjects.GameObject, combo: number, time: number): boolean {
    if (combo < 2 || ball.getData('sodaDropped')) return false;
    const chance = combo >= 4 ? 1 : combo === 3 ? 0.6 : 0.3;
    if (Math.random() >= chance) return false;
    ball.setData('sodaDropped', true);

    const soda = this.group.create(x, y, 'soda') as Phaser.Physics.Arcade.Sprite;
    soda.setData('born', time).setDepth(5);
    soda.setVelocity(Phaser.Math.Between(-70, 70), -340).setBounce(0.35).setDragX(120).setCollideWorldBounds(true);
    if (soda.preFX) {
      soda.preFX.setPadding(10);
      soda.preFX.addGlow(0x4fc3ff, 3, 0, false, 0.1, 10); // brillo AZUL: no es galleta
      soda.preFX.addShine(0.8, 0.35, 4);
    }
    this.scene.tweens.add({ targets: soda, scale: 1.15, duration: 400, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    return true;
  }

  update(time: number) {
    this.lastTime = time;
    // Refrescos en el piso: desaparecen y parpadean antes de irse
    for (const obj of this.group.getChildren()) {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      const age = time - (s.getData('born') as number);
      if (age > Sodas.LIFE || s.y > this.scene.scale.height + 40) s.destroy();
      else if (age > Sodas.LIFE - Sodas.BLINK_AT) s.setVisible(Math.floor(age / 100) % 2 === 0);
    }

    // Tomárselo con Q
    if (this.player.justPressed('boost') && this.stored > 0 && !this.active) this.drink(time);

    if (this.active) {
      const left = this.boostUntil - time;
      if (left <= 0) this.stopBoost();
      else {
        this.refreshHud(left / Sodas.BOOST_TIME);
        if (time >= this.nextTrailAt && this.player.body.velocity.x !== 0) {
          this.trail();
          this.nextTrailAt = time + Sodas.TRAIL_EVERY;
        }
      }
    }
  }

  // ---------- recoger / tomar ----------

  private collect(soda: Phaser.Physics.Arcade.Sprite) {
    if (!soda.active) return;
    this.scene.tweens.killTweensOf(soda);
    soda.destroy();
    if (this.stored >= Sodas.MAX) {
      this.onBonus(Sodas.FULL_BONUS);
      this.floatText(soda.x, soda.y - 10, `+${Sodas.FULL_BONUS}`);
    } else {
      this.scene.registry.inc(REG.SODAS, 1);
      this.floatText(soda.x, soda.y - 10, '¡REFRESCO!');
      this.scene.tweens.add({ targets: this.icon, scale: 1.5, duration: 120, yoyo: true });
    }
    playSfx(this.scene, 'sfx-cookie');
    this.refreshHud(this.active ? 1 : 0);
  }

  private drink(time: number) {
    this.scene.registry.inc(REG.SODAS, -1);
    this.boostUntil = time + Sodas.BOOST_TIME;
    this.player.speedBoost = Sodas.BOOST_SPEED;
    playSfx(this.scene, 'sfx-jump');
    this.floatText(this.player.x, this.player.y - 40, '¡GLUP GLUP!');
    this.refreshHud(1);
  }

  private stopBoost() {
    this.boostUntil = 0;
    this.player.speedBoost = 1;
    this.refreshHud(0);
  }

  // ---------- visual ----------

  // Estela: copias del mono, azuladas, que se desvanecen (efecto de velocidad)
  private trail() {
    const p = this.player;
    const ghost = this.scene.add
      .image(p.x, p.y, p.texture.key, p.frame.name)
      .setFlipX(p.flipX)
      .setScale(p.scaleX, p.scaleY)
      .setTint(0x4fc3ff)
      .setAlpha(0.5)
      .setDepth(p.depth - 1);
    this.scene.tweens.add({ targets: ghost, alpha: 0, duration: 260, onComplete: () => ghost.destroy() });
  }

  // Volver a pintar (p. ej. al regresar de la pausa con otra tecla asignada)
  refresh() {
    this.refreshHud(this.active ? Math.max(0, this.boostUntil - this.lastTime) / Sodas.BOOST_TIME : 0);
  }

  // ratio: 1 = barra llena, 0 = sin efecto (la barra se oculta)
  private refreshHud(ratio: number) {
    const key = keyName(getBindings().boost);
    this.label.setText(`x${this.stored}  [${key}]`);
    const has = this.stored > 0 || ratio > 0;
    this.icon.setAlpha(has ? 1 : 0.35);
    this.label.setAlpha(has ? 1 : 0.35);
    this.barBack.setVisible(ratio > 0);
    this.bar.setVisible(ratio > 0);
    this.bar.width = Sodas.BAR_W * ratio;
    this.bar.setFillStyle(ratio < 0.3 ? 0xff5a4f : 0x4fc3ff); // se pone roja cuando se va a acabar
  }

  private floatText(x: number, y: number, text: string) {
    const label = this.scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#7fd6ff', stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(60);
    this.scene.tweens.add({ targets: label, y: y - 46, alpha: 0, scale: 1.3, duration: 900, ease: 'Quad.easeOut', onComplete: () => label.destroy() });
  }
}
