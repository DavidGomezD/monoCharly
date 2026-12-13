import Phaser from 'phaser';

// CONTROLES CONFIGURABLES
// El jugador ya no pregunta "¿está presionada la flecha izquierda?", sino
// "¿está presionada la tecla de la ACCIÓN izquierda?". Qué tecla es cada acción
// lo decide esta configuración, que el jugador puede cambiar en la pausa.
// Es como separar la interfaz de la implementación (un provider de Nest):
// Player depende de "acciones", no de teclas concretas.
//
// La configuración se guarda en localStorage (como el récord): sobrevive al recargar.

// Los consumibles ya no tienen tecla: se activan solos al recogerlos (ver PowerUps).
export type Action = 'left' | 'right' | 'jump' | 'shoot';

export const ACTIONS: { id: Action; label: string }[] = [
  { id: 'left', label: 'Izquierda' },
  { id: 'right', label: 'Derecha' },
  { id: 'jump', label: 'Saltar' },
  { id: 'shoot', label: 'Lanzar lodo / patear' }
];

const K = Phaser.Input.Keyboard.KeyCodes;

export const DEFAULT_BINDINGS: Record<Action, number> = {
  left: K.LEFT,
  right: K.RIGHT,
  jump: K.UP,
  shoot: K.SPACE   // lanzar lodo / patear (antes Z)
};

// Pausa: fijas, no configurables (así nunca te quedas sin poder abrir el menú)
export const PAUSE_KEYS: number[] = [K.P, K.ESC];
// Reservadas para menús: no se pueden asignar a una acción
export const RESERVED_KEYS: number[] = [K.P, K.ESC, K.ENTER];

// v2: al cambiar el disparo por defecto a ESPACIO, la configuración guardada
// anterior (con Z) se ignora una vez y todos arrancan con los nuevos controles.
const STORAGE_KEY = 'practicaPhaser.controls.v2';

export function getBindings(): Record<Action, number> {
  const bindings = { ...DEFAULT_BINDINGS };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Record<Action, unknown>>;
    for (const { id } of ACTIONS) {
      const code = saved[id];
      // Solo se acepta un número válido que no sea una tecla reservada
      if (typeof code === 'number' && !RESERVED_KEYS.includes(code)) bindings[id] = code;
    }
  } catch {
    // sin storage o dato corrupto: controles por defecto
  }
  return bindings;
}

function save(bindings: Record<Action, number>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bindings));
  } catch {
    // sin storage: el cambio solo dura esta sesión
  }
}

// Asigna una tecla a una acción. Si esa tecla ya la usaba OTRA acción,
// se intercambian (así nunca quedan dos acciones con la misma tecla).
// Devuelve la acción con la que se intercambió, o null.
export function setBinding(action: Action, keyCode: number): Action | null {
  const bindings = getBindings();
  const other = ACTIONS.find((a) => a.id !== action && bindings[a.id] === keyCode)?.id ?? null;
  if (other) bindings[other] = bindings[action];
  bindings[action] = keyCode;
  save(bindings);
  return other;
}

export function resetBindings() {
  save({ ...DEFAULT_BINDINGS });
}

// Crea los objetos Key de Phaser para cada acción, con la configuración actual
export function createActionKeys(keyboard: Phaser.Input.Keyboard.KeyboardPlugin) {
  const bindings = getBindings();
  const keys = {} as Record<Action, Phaser.Input.Keyboard.Key>;
  for (const { id } of ACTIONS) keys[id] = keyboard.addKey(bindings[id]);
  return keys;
}

// Nombre legible de una tecla: 37 -> '←', 32 -> 'ESPACIO', 65 -> 'A'
const SPECIAL: Record<string, string> = {
  LEFT: '←', RIGHT: '→', UP: '↑', DOWN: '↓',
  SPACE: 'ESPACIO', SHIFT: 'SHIFT', CTRL: 'CTRL', ALT: 'ALT',
  BACKSPACE: 'BORRAR', TAB: 'TAB', ENTER: 'ENTER', ESC: 'ESC'
};
export function keyName(code: number): string {
  const name = Object.keys(K).find((n) => (K as unknown as Record<string, number>)[n] === code);
  if (!name) return `#${code}`;
  return SPECIAL[name] ?? name.replace(/_/g, ' ');
}

// Texto corto para el menú principal
export function controlsSummary(): string {
  const b = getBindings();
  return `${keyName(b.left)} ${keyName(b.right)}: mover   ${keyName(b.jump)}: saltar   ` +
    `${keyName(b.shoot)}: lanzar lodo / patear   P: pausa\n` +
    'Los consumibles se activan solos · el pescado te salva de un golpe';
}
