import type Phaser from 'phaser';
import { Capacitor } from '@capacitor/core';
import { REG } from '../constants';
import './console.css';

// CONSOLA TÁCTIL (versión móvil)
// En celular/tableta el juego se dibuja DENTRO de una consola portátil moderna hecha
// con HTML y CSS: pantalla grande al centro y dos "mandos" a los lados.
//   Izquierdo: stick (moverse / menús) y − (SELECT: top 10)
//   Derecho:   A (saltar), B (lodo), 3 consumibles y + (START: pausa)
//
// ¿Por qué HTML y no botones de Phaser? Porque así los botones viven FUERA del
// canvas: no tapan el juego, no hay que tocar ninguna escena y el CSS hace el
// trabajo pesado (degradados, sombras, tamaños que se adaptan a la pantalla).
// Es como poner un componente de React "envolviendo" al canvas.
//
// Los botones no saben de reglas del juego: solo publican qué está presionado.
// InputSource (para jugar) y PadButtons (para menús) leen de aquí, igual que leen
// del teclado o del control. Por eso los menús, la pausa y el top 10 funcionan
// solos con la consola.

export type TouchButton =
  | 'up' | 'down' | 'left' | 'right'   // stick (funciona como cruceta digital)
  | 'a' | 'b'                          // saltar / lodo
  | 'start' | 'select'                 // pausa / top 10
  | 'soda' | 'fish' | 'gum';           // consumibles

// ---------- ¿Se usa la consola? ----------
// - En la APK (Capacitor) siempre.
// - En el navegador, si la pantalla es táctil y no hay mouse.
// - Para probar en la laptop: http://localhost:8080/?consola
// - Para forzar la versión de escritorio: ?escritorio
let enabled: boolean | null = null;
export function isTouchConsole(): boolean {
  if (enabled !== null) return enabled;
  const query = new URLSearchParams(window.location.search);
  if (query.has('escritorio')) enabled = false;
  else if (query.has('consola')) enabled = true;
  else if (Capacitor.isNativePlatform()) enabled = true;
  else enabled = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(any-pointer: fine)').matches;
  return enabled;
}

// ---------- Estado de los botones ----------
let pressed = new Set<TouchButton>();

// Un toque muy rápido (menos de 1 cuadro de animación) podía perderse: el juego lee
// los botones una vez por cuadro (~16 ms) y si el dedo bajaba y subía entre dos
// lecturas, nunca se enteraba. Por eso cada botón se reporta presionado al menos
// MIN_HOLD ms, aunque lo sueltes antes.
const MIN_HOLD = 80;
const downAt = new Map<TouchButton, number>();

export function touchDown(button: TouchButton): boolean {
  return pressed.has(button);
}

// ---------- Armar la consola ----------
// Mueve el <div id="game"> a la pantalla de la consola. Phaser se monta después
// en ese div y Scale.FIT lo ajusta al marco (no hay que cambiar la resolución).
export function mountTouchConsole() {
  document.body.classList.add('consola-activa');
  const root = document.createElement('div');
  root.className = 'consola';
  root.innerHTML = `
    <div class="mando mando-izq">
      <button class="mini" data-btn="select" aria-label="Select: top 10"><span>−</span><small>TOP 10</small></button>
      <div class="stick" data-btn="dpad" aria-label="Stick">
        <span class="stick-base"></span>
        <span class="stick-perilla"></span>
      </div>
    </div>

    <div class="centro">
      <div class="marco"></div>
    </div>

    <div class="mando mando-der">
      <button class="mini" data-btn="start" aria-label="Start: pausa"><span>+</span><small>PAUSA</small></button>
      <!-- En columna: B arriba (lodo), A al CENTRO (saltar) y los consumibles abajo -->
      <button class="boton-redondo b" data-btn="b"><span>B</span><small>LODO</small></button>
      <button class="boton-redondo a" data-btn="a"><span>A</span><small>SALTAR</small></button>
      <div class="consumibles">
        ${item('soda', 'item-soda', 'Refresco')}
        ${item('fish', 'item-fish', 'Pescado')}
        ${item('gum', 'item-gum', 'Chicle')}
      </div>
    </div>

    <div class="girar">Gira tu dispositivo 🔄</div>
  `;
  document.body.prepend(root);

  // El div del juego va dentro de la pantalla
  const game = document.getElementById('game')!;
  root.querySelector('.marco')!.prepend(game);

  listenPointers(root);
}

function item(id: TouchButton, sprite: string, label: string) {
  return `
    <button class="consumible vacio" data-btn="${id}" aria-label="${label}">
      <img src="assets/sprites/${sprite}.png" alt="" draggable="false" />
      <b class="contador">0</b>
    </button>`;
}

// Contadores de consumibles: escucha el registry del juego (REG.ITEMS),
// el mismo "store" que usa PowerUps. Así el botón se apaga si no tienes ese consumible.
export function connectTouchConsole(game: Phaser.Game) {
  const refresh = (_parent: unknown, key: string, value: unknown) => {
    if (key !== REG.ITEMS) return;
    const inv = (value ?? {}) as Partial<Record<'soda' | 'fish' | 'gum', number>>;
    for (const id of ['soda', 'fish', 'gum'] as const) {
      const button = document.querySelector<HTMLElement>(`.consumible[data-btn="${id}"]`);
      if (!button) continue;
      const count = inv[id] ?? 0;
      button.querySelector('.contador')!.textContent = String(count);
      button.classList.toggle('vacio', count <= 0);
    }
  };
  game.registry.events.on('setdata', refresh);
  game.registry.events.on('changedata', refresh);
}

// ---------- Multitouch ----------
// Se guarda dónde está cada dedo (pointerId -> posición) y en cada movimiento se
// recalcula qué botones hay debajo. Así puedes:
//   - tener el stick y A presionados a la vez (correr y saltar),
//   - deslizar el pulgar de B a A sin levantarlo,
//   - girar el pulgar sobre el stick para cambiar de dirección.
interface Finger { x: number; y: number; startedOn: string }
const fingers = new Map<number, Finger>();

function listenPointers(root: HTMLElement) {
  const buttonAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest('[data-btn]') as HTMLElement | null) ?? null;

  root.addEventListener('pointerdown', (e) => {
    const target = (e.target as Element).closest('[data-btn]') as HTMLElement | null;
    if (!target) return; // un toque en la pantalla del juego lo atiende Phaser
    e.preventDefault();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, startedOn: target.dataset.btn! });
    recompute(buttonAt);
  });

  window.addEventListener('pointermove', (e) => {
    const finger = fingers.get(e.pointerId);
    if (!finger) return;
    finger.x = e.clientX;
    finger.y = e.clientY;
    recompute(buttonAt);
  });

  const release = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    recompute(buttonAt);
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  // Si la app pasa a segundo plano con un dedo puesto, que no se quede "pegado"
  window.addEventListener('blur', () => { fingers.clear(); recompute(buttonAt); });

  // Sin menú contextual al dejar presionado
  root.addEventListener('contextmenu', (e) => e.preventDefault());
}

function recompute(buttonAt: (x: number, y: number) => HTMLElement | null) {
  const next = new Set<TouchButton>();
  const dpad = document.querySelector<HTMLElement>('[data-btn="dpad"]')!;
  let stick = { x: 0, y: 0 }; // hacia dónde se dibuja la perilla

  for (const finger of fingers.values()) {
    // Si el dedo empezó en el stick, manda el stick aunque se salga un poco
    if (finger.startedOn === 'dpad') {
      for (const dir of dpadDirections(dpad, finger.x, finger.y)) next.add(dir);
      stick = stickOffset(dpad, finger.x, finger.y);
      continue;
    }
    const el = buttonAt(finger.x, finger.y);
    const id = el?.dataset.btn;
    if (id && id !== 'dpad') next.add(id as TouchButton);
  }

  // Toques rápidos: lo que se soltó demasiado pronto sigue "presionado" un ratito
  const now = performance.now();
  for (const b of next) if (!pressed.has(b)) downAt.set(b, now);
  for (const b of pressed) {
    if (next.has(b)) continue;
    const held = now - (downAt.get(b) ?? 0);
    if (held < MIN_HOLD) {
      next.add(b);
      setTimeout(() => recompute(buttonAt), MIN_HOLD - held + 1);
    } else {
      downAt.delete(b);
    }
  }

  // Vibración cortita al presionar un botón nuevo (si el dispositivo la permite)
  for (const b of next) if (!pressed.has(b)) { vibrate(); break; }

  pressed = next;
  paint(dpad, stick);
}

// La perilla sigue al dedo, pero sin salirse de la base (máximo 1 = el borde)
function stickOffset(dpad: HTMLElement, x: number, y: number) {
  const r = dpad.getBoundingClientRect();
  const radius = r.width / 2;
  let dx = (x - (r.left + radius)) / radius;
  let dy = (y - (r.top + r.height / 2)) / radius;
  const len = Math.hypot(dx, dy);
  if (len > 1) { dx /= len; dy /= len; }
  return { x: dx, y: dy };
}

// Dirección según dónde está el dedo respecto al centro del stick.
// El juego recibe direcciones digitales (como una cruceta), no un valor analógico.
// Zona muerta en el centro; las diagonales cuentan (↙ = izquierda + abajo).
function dpadDirections(dpad: HTMLElement, x: number, y: number): TouchButton[] {
  const r = dpad.getBoundingClientRect();
  const radius = r.width / 2;
  const dx = (x - (r.left + radius)) / radius;
  const dy = (y - (r.top + r.height / 2)) / radius;
  const dead = 0.2;
  if (Math.hypot(dx, dy) < dead) return [];
  const dirs: TouchButton[] = [];
  // Una dirección "cuenta" si domina; la otra solo si el dedo va bien en diagonal
  if (Math.abs(dx) >= Math.abs(dy) * 0.5) dirs.push(dx < 0 ? 'left' : 'right');
  if (Math.abs(dy) >= Math.abs(dx) * 0.5) dirs.push(dy < 0 ? 'up' : 'down');
  return dirs;
}

// Estado visual: clase .on en los botones presionados y la perilla del stick se mueve
function paint(dpad: HTMLElement, stick: { x: number; y: number }) {
  dpad.style.setProperty('--sx', stick.x.toFixed(3));
  dpad.style.setProperty('--sy', stick.y.toFixed(3));
  dpad.classList.toggle('activo', stick.x !== 0 || stick.y !== 0);
  document.querySelectorAll<HTMLElement>('.consola [data-btn]').forEach((el) => {
    const id = el.dataset.btn as TouchButton | 'dpad';
    if (id !== 'dpad') el.classList.toggle('on', pressed.has(id));
  });
  for (const dir of ['up', 'down', 'left', 'right'] as const) dpad.classList.toggle(`on-${dir}`, pressed.has(dir));
}

function vibrate() {
  try {
    navigator.vibrate?.(8);
  } catch {
    // sin vibración: no pasa nada
  }
}
