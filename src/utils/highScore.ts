// Guarda el récord en el navegador (localStorage).
// Va en try/catch porque en algunos contextos el storage no está disponible.
const KEY = 'practicaPhaser.highScore';

export function getHighScore(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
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
