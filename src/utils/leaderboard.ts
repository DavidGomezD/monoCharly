// TOP 10 de puntuaciones, guardado en el navegador (localStorage), como el récord.
// Ojo: es LOCAL: cada computadora/navegador tiene su propia tabla.
// (Una tabla mundial necesitaría un servidor: algo como un endpoint en Nest + base de datos.)

export interface ScoreEntry {
  name: string;
  score: number;
  level: number;   // hasta qué nivel llegó
  date: string;    // ISO, por si un día quieres mostrarla
}

export const TOP_SIZE = 10;
export const NAME_LENGTH = 8;
// Letras que se pueden elegir con el control (con el teclado se escriben directo)
export const NAME_CHARS = ' ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-';

const KEY = 'practicaPhaser.scores';
const LAST_NAME_KEY = 'practicaPhaser.lastName';

export function getScores(): ScoreEntry[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? '[]') as ScoreEntry[];
    return Array.isArray(data) ? data.filter((e) => typeof e.score === 'number').slice(0, TOP_SIZE) : [];
  } catch {
    return [];
  }
}

// ¿Este puntaje entra en la tabla?
export function qualifies(score: number): boolean {
  if (score <= 0) return false;
  const scores = getScores();
  return scores.length < TOP_SIZE || score > scores[scores.length - 1].score;
}

// Agrega y devuelve en qué lugar quedó (0 = primero), o -1 si no entró
export function addScore(entry: ScoreEntry): number {
  const scores = getScores();
  scores.push(entry);
  // Con empate, el más antiguo queda arriba (sort es estable)
  scores.sort((a, b) => b.score - a.score);
  const top = scores.slice(0, TOP_SIZE);
  try {
    localStorage.setItem(KEY, JSON.stringify(top));
  } catch {
    // sin storage: la tabla solo dura esta sesión
  }
  return top.indexOf(entry);
}

// Recordar el último nombre para no escribirlo cada vez
export function getLastName(): string {
  try {
    return localStorage.getItem(LAST_NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveLastName(name: string) {
  try {
    localStorage.setItem(LAST_NAME_KEY, name);
  } catch {
    // sin storage
  }
}
