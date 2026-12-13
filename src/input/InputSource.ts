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
  shoot: (pad) => isPadButtonDown(pad, PAD.B)
};

// Qué botón de la CONSOLA TÁCTIL hace cada acción (versión móvil).
// Los consumibles no tienen botón: se activan solos al recogerlos.
const TOUCH_ACTIONS: Record<Action, TouchButton> = {
  left: 'left',
  right: 'right',
  jump: 'a',    // A (al centro del mando): saltar
  shoot: 'b'    // B (arriba): lodo / patear
};

export class InputSource {
  private readonly scene: Phaser.Scene;
  private readonly padIndex: number;
  private keys: Record<Action, Phaser.Input.Keyboard.Key>;
  private down = new Set<Action>();
  private padPrev = new Set<Action>();
  private just = new Set<Action>();
  // Toques rapidísimos: si la tecla se presiona y se suelta dentro del mismo frame,
  // Phaser borra su JustDown al soltarla. Con el evento 'down' lo "anotamos" igual.
  private tapped = new Set<Action>();
  private drop = false;
  // ↓ para bajar de una plataforma: tecla fija (no se configura en la pausa)
  private readonly downKey: Phaser.Input.Keyboard.Key;

  constructor(scene: Phaser.Scene, padIndex = 0) {
    this.scene = scene;
    this.padIndex = padIndex;
    this.keys = createActionKeys(scene.input.keyboard!);
    this.listenTaps();
    this.downKey = scene.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN);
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
      const tap = this.tapped.has(id);
      if (Phaser.Input.Keyboard.JustDown(key) || tap || (padNow.has(id) && !this.padPrev.has(id))) this.just.add(id);
    }
    this.tapped.clear();
    this.padPrev = padNow;

    // Bajar de la plataforma: ↓, cruceta abajo, stick bien abajo o stick táctil muy abajo
    const padDrop = !!pad && (isPadButtonDown(pad, PAD.DOWN) || (pad.leftStick.y > 0.7 && Math.abs(pad.leftStick.x) < 0.5));
    this.drop = this.downKey.isDown || padDrop || touchDown('drop');
  }

  // ¿Está pidiendo bajar de la plataforma? (se puede mantener para bajar varios pisos)
  wantsDrop() {
    return this.drop;
  }

  private listenTaps() {
    for (const { id } of ACTIONS) this.keys[id].on('down', () => this.tapped.add(id));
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
    this.listenTaps();
    this.down.clear();
    this.just.clear();
  }
}
