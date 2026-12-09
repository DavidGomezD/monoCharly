import Phaser from 'phaser';
import { PAD, PadButtons } from '../input/gamepad';
import { isTouchConsole } from '../mobile/touchConsole';
import { FONT } from '../constants';
import { THEME } from '../theme';
import { addBackdrop } from '../ui/backdrop';
import {
  addScore, getLastName, getScores, NAME_CHARS, NAME_LENGTH, qualifies, saveLastName, ScoreEntry, TOP_SIZE
} from '../utils/leaderboard';

// TOP 10 de puntuaciones.
//
// Se abre de dos formas:
//   - Al terminar una partida (Game Over, o ir al menú desde el FIN) con { score, level }:
//       si el puntaje entra al top 10, primero se escribe el nombre (estilo arcade).
//   - Desde el menú (T o Y del control), sin datos: solo se muestra la tabla.
//
// Nombre: hasta 8 caracteres.
//   Teclado: escribes directo; ←→ te mueves; BORRAR corrige; ENTER termina.
//   Control: ↑↓ cambian la letra; ←→ te mueves; B borra; A termina.
//   Móvil: tocas las casillas y se abre el teclado del celular (un <input> HTML
//   invisible encima de las casillas). El stick también sirve, como con el control.

export interface ScoresData {
  score?: number;
  level?: number;
}

type Mode = 'entry' | 'table';

export class ScoresScene extends Phaser.Scene {
  private mode: Mode = 'table';
  private score = 0;
  private level = 1;
  private name: string[] = [];
  private cursor = 0;
  private highlight = -1;  // fila recién agregada
  private pad!: PadButtons;
  private ready = false;
  private layer!: Phaser.GameObjects.Container; // todo lo que se redibuja
  private nameInput?: HTMLInputElement;         // solo en móvil, para el teclado del celular

  constructor() {
    super('ScoresScene');
  }

  create(data: ScoresData) {
    this.score = data.score ?? 0;
    this.level = data.level ?? 1;
    this.highlight = -1;
    this.pad = new PadButtons(this);
    this.ready = false;
    addBackdrop(this, 0.75);

    const { width } = this.scale;
    this.add
      .text(width / 2, 54, THEME.texts.scores.title, {
        fontFamily: FONT, fontSize: '44px', color: THEME.colors.accent, stroke: '#3a1d0a', strokeThickness: 8
      })
      .setOrigin(0.5);
    this.layer = this.add.container(0, 0);

    if (data.score !== undefined && qualifies(this.score)) {
      this.mode = 'entry';
      const last = getLastName().toUpperCase().slice(0, NAME_LENGTH);
      this.name = last.padEnd(NAME_LENGTH, ' ').split('');
      this.cursor = Math.min(last.length, NAME_LENGTH - 1);
    } else {
      this.mode = 'table';
    }

    this.input.keyboard!.on('keydown', this.onKey, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard!.off('keydown', this.onKey, this);
      this.removeNameInput();
    });
    if (this.mode === 'entry' && isTouchConsole()) this.createNameInput();
    // Pequeña espera: que el ENTER/A con el que llegaste no cuente aquí
    this.time.delayedCall(400, () => (this.ready = true));
    this.draw();
  }

  // ---------- entrada ----------

  private onKey(event: KeyboardEvent) {
    // Si se está escribiendo con el teclado del celular, el <input> se encarga
    if (this.nameInput && document.activeElement === this.nameInput) return;
    if (!this.ready || event.repeat) return;
    if (this.mode === 'table') {
      if (event.key === 'Enter' || event.key === 'Escape') this.leave();
      return;
    }
    const key = event.key;
    if (key === 'Enter') return this.confirm();
    if (key === 'Backspace') return this.erase();
    if (key === 'ArrowLeft') return this.moveCursor(-1);
    if (key === 'ArrowRight') return this.moveCursor(1);
    if (key === 'ArrowUp') return this.cycleChar(1);
    if (key === 'ArrowDown') return this.cycleChar(-1);
    // Escribir una letra: se pone donde está el cursor y avanza
    const ch = key.length === 1 ? key.toUpperCase() : '';
    if (ch && NAME_CHARS.includes(ch)) {
      this.name[this.cursor] = ch;
      this.moveCursor(1);
    }
  }

  update() {
    this.pad.update();
    if (!this.ready) return;
    if (this.mode === 'table') {
      if (this.pad.justPressed(PAD.A) || this.pad.justPressed(PAD.B) || this.pad.justPressed(PAD.START)) this.leave();
      return;
    }
    if (this.pad.justPressed('menu-up')) this.cycleChar(1);
    else if (this.pad.justPressed('menu-down')) this.cycleChar(-1);
    else if (this.pad.justPressed(PAD.LEFT)) this.moveCursor(-1);
    else if (this.pad.justPressed(PAD.RIGHT)) this.moveCursor(1);
    else if (this.pad.justPressed(PAD.B)) this.erase();
    else if (this.pad.justPressed(PAD.A) || this.pad.justPressed(PAD.START)) this.confirm();
  }

  private moveCursor(step: number) {
    this.cursor = Phaser.Math.Clamp(this.cursor + step, 0, NAME_LENGTH - 1);
    this.draw();
  }

  // Ruedita de letras (control o flechas ↑↓)
  private cycleChar(step: number) {
    const i = NAME_CHARS.indexOf(this.name[this.cursor]);
    this.name[this.cursor] = NAME_CHARS[Phaser.Math.Wrap(i + step, 0, NAME_CHARS.length)];
    this.draw();
  }

  // Borrar: si la casilla tiene letra la limpia; si está vacía, regresa y limpia la anterior
  private erase() {
    if (this.name[this.cursor] === ' ' && this.cursor > 0) this.cursor -= 1;
    this.name[this.cursor] = ' ';
    this.draw();
  }

  private confirm() {
    this.removeNameInput();
    const name = this.name.join('').trim() || '???';
    saveLastName(name === '???' ? '' : name);
    const entry: ScoreEntry = { name, score: this.score, level: this.level, date: new Date().toISOString() };
    this.highlight = addScore(entry);
    this.mode = 'table';
    this.ready = false;
    this.time.delayedCall(300, () => (this.ready = true));
    this.draw();
  }

  private leave() {
    this.ready = false;
    this.scene.start('MenuScene');
  }

  // ---------- teclado del celular (móvil) ----------
  // Phaser dibuja en un canvas y el canvas no puede abrir el teclado del celular.
  // Truco: un <input> HTML transparente justo encima de las 8 casillas. Al tocarlo,
  // Android abre su teclado; lo que escribes se copia a this.name y se redibuja.
  // Las posiciones van en % porque #game mide lo mismo que el juego (16:9).
  private createNameInput() {
    const host = document.getElementById('game');
    if (!host) return;
    const input = document.createElement('input');
    input.className = 'nombre-movil';
    input.type = 'text';
    input.maxLength = NAME_LENGTH;
    input.value = this.name.join('').trimEnd();
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.enterKeyHint = 'done';
    input.setAttribute('autocapitalize', 'characters');
    input.setAttribute('autocorrect', 'off');
    input.setAttribute('aria-label', THEME.texts.scores.enterName);

    input.addEventListener('input', () => {
      // Solo letras/caracteres permitidos, en mayúsculas, hasta 8
      const clean = input.value
        .toUpperCase()
        .split('')
        .filter((ch) => NAME_CHARS.includes(ch))
        .join('')
        .slice(0, NAME_LENGTH);
      if (input.value !== clean) input.value = clean;
      this.name = clean.padEnd(NAME_LENGTH, ' ').split('');
      this.cursor = Math.min(clean.length, NAME_LENGTH - 1);
      this.draw();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.confirm(); // "Listo" en el teclado del celular
      }
    });

    host.append(input);
    this.nameInput = input;
  }

  private removeNameInput() {
    if (!this.nameInput) return;
    this.nameInput.blur(); // cierra el teclado del celular
    this.nameInput.remove();
    this.nameInput = undefined;
  }

  // ---------- dibujo ----------
  // Se redibuja todo en cada cambio (como un render de React con el estado actual).

  private draw() {
    this.layer.removeAll(true);
    if (this.mode === 'entry') this.drawEntry();
    else this.drawTable();
  }

  private text(x: number, y: number, value: string, size: number, color: string, originX = 0.5) {
    const t = this.add
      .text(x, y, value, { fontFamily: FONT, fontSize: `${size}px`, color, stroke: '#000000', strokeThickness: 4 })
      .setOrigin(originX, 0.5);
    this.layer.add(t);
    return t;
  }

  private drawEntry() {
    const { width } = this.scale;
    const t = THEME.texts.scores;
    const c = THEME.colors;
    this.text(width / 2, 140, t.entered, 30, c.danger);
    this.text(width / 2, 190, `${THEME.texts.score}: ${String(this.score).padStart(6, '0')}`, 26, c.text);
    this.text(width / 2, 260, t.enterName, 22, c.soft);

    // 8 casillas, la del cursor resaltada y parpadeando
    const box = 52;
    const gap = 10;
    const startX = width / 2 - (NAME_LENGTH * box + (NAME_LENGTH - 1) * gap) / 2;
    for (let i = 0; i < NAME_LENGTH; i++) {
      const x = startX + i * (box + gap);
      const selected = i === this.cursor;
      const rect = this.add
        .rectangle(x, 300, box, box + 8, selected ? 0x3a2a10 : 0x000000, 0.8)
        .setOrigin(0, 0)
        .setStrokeStyle(3, selected ? 0xffd27a : 0x6b6b6b);
      this.layer.add(rect);
      if (selected) this.tweens.add({ targets: rect, alpha: 0.5, duration: 350, yoyo: true, repeat: -1 });
      this.text(x + box / 2, 300 + (box + 8) / 2, this.name[i] === ' ' ? '_' : this.name[i], 34, selected ? c.accent : c.text);
    }

    if (isTouchConsole()) {
      this.text(width / 2, 430, t.touchHelp, 18, c.accent);
      this.text(width / 2, 462, t.touchHelp2, 18, c.soft);
    } else {
      this.text(width / 2, 430, t.keyboardHelp, 18, c.soft);
      this.text(width / 2, 462, t.padHelp, 18, c.soft);
    }
  }

  private drawTable() {
    const { width } = this.scale;
    const t = THEME.texts.scores;
    const c = THEME.colors;
    const scores = getScores();

    if (scores.length === 0) {
      this.text(width / 2, 300, t.empty, 24, c.soft);
    }

    // Columnas: lugar · nombre · puntos · nivel
    const top = 118;
    const row = 40;
    const cols = { rank: width / 2 - 300, name: width / 2 - 220, score: width / 2 + 160, level: width / 2 + 300 };
    if (scores.length > 0) {
      this.text(cols.rank, top, '#', 18, c.soft, 0);
      this.text(cols.name, top, 'NOMBRE', 18, c.soft, 0);
      this.text(cols.score, top, 'PUNTOS', 18, c.soft, 1);
      this.text(cols.level, top, 'NIVEL', 18, c.soft, 1);
    }
    for (let i = 0; i < Math.min(scores.length, TOP_SIZE); i++) {
      const e = scores[i];
      const y = top + 38 + i * row;
      const mine = i === this.highlight;
      const color = mine ? c.accent : i === 0 ? '#ffe9a8' : c.text;
      const cells = [
        this.text(cols.rank, y, `${i + 1}.`, 24, color, 0),
        this.text(cols.name, y, e.name, 24, color, 0),
        this.text(cols.score, y, String(e.score).padStart(6, '0'), 24, color, 1),
        this.text(cols.level, y, String(e.level), 24, color, 1)
      ];
      if (mine) this.tweens.add({ targets: cells, alpha: 0.35, duration: 400, yoyo: true, repeat: -1 });
    }

    const back = this.text(width / 2, 600, t.back, 22, c.accent);
    this.tweens.add({ targets: back, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 });
  }
}
