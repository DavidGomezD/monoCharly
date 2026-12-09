import Phaser from 'phaser';
import { touchDown } from '../mobile/touchConsole';

// CONTROL (gamepad): Xbox, PlayStation o genérico, con el "mapeo estándar" del navegador.
// Los números son la posición de cada botón en la Gamepad API (iguales en casi todos los controles).
//
//   Moverse ........ stick izquierdo
//   Saltar ......... A (cruz en PlayStation)
//   Lanzar lodo .... B (círculo)
//   Consumibles .... cruceta: ← refresco   ↑ pescado   → chicle
//   Pausa .......... START
//   Menús .......... cruceta o stick para moverte, A acepta, B regresa
//
// Ojo: por seguridad, el navegador no "ve" el control hasta que presionas un botón.
export const PAD = {
  A: 0, B: 1, X: 2, Y: 3,
  LB: 4, RB: 5,
  SELECT: 8, START: 9,
  UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15
} as const;

// Zona muerta: si el stick está un poquito chueco (o gastado), no cuenta como movimiento
export const STICK_DEADZONE = 0.35;

// El control número `index` (0 = el primero que se conectó), si hay
export function getPad(scene: Phaser.Scene, index = 0): Phaser.Input.Gamepad.Gamepad | undefined {
  const plugin = scene.input.gamepad;
  if (!plugin || plugin.total === 0) return undefined;
  return plugin.getAll()[index];
}

export function isPadButtonDown(pad: Phaser.Input.Gamepad.Gamepad | undefined, button: number): boolean {
  return !!pad && !!pad.buttons[button]?.pressed;
}

export function stickX(pad: Phaser.Input.Gamepad.Gamepad | undefined): number {
  const x = pad?.leftStick.x ?? 0;
  return Math.abs(x) >= STICK_DEADZONE ? x : 0;
}

export function stickY(pad: Phaser.Input.Gamepad.Gamepad | undefined): number {
  const y = pad?.leftStick.y ?? 0;
  return Math.abs(y) >= STICK_DEADZONE ? y : 0;
}

// Botones de MENÚ con detección de "recién presionado" (como JustDown del teclado).
// Cada escena crea uno y llama update() en cada frame.
// Al crearse toma una "foto" de lo que ya estaba presionado: así, el START con el
// que abriste la pausa no la cierra en el mismo instante.
// 'menu-up' / 'menu-down' juntan la cruceta y el stick (para recorrer listas).
type MenuInput = number | 'menu-up' | 'menu-down';

export class PadButtons {
  private readonly scene: Phaser.Scene;
  private now = new Set<MenuInput>();
  private prev = new Set<MenuInput>();

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.now = this.read();
    this.prev = new Set(this.now);
  }

  update() {
    this.prev = this.now;
    this.now = this.read();
  }

  justPressed(input: MenuInput) {
    return this.now.has(input) && !this.prev.has(input);
  }

  get connected() {
    return getPad(this.scene) !== undefined;
  }

  private read(): Set<MenuInput> {
    const pad = getPad(this.scene);
    const pressed = new Set<MenuInput>();
    if (pad) {
      for (const b of Object.values(PAD)) if (isPadButtonDown(pad, b)) pressed.add(b);
      if (isPadButtonDown(pad, PAD.UP) || stickY(pad) < 0) pressed.add('menu-up');
      if (isPadButtonDown(pad, PAD.DOWN) || stickY(pad) > 0) pressed.add('menu-down');
    }
    // Consola táctil: en los menús se comporta como un control más.
    // SELECT hace lo que la Y (abrir el top 10 desde el menú).
    if (touchDown('up')) pressed.add(PAD.UP).add('menu-up');
    if (touchDown('down')) pressed.add(PAD.DOWN).add('menu-down');
    if (touchDown('left')) pressed.add(PAD.LEFT);
    if (touchDown('right')) pressed.add(PAD.RIGHT);
    if (touchDown('a')) pressed.add(PAD.A);
    if (touchDown('b')) pressed.add(PAD.B);
    if (touchDown('start')) pressed.add(PAD.START);
    if (touchDown('select')) pressed.add(PAD.Y);
    return pressed;
  }
}
