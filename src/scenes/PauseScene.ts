import Phaser from 'phaser';
import { PAD, PadButtons } from '../input/gamepad';
import { FONT } from '../constants';
import { THEME } from '../theme';
import { duckMusic, isMusicOn, playMusic, setMusicOn, stopMusic } from '../systems/music';
import {
  Action, ACTIONS, getBindings, keyName, PAUSE_KEYS, RESERVED_KEYS, resetBindings, setBinding
} from '../input/controls';
import { isTouchConsole } from '../mobile/touchConsole';

// Menú de PAUSA: se abre ENCIMA de GameScene (que queda congelada detrás).
// Muestra los controles y permite cambiarlos.
//
//   ↑ ↓ elegir · ENTER aceptar · P / ESC continuar   (también funciona con el mouse)
//   Para cambiar una tecla: elegirla, ENTER, y presionar la tecla nueva.
//
// Es una escena aparte (y no un panel dentro de GameScene) porque así tiene su
// propio teclado y su propio update: GameScene está pausada y no recibe nada.
// Es como abrir un modal en React que se monta encima de la página.

type Item =
  | { kind: 'resume' }
  | { kind: 'bind'; action: Action }
  | { kind: 'music' }
  | { kind: 'reset' }
  | { kind: 'quit' };

const K = Phaser.Input.Keyboard.KeyCodes;
// En móvil no hay teclado: sin la sección para cambiar teclas y con su propia ayuda
const TOUCH = () => isTouchConsole();
const HINT_DESKTOP = '↑ ↓ elegir   ENTER / A aceptar   P / ESC / B continuar';
const HINT_TOUCH = 'Stick ↑↓ elegir   A aceptar   B o + continuar';
const hintText = () => (TOUCH() ? HINT_TOUCH : HINT_DESKTOP);

export class PauseScene extends Phaser.Scene {
  private items: Item[] = [];
  private pad!: PadButtons;
  private texts: Phaser.GameObjects.Text[] = [];
  private selected = 0;
  private waitingFor: Action | null = null; // acción esperando su tecla nueva
  private hint!: Phaser.GameObjects.Text;

  constructor() {
    super('PauseScene');
  }

  create() {
    const { width, height } = this.scale;
    const c = THEME.colors;
    this.selected = 0;
    this.waitingFor = null;
    this.pad = new PadButtons(this);
    this.texts = [];
    const touch = TOUCH();
    this.items = touch
      ? [{ kind: 'resume' }, { kind: 'music' }, { kind: 'quit' }]
      : [
          { kind: 'resume' },
          ...ACTIONS.map((a): Item => ({ kind: 'bind', action: a.id })),
          { kind: 'music' },
          { kind: 'reset' },
          { kind: 'quit' }
        ];

    // Velo oscuro sobre el juego congelado (interactivo: "atrapa" los clics)
    this.add.rectangle(0, 0, width, height, 0x000000, 0.7).setOrigin(0, 0).setInteractive();

    this.add
      .text(width / 2, 70, 'PAUSA', {
        fontFamily: FONT, fontSize: '64px', color: c.soft, stroke: '#3a1d0a', strokeThickness: 8
      })
      .setOrigin(0.5);

    if (!touch) {
      this.add
        .text(width / 2, 200, 'CONTROLES', { fontFamily: FONT, fontSize: '22px', color: c.accent })
        .setOrigin(0.5);
    }

    // Posición (y) de cada opción, calculada para que quepan las acciones que haya:
    //   Continuar · (título CONTROLES) · acciones · Música · Restablecer · Salir al menú
    const ACTION_TOP = 240;
    const ACTION_STEP = ACTIONS.length > 5 ? 32 : 36;
    const afterActions = ACTION_TOP + ACTIONS.length * ACTION_STEP + 12;
    const ys = touch
      ? [230, 300, 370] // móvil: Continuar · Música · Salir al menú
      : [
          140,
          ...ACTIONS.map((_, i) => ACTION_TOP + i * ACTION_STEP),
          afterActions,
          afterActions + 42,
          afterActions + 84
        ];
    this.items.forEach((item, i) => {
      const text = this.add
        .text(width / 2, ys[i], '', { fontFamily: FONT, fontSize: '24px', color: c.text })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      text.on('pointerover', () => { if (!this.waitingFor) { this.selected = i; this.refresh(); } });
      text.on('pointerdown', () => { if (!this.waitingFor) { this.selected = i; this.activate(); } });
      this.texts.push(text);
    });

    this.hint = this.add
      .text(width / 2, height - 50, hintText(), { fontFamily: FONT, fontSize: '18px', color: c.soft })
      .setOrigin(0.5);

    this.input.keyboard!.on('keydown', this.onKey, this);
    // Al cerrar la pausa, dejar de escuchar (si no, al abrirla otra vez habría 2 listeners)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard!.off('keydown', this.onKey, this);
    });
    this.refresh();
  }

  // ---------- Control ----------
  // Cruceta o stick: moverse · A: aceptar · B o START: continuar el juego.
  // (Cambiar teclas es solo para el teclado: los botones del control son fijos.)
  update() {
    this.pad.update();
    if (this.waitingFor) {
      if (this.pad.justPressed(PAD.B)) this.stopWaiting('Cambio cancelado.');
      return;
    }
    if (this.pad.justPressed('menu-up')) this.move(-1);
    else if (this.pad.justPressed('menu-down')) this.move(1);
    else if (this.pad.justPressed(PAD.A)) this.activate();
    else if (this.pad.justPressed(PAD.B) || this.pad.justPressed(PAD.START)) this.resume();
  }

  // ---------- Teclado ----------

  private onKey(event: KeyboardEvent) {
    if (event.repeat) return;
    const code = event.keyCode;

    // Esperando la tecla nueva para una acción
    if (this.waitingFor) {
      if (code === K.ESC) return this.stopWaiting('Cambio cancelado.');
      if (RESERVED_KEYS.includes(code)) {
        return this.setHint(`${keyName(code)} está reservada para los menús. Elige otra tecla.`, true);
      }
      const swapped = setBinding(this.waitingFor, code);
      const label = (a: Action) => ACTIONS.find((x) => x.id === a)!.label;
      return this.stopWaiting(
        swapped
          ? `${keyName(code)} ya la usaba "${label(swapped)}": se intercambiaron.`
          : `Guardado: ${label(this.waitingFor)} = ${keyName(code)}`
      );
    }

    // Navegación normal del menú (teclas fijas, no las del juego)
    if (code === K.UP) this.move(-1);
    else if (code === K.DOWN) this.move(1);
    else if (code === K.ENTER || code === K.SPACE) this.activate();
    else if (PAUSE_KEYS.includes(code)) this.resume();
  }

  private move(step: number) {
    this.selected = Phaser.Math.Wrap(this.selected + step, 0, this.items.length);
    this.refresh();
  }

  private activate() {
    const item = this.items[this.selected];
    switch (item.kind) {
      case 'resume':
        return this.resume();
      case 'bind':
        this.waitingFor = item.action;
        this.setHint('Presiona la tecla nueva (ESC para cancelar)', true);
        return this.refresh();
      case 'music': {
        const on = !isMusicOn();
        setMusicOn(on);
        if (on) {
          playMusic(this);
          duckMusic(this, true); // seguimos en pausa: que arranque bajita
        } else {
          stopMusic(this);
        }
        this.setHint(on ? 'Música activada.' : 'Música desactivada.');
        return this.refresh();
      }
      case 'reset':
        resetBindings();
        this.setHint('Controles restablecidos.');
        return this.refresh();
      case 'quit':
        stopMusic(this);
        this.scene.stop('GameScene');
        return this.scene.start('MenuScene'); // start también cierra esta escena
    }
  }

  private resume() {
    this.scene.resume('GameScene'); // GameScene recarga los controles al reanudar
    this.scene.stop();
  }

  // ---------- Pintar ----------

  private refresh() {
    const bindings = getBindings();
    const c = THEME.colors;
    this.items.forEach((item, i) => {
      const isSelected = i === this.selected;
      let label: string;
      switch (item.kind) {
        case 'resume': label = 'Continuar'; break;
        case 'music': label = `Música: ${isMusicOn() ? 'SÍ' : 'NO'}`; break;
        case 'reset': label = 'Restablecer controles'; break;
        case 'quit': label = 'Salir al menú'; break;
        case 'bind': {
          const name = ACTIONS.find((a) => a.id === item.action)!.label;
          const key = this.waitingFor === item.action ? '[ presiona una tecla ]' : keyName(bindings[item.action]);
          label = `${name.padEnd(22, ' ')}${key.padStart(22, ' ')}`;
          break;
        }
      }
      const text = this.texts[i];
      text.setText(isSelected ? `> ${label} <` : `  ${label}  `);
      text.setColor(isSelected ? c.accent : c.text);
    });
  }

  private stopWaiting(message: string) {
    this.waitingFor = null;
    this.setHint(message);
    this.refresh();
  }

  private setHint(message: string, warn = false) {
    this.hint.setText(message).setColor(warn ? THEME.colors.danger : THEME.colors.soft);
    // Después de un mensaje, volver a las instrucciones
    this.time.removeAllEvents();
    if (!this.waitingFor && message !== hintText()) {
      this.time.delayedCall(2500, () => this.hint.setText(hintText()).setColor(THEME.colors.soft));
    }
  }
}
