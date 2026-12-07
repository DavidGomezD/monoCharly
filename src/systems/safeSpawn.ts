// Elegir dónde reaparece el jugador sin caerle encima a un enemigo.
// Función pura (sin Phaser): recibe puntos y devuelve un punto.
// Igual que una función de dominio en un service de Nest: fácil de probar aparte.

export interface Point {
  x: number;
  y: number;
}

// Distancia mínima (px) a un enemigo dañino para considerar seguro un punto
export const SAFE_DISTANCE = 160;

// preferred:  el punto ideal (playerStart del nivel)
// candidates: otros puntos posibles (sobre las plataformas)
// threats:    posiciones de los enemigos peligrosos
//
// 1. Si preferred está libre, se usa.
// 2. Si no, el candidato libre MÁS CERCANO a preferred.
// 3. Si ninguno está libre, el que quede más lejos de todos los enemigos.
export function pickSafeSpawn(
  preferred: Point,
  candidates: Point[],
  threats: Point[],
  safeDistance = SAFE_DISTANCE
): Point {
  const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
  const closestThreat = (p: Point) => Math.min(Infinity, ...threats.map((t) => dist(p, t)));

  const options = [preferred, ...candidates].sort((a, b) => dist(a, preferred) - dist(b, preferred));
  const safe = options.find((p) => closestThreat(p) >= safeDistance);
  if (safe) return safe;

  return options.reduce((best, p) => (closestThreat(p) > closestThreat(best) ? p : best));
}
