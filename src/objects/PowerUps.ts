import Phaser from 'phaser';
import { FONT, REG } from '../constants';
import { Action, getBindings, keyName } from '../input/controls';
import { playSfx } from '../systems/sfx';
import { addItemGlow, syncItemGlow } from '../systems/itemGlow';
import { isTouchConsole } from '../mobile/touchConsole';
import type { Player } from './Player';

// CONSUMIBLES (power-ups) que sueltan los perros arrollados por una bola.
//
//   Probabilidad de que caiga uno (máximo uno por bola), según el perro del combo:
//     1er perro = 15 %   2º = 45 %   3º = 80 %   4º o más = seguro
//   "Racha de mala suerte": si arrollas PITY_DOGS perros seguidos sin que caiga
//   nada, el siguiente suelta uno seguro (así nunca pasas mucho tiempo sin nada).
//
//   Guardables (hasta 3 de cada uno; se usan con su tecla, configurable en la pausa):
//     refresco  [Q]  corres 1.5x durante 6 s
//     pescado   [W]  el aroma te protege 7 s: el perro que te toque sale volando
//     chicle    [E]  pega a TODOS los perros: inmóviles 3 s (al jefe no le hace nada)
//   Instantáneo:
//     pierna de pollo: +1 vida al recogerla (solo en combos de 4 o más)
//
// Lo guardado vive en el registry (REG.ITEMS): se conserva entre niveles.
// La escena solo llama tryDrop(), update() y pregunta shieldActive; los efectos
// que tocan a los perros los pide con "hooks" (callbacks), igual que el jefe.

export type ItemKind = 'soda' | 'fish' | 'gum' | 'chicken';
type Storable = Exclude<ItemKind, 'chicken'>;

interface StorableDef {
  action: Action;     // qué acción (tecla) lo usa
  duration: number;   // ms que dura el efecto (0 = instantáneo)
  glow: number;       // color del brillo en el piso y de su barra
  pickup: string;     // texto al recogerlo
}

const DEFS: Record<Storable, StorableDef> = {
  soda: { action: 'boost', duration: 6000, glow: 0x4fc3ff, pickup: '¡REFRESCO!' },
  fish: { action: 'shield', duration: 7000, glow: 0x7dff8a, pickup: '¡PESCADO!' },
  gum: { action: 'gum', duration: 0, glow: 0xff7ad9, pickup: '¡CHICLE!' }
};
const STORABLE: Storable[] = ['soda', 'fish', 'gum'];

export type Inventory = Record<Storable, number>;
export const EMPTY_INVENTORY: Inventory = { soda: 0, fish: 0, gum: 0 };

export interface PowerUpHooks {
  addScore(points: number): void;
  addLife(): boolean;              // false si ya tiene el máximo de vidas
  stickDogs(ms: number): number;   // chicle: devuelve a cuántos pegó
}

export class PowerUps {
  static readonly MAX_STORED = 3;
  static readonly SODA_SPEED = 1.5;
  static readonly GUM_TIME = 3000;
  static readonly LIFE = 7000;         // ms en el piso antes de irse
  static readonly BLINK_AT = 2000;
  static readonly FULL_BONUS = 300;    // puntos si ya no cabe
  static readonly CHICKEN_CHANCE = 0.4; // en combos de 4+, probabilidad de que sea pollo
  // Probabilidad de soltar consumible según el número de perro en el combo (índice = combo).
  // Para que salgan más o menos seguido, ajusta estos números.
  static readonly DROP_CHANCE = [0, 0.15, 0.45, 0.8, 1];
  static readonly PITY_DOGS = 6;        // perros seguidos sin consumible antes de uno seguro

  private readonly scene: Phaser.Scene;
  private readonly player: Player;
  private readonly hooks: PowerUpHooks;
  private readonly group: Phaser.Physics.Arcade.Group;
  private readonly activeUntil: Record<Storable, number> = { soda: 0, fish: 0, gum: 0 };
  private now = 0;
  private dogsWithoutItem = 0;          // para la "racha de mala suerte"
  private nextTrailAt = 0;
  private nextStinkAt = 0;
  private readonly slots = {} as Record<Storable, {
    icon: Phaser.GameObjects.Image;
    label: Phaser.GameObjects.Text;
    barBack: Phaser.GameObjects.Rectangle;
    bar: Phaser.GameObjects.Rectangle;
  }>;
  static readonly BAR_W = 56;

  constructor(scene: Phaser.Scene, platforms: Phaser.Physics.Arcade.StaticGroup, player: Player, hooks: PowerUpHooks) {
    this.scene = scene;
    this.player = player;
    this.hooks = hooks;
    this.group = scene.physics.add.group({ allowGravity: true });
    scene.physics.add.collider(this.group, platforms);
    scene.physics.add.overlap(player, this.group, (_p, o) => this.collect(o as Phaser.Physics.Arcade.Sprite));
    player.speedBoost = 1;
    player.clearTint();
    this.buildHud();
  }

  // ---------- estado ----------

  private get inventory(): Inventory {
    return { ...EMPTY_INVENTORY, ...((this.scene.registry.get(REG.ITEMS) as Inventory | undefined) ?? {}) };
  }

  private setCount(kind: Storable, delta: number) {
    const inv = this.inventory;
    inv[kind] = Phaser.Math.Clamp(inv[kind] + delta, 0, PowerUps.MAX_STORED);
    this.scene.registry.set(REG.ITEMS, inv);
  }

  private isActive(kind: Storable) {
    return this.activeUntil[kind] > this.now;
  }

  get shieldActive() {
    return this.isActive('fish');
  }

  // ---------- soltar ----------

  // La escena lo llama cuando una bola arrolla a un perro (la galleta sale aparte, siempre).
  // Devuelve true si soltó un consumible.
  tryDrop(x: number, y: number, ball: Phaser.GameObjects.GameObject, combo: number, time: number): boolean {
    if (combo < 1 || ball.getData('itemDropped')) return false;
    const table = PowerUps.DROP_CHANCE;
    const chance = table[Math.min(combo, table.length - 1)];
    const pity = this.dogsWithoutItem >= PowerUps.PITY_DOGS;
    if (!pity && Math.random() >= chance) {
      this.dogsWithoutItem++;
      return false;
    }
    this.dogsWithoutItem = 0;
    ball.setData('itemDropped', true);

    const kind: ItemKind =
      combo >= 4 && Math.random() < PowerUps.CHICKEN_CHANCE ? 'chicken' : Phaser.Utils.Array.GetRandom(STORABLE);
    const item = this.group.create(x, y, `item-${kind}`) as Phaser.Physics.Arcade.Sprite;
    item.setData('kind', kind).setData('born', time).setDepth(5);
    item.setVelocity(Phaser.Math.Between(-70, 70), -340).setBounce(0.35).setDragX(120).setCollideWorldBounds(true);
    addItemGlow(this.scene, item, kind === 'chicken' ? 0xffb347 : DEFS[kind].glow);
    this.scene.tweens.add({ targets: item, scale: 1.15, duration: 400, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
    return true;
  }

  // ---------- cada frame ----------

  update(time: number) {
    this.now = time;

    for (const obj of this.group.getChildren()) {
      const s = obj as Phaser.Physics.Arcade.Sprite;
      const age = time - (s.getData('born') as number);
      if (age > PowerUps.LIFE || s.y > this.scene.scale.height + 40) s.destroy();
      else if (age > PowerUps.LIFE - PowerUps.BLINK_AT) s.setVisible(Math.floor(age / 100) % 2 === 0);
      if (s.active) syncItemGlow(s); // el halo sigue al consumible
    }

    // Usar con su tecla (una por pulsación; si ya está activo, no gasta otro)
    for (const kind of STORABLE) {
      if (this.player.justPressed(DEFS[kind].action) && this.inventory[kind] > 0 && !this.isActive(kind)) this.use(kind, time);
    }

    // Efectos que terminan
    if (this.player.speedBoost !== 1 && !this.isActive('soda')) this.player.speedBoost = 1;

    // Visuales de lo activo
    if (this.isActive('soda') && time >= this.nextTrailAt && this.player.body.velocity.x !== 0) {
      this.trail();
      this.nextTrailAt = time + 45;
    }
    if (this.isActive('fish') && time >= this.nextStinkAt) {
      this.stink();
      this.nextStinkAt = time + 160;
    }
    this.refreshHud();
  }

  // ---------- recoger / usar ----------

  private collect(item: Phaser.Physics.Arcade.Sprite) {
    if (!item.active) return;
    const kind = item.getData('kind') as ItemKind;
    this.scene.tweens.killTweensOf(item);
    const { x, y } = item;
    item.destroy();
    playSfx(this.scene, 'sfx-cookie');

    if (kind === 'chicken') {
      if (this.hooks.addLife()) this.floatText(x, y - 10, '¡+1 VIDA!', '#ffb347');
      else {
        this.hooks.addScore(1000);
        this.floatText(x, y - 10, '+1000', '#ffb347');
      }
      return;
    }
    if (this.inventory[kind] >= PowerUps.MAX_STORED) {
      this.hooks.addScore(PowerUps.FULL_BONUS);
      this.floatText(x, y - 10, `+${PowerUps.FULL_BONUS}`, this.css(DEFS[kind].glow));
      return;
    }
    this.setCount(kind, 1);
    this.floatText(x, y - 10, DEFS[kind].pickup, this.css(DEFS[kind].glow));
    this.scene.tweens.add({ targets: this.slots[kind].icon, scale: 1.6, duration: 120, yoyo: true });
  }

  private use(kind: Storable, time: number) {
    this.setCount(kind, -1);
    const p = this.player;
    switch (kind) {
      case 'soda':
        this.activeUntil.soda = time + DEFS.soda.duration;
        p.speedBoost = PowerUps.SODA_SPEED;
        playSfx(this.scene, 'sfx-jump');
        this.floatText(p.x, p.y - 40, '¡GLUP GLUP!', this.css(DEFS.soda.glow));
        break;
      case 'fish':
        this.activeUntil.fish = time + DEFS.fish.duration;
        playSfx(this.scene, 'sfx-throw');
        this.floatText(p.x, p.y - 40, '¡ÑAM! ¡PUAJ!', this.css(DEFS.fish.glow));
        break;
      case 'gum': {
        // Charly hace una bomba de chicle que revienta... y salpica a todos los perros
        this.bubblePop(p.x + (p.flipX ? -14 : 14), p.y - 14);
        const stuck = this.hooks.stickDogs(PowerUps.GUM_TIME);
        this.floatText(p.x, p.y - 40, stuck > 0 ? '¡PEGADOS!' : '¡POP!', this.css(DEFS.gum.glow));
        playSfx(this.scene, 'sfx-hit');
        break;
      }
    }
  }

  // ---------- visual ----------

  // Refresco: estela azul de "fantasmas" del mono
  private trail() {
    const p = this.player;
    const ghost = this.scene.add
      .image(p.x, p.y, p.texture.key, p.frame.name)
      .setFlipX(p.flipX)
      .setScale(p.scaleX, p.scaleY)
      .setTint(DEFS.soda.glow)
      .setAlpha(0.5)
      .setDepth(p.depth - 1);
    this.scene.tweens.add({ targets: ghost, alpha: 0, duration: 260, onComplete: () => ghost.destroy() });
  }

  // Pescado: rayitas verdes de "olor" que suben alrededor del mono
  private stink() {
    const p = this.player;
    const wave = this.scene.add
      .text(p.x + Phaser.Math.Between(-22, 22), p.y + Phaser.Math.Between(-10, 14), '~', {
        fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#9dff8a', stroke: '#1d4a14', strokeThickness: 3
      })
      .setOrigin(0.5)
      .setDepth(p.depth + 1);
    this.scene.tweens.add({ targets: wave, y: wave.y - 34, alpha: 0, angle: 90, duration: 700, onComplete: () => wave.destroy() });
  }

  // Chicle: burbuja rosa que crece y revienta
  private bubblePop(x: number, y: number) {
    const bubble = this.scene.add.circle(x, y, 6, 0xff7ad9, 0.9).setStrokeStyle(2, 0x7a1f5c).setDepth(60);
    this.scene.tweens.add({
      targets: bubble,
      scale: 4,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => {
        bubble.destroy();
        this.scene.cameras.main.shake(120, 0.006);
      }
    });
  }

  private floatText(x: number, y: number, text: string, color: string) {
    const label = this.scene.add
      .text(x, y, text, { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color, stroke: '#000000', strokeThickness: 4 })
      .setOrigin(0.5)
      .setDepth(60);
    this.scene.tweens.add({ targets: label, y: y - 46, alpha: 0, scale: 1.3, duration: 900, ease: 'Quad.easeOut', onComplete: () => label.destroy() });
  }

  private css(color: number) {
    return `#${color.toString(16).padStart(6, '0')}`;
  }

  // ---------- HUD: tres casillas junto a las vidas ----------
  //   [icono] x1 Q        [icono] x0 W        [icono] x2 E
  //   [====barra====]     (solo mientras el efecto está activo)

  private buildHud() {
    STORABLE.forEach((kind, i) => {
      const x = 246 + i * 88;
      const icon = this.scene.add.image(x, 48, `item-${kind}`).setDepth(100);
      const label = this.scene.add
        // a la derecha del icono, mida lo que mida
        .text(x + icon.width / 2 + 4, 38, '', { fontFamily: FONT, fontSize: '16px', color: '#ffffff', stroke: '#000000', strokeThickness: 4 })
        .setDepth(100);
      const barBack = this.scene.add.rectangle(x - 10, 64, PowerUps.BAR_W + 4, 8, 0x000000, 0.8).setOrigin(0, 0.5).setDepth(100);
      const bar = this.scene.add.rectangle(x - 8, 64, PowerUps.BAR_W, 4, DEFS[kind].glow).setOrigin(0, 0.5).setDepth(100);
      this.slots[kind] = { icon, label, barBack, bar };
    });
    this.refreshHud();
  }

  // Lo llama también la escena al volver de la pausa (por si cambiaron las teclas)
  refreshHud() {
    const inv = this.inventory;
    const bindings = getBindings();
    for (const kind of STORABLE) {
      const s = this.slots[kind];
      const def = DEFS[kind];
      // En móvil sin la letra de la tecla: se usa con su botón de la consola
      s.label.setText(isTouchConsole() ? `x${inv[kind]}` : `x${inv[kind]} ${keyName(bindings[def.action])}`);
      const active = this.isActive(kind);
      const dim = inv[kind] > 0 || active ? 1 : 0.35;
      s.icon.setAlpha(dim);
      s.label.setAlpha(dim);
      const ratio = active && def.duration > 0 ? (this.activeUntil[kind] - this.now) / def.duration : 0;
      s.barBack.setVisible(ratio > 0);
      s.bar.setVisible(ratio > 0);
      s.bar.width = PowerUps.BAR_W * ratio;
      s.bar.setFillStyle(ratio < 0.3 ? 0xff5a4f : def.glow);
    }
  }
}
