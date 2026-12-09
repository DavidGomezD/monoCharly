import Phaser from 'phaser';
import { Action, ACTIONS, createActionKeys } from './controls';
import { getPad, isPadButtonDown, PAD, stickX } from './gamepad';
import { touchDown, TouchButton } from '../mobile/touchConsole';

// FUENTE DE CONTROLES del jugador: junta TECLADO, CONTROL y CONSOLA TÁCTIL en una sola respuesta.
// Player solo pregunta "¿está activa la acción saltar?" y no sabe de dónde vino.
// Es un adaptador (como un provider en Nest): mañana, para el modo de 2 jugadores,
// cada mono tendrá su propia InputSource (padIndex 0 y 1).

// Qué hace cada acción en el control
const PAD_ACTIONS: Record<Action, (pad: Phaser.Input.Gamepad.Gamepad) => boolean> = {
  left: (pad) => stickX(pad) < 0,
  right: (pad) => stickX(pad) > 0,
  jump: (pad) => isPadButtonDown(pad, PAD.A),
  shoot: (pad) => isPadButtonDown(pad, PAD.B),
  boost: (pad) => isPadButtonDown(pad, PAD.LEFT),   // cruceta ←: refresco
  shield: (pad) => isPadButtonDown(pad, PAD.UP),    // cruceta ↑: pescado
  gum: (pad) => isPadButtonDown(pad, PAD.RIGHT)     // cruceta →: chicle
};

// Qué botón de la CONSOLA TÁCTIL hace cada acción (versión móvil).
// Ojo: aquí la cruceta SÍ mueve al mono; los consumibles tienen sus propios botones.
const TOUCH_ACTIONS: Record<Action, TouchButton> = {
  left: 'left',
  right: 'right',
  jump: 'a',
  shoot: 'b',
  boost: 'soda',
  shield: 'fish',
  gum: 'gum'
};

export class InputSource {
  private readonly scene: Phaser.Scene;
  private readonly padIndex: number;
  private keys: Record<Action, Phaser.Input.Keyboard.Key>;
  private down = new Set<Action>();
  private padPrev = new Set<Action>();
  private just = new Set<Action>();

  constructor(scene: Phaser.Scene, padIndex = 0) {
    this.scene = scene;
    this.padIndex = padIndex;
    this.keys = createActionKeys(scene.input.keyboard!);
  }

  // Una vez por frame, ANTES de preguntar nada
  update() {
    const pad = getPad(this.scene, this.padIndex);
    const padNow = new Set<Action>();
    if (pad) for (const { id } of ACTIONS) if (PAD_ACTIONS[id](pad)) padNow.add(id);
    // La consola táctil se trata como "otro control": se suma a lo mismo
    for (const { id } of ACTIONS) if (touchDown(TOUCH_ACTIONS[id])) padNow.add(id);

    this.down = new Set<Action>();
    this.just = new Set<Action>();
    for (const { id } of ACTIONS) {
      const key = this.keys[id];
      if (key.isDown || padNow.has(id)) this.down.add(id);
      // Teclado: JustDown (no se pierde un toque rapidísimo). Control: comparar con el frame anterior.
      if (Phaser.Input.Keyboard.JustDown(key) || (padNow.has(id) && !this.padPrev.has(id))) this.just.add(id);
    }
    this.padPrev = padNow;
  }

  isDown(action: Action) {
    return this.down.has(action);
  }

  justPressed(action: Action) {
    return this.just.has(action);
  }

  // Al volver de la pausa: tomar las teclas que el jugador haya cambiado
  reload() {
    const keyboard = this.scene.input.keyboard!;
    for (const key of Object.values(this.keys)) keyboard.removeKey(key);
    this.keys = createActionKeys(keyboard);
    this.down.clear();
    this.just.clear();
  }
}
