# Arte y sonido del juego

Todo lo que está en `public/` se sirve tal cual: `public/assets/sprites/monkey.png`
se pide en el juego como `assets/sprites/monkey.png`.

Mientras un archivo no exista (o no esté activado), el juego usa una **figura
generada con código** que tiene la misma clave. Así puedes reemplazar el arte de
a una pieza a la vez sin romper nada.

## Cómo activar un archivo
1. Copia el PNG en su carpeta con **el nombre exacto** de la tabla.
2. En `src/assets.ts`, busca su clave y cambia `enabled: false` a `enabled: true`.
3. Si tu hoja tiene otro tamaño de cuadro u otro orden, ajusta `frameWidth`,
   `frameHeight` y los `frames` de cada animación.
4. Recarga. Si algo falla, la consola (F12) dice qué archivo no se pudo cargar
   y el juego sigue con la figura generada.

## Escala y tamaños
- El juego mide **384x216 px lógicos** y se dibuja a **x3 = 1152x648**.
  Los tamaños de abajo están en **px finales** (ya multiplicados por 3).
- Para que se vea "pixel art", dibuja a tamaño lógico (p. ej. 16x16) y exporta
  **escalado x3 sin suavizado** (nearest neighbor) → 48x48.
- La **caja de colisión** no depende del dibujo (`BODY` en `src/constants.ts`):
  mono 36x42, perro 34x34, bola 34x34. Se coloca centrada y apoyada en la
  base del cuadro, así que deja los pies tocando el borde de abajo.
- Todos los personajes miran a la **derecha**; el juego los voltea solo.

## sprites/
| Archivo | Clave | Cuadro | Animaciones (cuadros) |
|---|---|---|---|
| `monkey.png` ✅ | `monkey` | 72x64 | `idle` (0) · `walk` (0–3) · `jump` (5) · `throw` (7–9) · `hurt` (6) · cuadro 4 (agachado) libre |
| `dog-terrier.png` ✅ | `dog-terrier` | 52x44 | `walk` (0–2) · `mud1` (3) · `mud2`/`mud3` (4) · `trapped` (5) · `roll` (6–8) |
| `dog-chihuahua.png` ✅ | `dog-chihuahua` | 52x44 | igual que el terrier |
| `dog-bulldog.png` ✅ | `dog-bulldog` | 52x44 | igual que el terrier |
| `mudball.png` | `mudball` | 48x48 | `roll` (0–3) · bola genérica, solo para perros sin arte |
| `mud-shot.png` | `mud` | 14x14 | — (imagen fija: el disparo) |
| `life-icon.png` ✅ | `life-icon` | 16x16 | — (cara de mono para el HUD) |

Una hoja (*spritesheet*) son todos los cuadros del mismo tamaño en una
cuadrícula, numerados de izquierda a derecha y de arriba abajo, empezando en 0.

- `mud1`, `mud2` y `mud3` son las **etapas de lodo** (cada vez más cubierto).
  Si existen, el juego las muestra en vez de teñir al perro de café.
- `defeated` se ve mientras el perro sale volando al ser arrollado.

## backgrounds/
| Archivo | Clave | Tamaño |
|---|---|---|
| `alley.png` | `background` | 1152x648 (callejón de noche: cielo, edificios, muros, botes de basura) |

## tiles/
| Archivo | Clave | Tamaño |
|---|---|---|
| `platform.png` | `platform` | 24x24, se **repite** a lo ancho (madera arriba, viga de metal abajo) |

## audio/
Efectos de sonido. Se activan en `AUDIO` dentro de `src/assets.ts` (con su volumen).

| Archivo | Clave | Cuándo suena |
|---|---|---|
| `jump.wav` | `sfx-jump` | El mono salta |
| `throw.wav` | `sfx-throw` | El mono lanza lodo |
| `bounce.wav` | `sfx-bounce` | La bola rodando choca con una pared |
| `hit.wav` | `sfx-hit` | El lodo le pega a un perro |
| `hurt.wav` | `sfx-hurt` | Un perro toca al mono y pierde una vida |
| `defeat.wav` | `sfx-defeat` | Una bola rodando arrolla a un perro |
| `kick.wav` | `sfx-kick` | El mono patea la bola y sale rodando |
| `music-game.ogg` (+ `.mp3`) | `music-game` | Música de fondo de la partida, en loop |

La música debe durar compases completos para que el loop no tenga cortes
(8 compases a 140 BPM = 13.714 s). Exportarla en OGG: el MP3 agrega un silencio mínimo al inicio.

Para efectos retro: https://sfxr.me → ajustar el sonido → descargarlo como `.wav`.
Anota de dónde sale cada archivo y su licencia en `docs/creditos.md`.
