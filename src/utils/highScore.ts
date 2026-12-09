import { getScores } from './leaderboard';

// Guarda el récord en el navegador (localStorage).
// Va en try/catch porque en algunos contextos el storage no está disponible.
const KEY = 'practicaPhaser.highScore';

// El récord es el mayor entre el guardado aquí y el primer lugar del TOP 10
export function getHighScore(): number {
  let saved = 0;
  try {
    saved = Number(localStorage.getItem(KEY)) || 0;
  } catch {
    saved = 0;
  }
  return Math.max(saved, getScores()[0]?.score ?? 0);
}

// Devuelve true si es un nuevo récord
export function saveHighScore(score: number): boolean {
  if (score <= getHighScore()) return false;
  try {
    localStorage.setItem(KEY, String(score));
  } catch {
    // sin storage: el récord solo dura esta sesión
  }
  return true;
}
