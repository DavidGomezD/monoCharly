# Práctica Phaser — Lecciones

## Cómo correrlo
```bash
npm install
npm run dev
```
Se abre en http://localhost:8080. Cada vez que guardas, se recarga solo.

---

## Lección 1 — Escena, físicas y controles ✅

**Archivos clave**
- `src/main.ts` → configuración del juego (tamaño, físicas, escenas).
- `src/scenes/GameScene.ts` → el nivel.

**Conceptos**
| Phaser | Equivalente en tu mundo web |
|---|---|
| `Phaser.Game` | La app montada en el `<div>` |
| `Scene` | Una "página" o ruta |
| `create()` | `useEffect(() => {...}, [])` |
| `update()` | Un loop que corre ~60 veces por segundo (no hay re-render: tú mueves las cosas) |
| `staticGroup` | Objetos fijos (plataformas) |
| `physics.add.sprite` | Objeto con velocidad y gravedad |
| `collider` | "Estas dos cosas chocan" |

**Ejercicios** (haz uno, guarda y prueba):
1. Cambia `debug: false` a `true` en `main.ts` y observa las cajas de colisión.
2. Ajusta `SPEED`, `JUMP_FORCE` y la gravedad hasta que el salto se sienta "bien". Esto es el *game feel*.
3. Agrega una plataforma nueva con `this.addPlatform(x, y, ancho)`.
4. Reto: haz que el jugador pueda saltar con la barra espaciadora además de la flecha arriba.
   Pista: `this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE)`.
5. ~~Reto: plataformas "atravesables" desde abajo~~ ✅ Ya implementado (ver lección 2.5).

---

## Lección 2 — Disparar nieve ✅

**Controles:** `Z` dispara hacia donde mira el personaje (puedes dejarla presionada).

**Conceptos**
- **Object pool** (`physics.add.group({ maxSize })`): los disparos no se crean y destruyen,
  se *reciclan*. `get()` da uno libre y `disableBody(true, true)` lo devuelve al pool.
  Es como reutilizar conexiones en un pool de base de datos en Nest.
- **Cooldown con `this.time.now`**: guardas *cuándo* puedes volver a disparar,
  en vez de usar `setTimeout` (en juegos se evita: no respeta pausas ni el loop).
- **Gravedad por objeto** (`setGravityY`): se suma a la del mundo. Con un valor negativo
  el disparo cae menos y hace un arco suave.
- **`setData` / `getData`**: guardar información propia en un objeto (aquí, cuándo nació).

**Ejercicios**
1. Cambia `MAX_SHOTS`, `SHOT_COOLDOWN` y `SHOT_LIFE`: ¿cómo cambia la sensación?
2. Haz que el disparo caiga más (pista: `setGravityY(-600)`).
3. Cambia a un disparo por pulsación usando `Phaser.Input.Keyboard.JustDown`.
4. Reto: que el disparo desaparezca al chocar con una plataforma.
   Pista: `this.physics.add.collider(this.shots, this.platforms, (shot) => ...)`.
5. Reto: mientras dispara, que el personaje no pueda caminar durante 100 ms (como en el arcade).

---

## Lección 2.5 — Plataformas atravesables ✅

En `addPlatform()` cada plataforma solo choca por arriba:
```ts
body.checkCollision.down = false;  // se atraviesa desde abajo
body.checkCollision.left = false;  // y por los lados
body.checkCollision.right = false;
```
**Cómo funciona:** Arcade Physics solo separa al jugador de la plataforma si viene
*cayendo* sobre su cara superior. Si saltas y no alcanzas a pasar completamente
por encima, vuelves a caer a través de ella: así se siente en el arcade.

**Ejercicios**
1. Activa `debug: true` y salta a través de las plataformas para ver las cajas.
2. Reto: bajar de una plataforma con `Abajo + Saltar`.
   Pista: guarda un "momento hasta el que ignoro plataformas" y usa el tercer
   parámetro de `collider` (*processCallback*), que si devuelve `false` cancela el choque:
   `this.physics.add.collider(this.player, this.platforms, undefined, () => this.time.now > this.dropUntil)`.
   (Ojo: así también ignorarías el piso; piensa cómo distinguirlo.)

---

## Lección 2.6 — Refactor: el jugador en su propia clase ✅

**Antes:** todo (nivel, movimiento, salto, disparo) vivía en `GameScene.ts`.
**Ahora:**
```
src/
  main.ts               → configuración del juego
  scenes/GameScene.ts   → arma el nivel y conecta las piezas
  objects/Player.ts     → todo lo que el jugador sabe hacer
```

**Conceptos**
- `Player extends Phaser.Physics.Arcade.Sprite`: el jugador *es* un sprite con físicas.
- `scene.add.existing(this)` + `scene.physics.add.existing(this)`: un objeto creado
  con `new` no aparece solo; hay que registrarlo para dibujarlo y darle física.
- `declare body: Phaser.Physics.Arcade.Body`: le dice a TypeScript que el body es dinámico.
- Las constantes del *game feel* ahora son `static readonly` en `Player`
  (`Player.SPEED`, `Player.MAX_SHOTS`...). Los ejercicios de la lección 2 se hacen ahí.
- `update()` dividido en métodos pequeños: `handleMovement`, `handleJump`,
  `handleShooting`, `cleanupShots`. Más fácil de leer y de cambiar.
- `shots` es público (`readonly`) porque la escena lo necesitará para detectar
  cuando una bola de nieve golpea a un enemigo.

**Ejercicio**
- Reto: crea `src/objects/` + una clase `Platform` o una función `createLevel()`
  en su propio archivo, para que `GameScene` quede aún más limpia.

---

## Lección 3 — Enemigos ✅  (rama `feature/enemigos`)

**Archivos:** `src/objects/Enemy.ts` (nuevo), cambios en `Player.ts` y `GameScene.ts`.

**Qué hace el enemigo** (`Enemy.update`):
1. Camina; si choca con una pared (`body.blocked.left/right`) se voltea.
2. En la orilla de una plataforma decide **una sola vez**: voltearse o dejarse caer.
   La orilla se detecta con un "sensor": `physics.overlapRect()` revisa si hay
   plataforma justo enfrente de sus pies.
3. Cada 1.5–3 s puede saltar; con las plataformas atravesables, sube de piso.
4. Si le pega una bola de nieve: destello azul y se queda quieto un instante (`hit()`).

**Qué hace el jugador nuevo** (`Player.hurt`):
- Al tocar un enemigo: vibra la cámara, regresa al punto de inicio y parpadea
  1.5 s siendo invulnerable (un **tween** anima el `alpha`).

**Conceptos**
| Concepto | Para qué |
|---|---|
| `group({ runChildUpdate: true })` | El grupo llama `update()` de cada enemigo solo |
| `collider` vs `overlap` | `collider` choca y separa; `overlap` solo avisa que se tocan |
| `overlap(a, b, callback)` | Reaccionar a un contacto (bola→enemigo, enemigo→jugador) |
| `physics.overlapRect` | "Sensor" para preguntar qué hay en una zona |
| `tweens.add` | Animar propiedades (alpha, posición, escala) en el tiempo |
| `cameras.main.shake` | Feedback visual barato y muy efectivo |

**Ejercicios**
1. Ajusta `Enemy.SPEED`, `JUMP_CHANCE` y `DROP_CHANCE` y observa cómo cambia la dificultad.
2. Agrega un cuarto enemigo en otra plataforma.
3. Activa `debug: true` y observa a los enemigos decidir en las orillas.
4. Reto: haz que los enemigos se volteen al chocar entre ellos.
   Pista: `this.physics.add.collider(this.enemies, this.enemies, ...)`.
5. Reto: un contador de vidas en pantalla que baje cada vez que te tocan.

**Git:** cuando funcione, haz commit en la rama y luego intégrala a `main`:
```bash
git add .
git commit -m "Lección 3: enemigos que patrullan, reciben disparos y dañan al jugador"
git switch main
git merge feature/enemigos
```

---

## Lecciones 4 y 5 — Congelar, patear y arrasar ✅

**Cómo se juega ahora**
1. Cada disparo cubre al enemigo de nieve: se pone más blanco y más lento.
   Con algo de nieve ya **no hace daño**.
2. Al 4º disparo se vuelve una **bola de nieve**. Si sigues disparándole, sigue congelada.
   Si la dejas ~5 s, tiembla y escapa.
3. **Tócala** y sale rodando en dirección contraria a ti.
4. La bola rueda, cae por las orillas, rebota en paredes y **elimina a los enemigos que toca**.
   Tras 4 rebotes se rompe.
5. Sin enemigos -> "¡NIVEL COMPLETADO!" y el nivel se reinicia.

**Concepto principal: máquina de estados** (`Enemy.state`)
```
walk --(4 disparos)--> frozen --(lo tocas)--> rolling --(rebotes/cae)--> dead
  ^                       |
  +------(se escapa)------+
```
`update()` solo hace un `switch` y delega en `updateWalk / updateFrozen / updateRolling`.
Cada estado tiene su propia lógica y es fácil agregar estados nuevos.
Es lo mismo que un reducer de React o un flujo de estados de un pedido en Nest.

**Otros conceptos**
- **Tint**: la textura del enemigo es blanca y se "pinta" con `setTint()`.
  `Color.Interpolate` mezcla rojo -> blanco según la nieve.
- **processCallback** en `overlap` (4º parámetro): filtra qué contactos cuentan.
- **Grupo contra sí mismo**: `overlap(this.enemies, this.enemies)` para bola vs enemigo.
- **`scene.restart()`**: vuelve a correr `create()`; por eso `levelDone` se reinicia ahí
  y las texturas se crean solo si no existen.

**Ejercicios**
1. Ajusta `MAX_SNOW`, `FROZEN_TIME`, `ROLL_SPEED` y `MAX_BOUNCES`.
2. Reto: puntaje. +10 por disparo que pega, +500 por enemigo arrollado,
   con el texto en pantalla.
3. Reto: si la bola arrolla a 2 o más enemigos, dar un bonus (como el arcade).
4. ~~Reto: en vez de patear al tocar, que el jugador la **empuje** caminando y la patee con `Z`.~~ ✅ Ya implementado (ver lección 7).

---

## Lección 6 — Menú, vidas, puntaje y Game Over ✅  (rama `feature/vidas-menu`)

**Flujo del juego**
```
MenuScene --ENTER--> GameScene --sin vidas--> GameOverScene --ENTER--> MenuScene
                       |   ^
                       +---+  nivel completado: NIVEL +1, se conservan vidas y puntos
```

**Archivos nuevos**
- `src/scenes/MenuScene.ts` → título, controles, récord y "Presiona ENTER".
- `src/scenes/GameOverScene.ts` → puntaje final y aviso de nuevo récord.
- `src/constants.ts` → vidas iniciales, puntos y claves compartidas.
- `src/utils/highScore.ts` → guarda el récord en `localStorage`.

**Puntos:** disparo que pega +10 · enemigo arrollado por bola +500 · bola que se rompe +100.
**Vidas:** 3. Un enemigo sin nieve te quita una. Con 0 vidas: todo se congela y Game Over.

**Conceptos**
| Concepto | Para qué | Equivalente web |
|---|---|---|
| `this.registry` | Datos globales entre escenas (puntos, vidas, nivel) | Context / store global |
| `registry.inc(key, n)` | Sumar a un valor guardado | `setState(prev => prev + n)` |
| `scene.start('X')` | Cambiar de escena | Navegar a otra ruta |
| `enemy.emit / enemy.on` | El enemigo avisa "me derrotaron" sin saber de puntajes | Eventos / callbacks de props |
| `physics.pause()` | Congelar el mundo | — |
| `keyboard.once('keydown-ENTER')` | Escuchar una tecla una sola vez | `addEventListener(..., { once: true })` |
| HUD | Textos fijos en pantalla | Un header fijo |

**Ejercicios**
1. Cambia `START_LIVES` y los valores de `POINTS` en `constants.ts`.
2. Reto: una vida extra cada 5,000 puntos.
3. Reto: pausa con `P` (pista: `this.physics.pause()` / `resume()` y un texto "PAUSA").
4. ~~Reto: que cada nivel tenga un enemigo más que el anterior (usa `REG.LEVEL`).~~ ✅ Ya implementado con niveles como datos (ver lección 7).

**Git**
```bash
git add .
git commit -m "Lección 6: menú, vidas, puntaje, récord y Game Over"
git switch main
git merge feature/vidas-menu   # trae también lo de feature/enemigos
```

---

## Lección 7 — Niveles como datos y BootScene ✅  (rama `feature/niveles`)

**Qué cambió**
1. **BootScene**: la primera escena. Crea todas las texturas una vez y pasa al menú.
   Aquí irán los `this.load.image(...)` / `this.load.audio(...)` cuando haya arte y sonido.
2. **Niveles como datos** (`src/levels.ts`): 4 niveles (3, 4, 5 y 6 enemigos).
   El nivel 1 es el diseño de siempre. Al pasar el 4 vuelves al 1 en la **vuelta 2**,
   con enemigos un 25% más rápidos por vuelta (máximo x2).
3. **GameScene adelgazó**: ahora solo orquesta. El nivel lo arma `LevelBuilder`
   y el HUD es la clase `Hud`.
4. **La bola congelada es sólida**: puedes **pararte encima** y **empujarla** caminando
   (se desliza lento). Para **patearla**, pégate a ella y presiona `Z`.
   Si le disparas desde lejos, se mantiene congelada.
5. **Reaparición segura**: al perder una vida apareces en `playerStart`, salvo que haya
   un enemigo a menos de 160 px. En ese caso apareces en el punto libre más cercano
   sobre alguna plataforma.

**Flujo**
```
BootScene --texturas listas--> MenuScene --ENTER--> GameScene --sin vidas--> GameOverScene
                                                      |  ^
                                                      +--+ nivel completado: LEVEL+1 → getLevel()
```

**Archivos**
```
src/
  main.ts                 → configuración (GRAVITY sale de constants.ts)
  constants.ts            → + GRAVITY
  levels.ts               → NUEVO: LevelData, LEVELS, getLevel(), findLevelProblems()
  scenes/
    BootScene.ts          → NUEVO: genera texturas, luego MenuScene
    MenuScene.ts
    GameScene.ts          → orquestador: crea piezas y define las reglas de choque
    GameOverScene.ts
  systems/
    LevelBuilder.ts       → NUEVO: LevelData → plataformas, enemigos y puntos de aparición
    safeSpawn.ts          → NUEVO: pickSafeSpawn() (función pura)
  ui/
    Hud.ts                → NUEVO: update(score, lives, level, lap)
  objects/
    Player.ts             → onKickAttempt; hurt(time, x, y)
    Enemy.ts              → speedMultiplier, push(), bola sólida (pushable = false)
  utils/highScore.ts
```

**Cómo se escribe un nivel** (unidades = **celdas de 32 px**; la pantalla mide 24 × 21)
```ts
{
  name: 'Mi nivel',
  platforms: [
    { x: 0, y: 20, width: 24 },   // piso: columna 0, fila 20, 24 de ancho
    { x: 3, y: 16, width: 18 }    // x = borde izquierdo, y = fila donde se pisa
  ],
  enemies: [{ x: 12, y: 16 }],    // x = centro, y = fila de la plataforma donde aparece
  playerStart: { x: 12, y: 20 }
}
```
Se eligieron celdas en vez de la resolución lógica 256×224 porque el diseño original
cae exacto en la cuadrícula de 32 px (en 256×224 el piso quedaría en y = 213.33).
**Regla del salto:** `v² / 2g = 560² / 2400 ≈ 130 px`, o sea **4 filas como máximo**
entre una plataforma y la de arriba. Además deben encimarse en horizontal o quedar a
2 columnas o menos. `findLevelProblems()` lo revisa al cargar el nivel, y si algo
falla avisa en la consola del navegador (F12).

**Conceptos**
| Concepto | Para qué | Equivalente web |
|---|---|---|
| Escena de *boot* | Preparar recursos antes de mostrar nada | `main.ts` de Nest / `<Suspense>` |
| Niveles como datos (`LevelData`) | Separar el contenido de la lógica | Array de objetos que renderizas con `.map()` / un seed |
| `LevelBuilder` | Convertir datos en objetos de Phaser | Factory / provider de Nest |
| `Hud` | Pintar datos que recibe; no decide nada | Componente de presentación |
| `onKickAttempt` | El jugador avisa y la escena decide | Callback prop: `<Player onKick={...} />` |
| `findLevelProblems`, `pickSafeSpawn` | Lógica pura, sin Phaser, fácil de probar | Validador de DTO / función de un service |
| `setPushable(false)` | Que el jugador choque con la bola sin moverla (el empuje lo controlamos nosotros) | — |
| `collider` con *processCallback* | Que la bola sea sólida solo cuando está `frozen` | Un guard que filtra |
| Multiplicador por constructor | Enemigos más rápidos sin tocar `Enemy.SPEED` | Pasar una prop en vez de editar una constante |

**¿Por qué las reglas de choque siguen en `GameScene`?** Cada regla toca el estado de
la partida (puntos, vidas, `gameOver`, cámara). Si las sacas a otro archivo, tendrías
que pasarle todo eso como parámetro (como el *prop drilling*). Por eso quedaron en
un solo método, `setupCollisions()`, que se lee como una lista de reglas.

**Ejercicios**
1. **Diseña tu propio nivel** en `levels.ts` y ponlo de primero en `LEVELS` para probarlo
   rápido. Rompe la regla a propósito (una plataforma 5 filas arriba) y revisa el aviso en la consola.
2. Cambia `LAP_SPEED_BONUS` y `Enemy.PUSH_SPEED`. ¿Qué tan rápido puede ir la vuelta 3 antes de que sea injusta?
3. Reto: agrega un `background` (color) opcional a `LevelData` y aplícalo con
   `this.cameras.main.setBackgroundColor(...)`.
4. Reto: patear también "al tocarla con impulso". Si el jugador cae sobre el costado de la
   bola o corre contra ella justo después de saltar, que salga rodando sin presionar `Z`.
   Pista: guarda `player.body.velocity` en el callback del collider.

**Git**
```bash
git add .
git commit -m "Lección 7: niveles como datos, BootScene, HUD y bola empujable"
git switch main
git merge feature/niveles
```

---

## Lección 8 — Cambio de tema: mono contra perros ✅  (rama `feature/tema-mono`)

El juego ahora se llama **MONO LODOSO**: un mono con banda roja lanza lodo a los
perros callejeros en un callejón de noche. **Las mecánicas no cambiaron**: los tiempos,
velocidades, puntos y la máquina de estados son los mismos. Cambió lo que se ve y cómo se nombra.

**Qué cambió**
1. **Pantalla panorámica**: la resolución lógica es 384x216 (16:9) y se dibuja a x3 = **1152x648**.
   Con `Scale.FIT` se adapta a la ventana sin deformarse.
2. **Niveles reajustados** a una cuadrícula de **48x27 celdas de 24 px** (8 px lógicos).
   Ahora caben 5 filas entre pisos (120 px; el salto llega a ~130 px).
3. **Nieve → lodo** en todo el código: `MAX_MUD`, `setMud`, `POINTS.MUD_HIT`, texturas `mud` y `mudball`.
   El estado `frozen` conserva su nombre porque describe la mecánica (el perro queda atrapado e inmóvil).
4. **`theme.ts`**: colores, razas de perro y todos los textos en un solo archivo.
5. **Figuras provisionales con más detalle** (`src/art/`): un mono con banda, tres razas de perro
   (terrier, bulldog y sabueso, una al azar por enemigo), una bola de lodo, plataformas de
   madera con viga de metal y el fondo del callejón generado una sola vez.
6. **Listo para arte real**: `src/assets.ts` es el manifest de recursos y `public/assets/README.md`
   explica qué archivo va en cada carpeta. Si un PNG no está, se usa la figura generada.
7. **HUD arcade**: `1UP`, `HIGH SCORE` (se actualiza en vivo si lo superas), `STAGE` y `LIVES`
   con caras de mono.

**Archivos**
```
index.html                 → #game ocupa toda la ventana (lo necesita Scale.FIT)
public/assets/
  README.md                → NUEVO: qué archivo va dónde, tamaños y animaciones
  sprites/ backgrounds/ tiles/ audio/
src/
  main.ts                  → scale: { mode: FIT, autoCenter: CENTER_BOTH }
  constants.ts             → resolución, PIXEL_SCALE, BODY (cajas de colisión), POINTS.MUD_HIT
  theme.ts                 → NUEVO: paleta, razas y textos
  assets.ts                → NUEVO: manifest (spritesheets, imágenes, animaciones)
  levels.ts                → cuadrícula 48x27 de 24 px
  art/
    placeholders.ts        → NUEVO: figuras con Graphics (solo las que falten)
    background.ts          → NUEVO: createBackground() del callejón
  scenes/
    BootScene.ts           → carga lo activado, crea animaciones, genera lo que falte
    MenuScene.ts           → título, elenco y fondo
    GameScene.ts           → fondo + textos del tema
    GameOverScene.ts
  objects/
    Player.ts              → textura 'monkey', animaciones por estado
    Enemy.ts               → raza al azar, lodo, animaciones mud1..3
    spriteUtils.ts         → NUEVO: fitBody(), playIfExists()
  systems/LevelBuilder.ts  → plataformas = TileSprite (se ve) + cuerpo invisible (choca)
  ui/
    Hud.ts                 → HUD arcade con props
    backdrop.ts            → NUEVO: fondo oscurecido para menú y Game Over
```

**Cómo funciona el manifest**
```
assets.ts  ──enabled: true──▶  BootScene.preload()  carga el PNG con la clave 'monkey'
     │                                │ (si falla: aviso en consola)
     └──enabled: false──┐             ▼
                        ▼     BootScene.create()  crea 'monkey-walk', 'monkey-jump'...
          placeholders.ts genera 'monkey' con Graphics (solo si la clave no existe)
                                      ▼
          Player usa la textura 'monkey' y llama playIfExists('monkey-walk'):
          con arte real se anima; sin arte, sigue la figura quieta
```

**Conceptos**
| Concepto | Para qué | Equivalente web |
|---|---|---|
| `theme.ts` | Colores y textos en un solo lugar; la lógica no los conoce | Theme de styled-components / Tailwind, archivo de i18n |
| Manifest de assets (`assets.ts`) | Declarar qué recursos existen y cómo se cargan | `package.json` de recursos / feature flags / `providers` de Nest |
| Figura de respaldo (*fallback*) | Si no hay PNG, usar una textura generada con la misma clave | `<img onError>` con placeholder, skeletons |
| `load.spritesheet` | Una imagen con muchos cuadros del mismo tamaño | CSS sprites (`background-position`) |
| `anims.create` / `anims.play` | Secuencias de cuadros con nombre (`monkey-walk`) | Keyframes de CSS: se definen una vez y se aplican por clase |
| `playIfExists` | Animar solo si hay arte real | Renderizado condicional `{exists && <Anim/>}` |
| `Scale.FIT` + `CENTER_BOTH` | Escalar sin deformar y centrar | `object-fit: contain` + flexbox centrado |
| `fitBody` (caja fija) | Que el arte nuevo no cambie cómo se juega | Separar estilos de la lógica del componente |
| `TileSprite` | Repetir un azulejo a lo ancho sin estirarlo | `background-repeat: repeat-x` |
| Textura generada una vez | El fondo no se redibuja cada frame | `useMemo` / caché |

**Ejercicios**
1. **Reemplaza el mono por un spritesheet real.** Dibuja (o consigue con licencia libre) una
   hoja de 10 cuadros de 48x48 siguiendo `public/assets/README.md`. Guárdala como
   `public/assets/sprites/monkey.png` y pon `enabled: true` en `src/assets.ts`.
   Revisa que `idle`, `walk`, `jump`, `throw` y `hurt` se vean en su momento.
2. Agrega una cuarta raza de perro en `theme.ts` (por ejemplo, un chihuahua) y su figura
   en `placeholders.ts`. ¿Qué otros archivos tuviste que tocar? (Idealmente, ninguno más.)
3. Haz un "tema de día": copia los colores de `theme.ts`, cambia el cielo y las ventanas,
   y alterna entre los dos con una constante.
4. Reto: *parallax*. Separa el fondo en dos texturas (cielo + edificios, y muro) y haz que
   los edificios se muevan un poco según la posición del jugador (`setScrollFactor` o
   moviendo su `x` en `update`).

**Git**
```bash
git add .
git commit -m "Lección 8: tema mono contra perros, pantalla panorámica y manifest de assets"
git switch main
git merge feature/tema-mono
```

---

## Lección 9 — "Juice": partículas y squash & stretch ✅  (rama `feature/juice`)

**Qué se ve ahora**
- Cada disparo que pega suelta una **salpicadura de lodo** hacia arriba que vuelve a caer.
- Cuando una bola se rompe (rebotó demasiado), **explota en lodo** y la cámara vibra.
- El mono se **estira al saltar** y se **aplasta al aterrizar** (más fuerte entre más alta la caída).

**Archivos**
- `src/systems/Effects.ts` (nuevo) → dos emisores de partículas: `splat()` y `burst()`.
- `src/art/placeholders.ts` → textura `mud-particle` (cuadrito blanco; el color va por tint).
- `src/scenes/GameScene.ts` → llama a los efectos al pegar un disparo y al romperse una bola.
- `src/objects/Player.ts` → squash & stretch.

**Conceptos**
| Concepto | Para qué | Equivalente web |
|---|---|---|
| `add.particles(x, y, textura, config)` | Crear un emisor de partículas | — |
| `emitting: false` + `explode(n, x, y)` | Ráfagas a demanda, no un chorro continuo | Disparar una animación CSS con una clase |
| Rangos `{ min, max }` | Cada partícula sale distinta: se ve orgánico | `Math.random()` en estilos |
| `tint: [colores]` | Un tono al azar por partícula | — |
| Escala **visual** separada de la física | Deformar el dibujo sin encoger la caja de colisión | Separar estado y render |
| Eventos `PRE_UPDATE` / `POST_UPDATE` | Engancharse a momentos exactos del frame | Ciclo de vida / middleware |
| `once(DESTROY)` + `events.off` | Limpiar listeners al destruirse | El *cleanup* de `useEffect` |
| `ease: 'Back.easeOut'` | Regresar con un pequeño rebote | `cubic-bezier` en CSS |

**¿Por qué no simplemente `setScale()` al aterrizar?**
En Arcade Physics la caja de colisión **sigue la escala del sprite**. Si el mono se aplasta,
su caja se encoge, sus pies se despegan del piso, cae, vuelve a "aterrizar"... y tiembla.
Por eso la escala se pone justo antes de dibujar (`POST_UPDATE`) y se quita antes de la física (`PRE_UPDATE`).

**Ejercicios**
1. Juega con `LAND_SQUASH`, `JUMP_STRETCH` y `SQUASH_TIME` en `Player.ts`. Exagera los valores para entenderlos y luego busca un punto sutil.
2. Cambia la cantidad de partículas en `splat()` y `burst()` y sus rangos de `speed` y `lifespan`.
3. Reto: un tercer efecto cuando la bola **arrolla** a un perro (pista: el evento `defeated` con `byBall = true`).
4. Reto: squash & stretch también para los perros al saltar y aterrizar (reutiliza la misma idea).

---

## Lección 10 — Arte real del mono ✅

**Qué cambió**
- `public/assets/sprites/monkey.png`: spritesheet de **10 cuadros de 72x64** en una fila.
- `public/assets/sprites/life-icon.png`: cara del mono (16x16) para las vidas del HUD.
- `src/assets.ts`: ambos activados (`enabled: true`) con sus animaciones.
- `docs/arte/monkey-hoja-original.jpg`: la hoja de diseño de donde se recortó todo.
  Está en `docs/` y no en `public/` para que **no se publique** con el juego.

**Cuadros de `monkey.png`**
| Cuadro | Pose | Animación |
|---|---|---|
| 0–3 | Caminar | `walk` (0 también es `idle`) |
| 4 | Agachado | libre (¿preparar el salto?) |
| 5 | En el aire, brazos arriba | `jump` |
| 6 | Agachado, ojos cerrados | `hurt` |
| 7–9 | Lanzar lodo | `throw` (3 cuadros a 15 fps = 200 ms) |

**Cómo se preparó la hoja** (lo que hace falta con cualquier arte nuevo)
1. **Recortar** cada pose y **quitar el fondo** (dejarlo transparente).
2. **Reducir** al tamaño del juego. Todas las poses a la **misma escala** para que el mono no cambie de tamaño.
3. **Alinear**: los pies tocando el borde de abajo y la cabeza siempre en el mismo punto horizontal.
   Si cada cuadro se centrara por su tamaño, el mono "brincaría" de lugar al animarse
   (la cola y el brazo estirado cambian el ancho de cada pose).
4. **Cuadrícula uniforme**: todos los cuadros del mismo tamaño, uno tras otro.

**Por qué no hizo falta tocar `Player.ts`**
- `fitBody()` coloca la caja de colisión (36x42) centrada y en la base del cuadro, mida lo que mida el dibujo.
- `updateAnimation()` ya elegía `idle / walk / jump / throw / hurt`; antes no había arte y no hacía nada.
- El squash & stretch funciona igual porque deforma el sprite completo.

Este es el beneficio de haber preparado el manifest en la lección 8: **cambiar arte = datos, no código**.

**Versión 2 del arte del mono** (`docs/arte/monkey-hoja-v2.jpg`)
- La imagen venía en recuadros con **líneas negras** (del mismo negro que el contorno del mono) y **sombras** bajo los pies.
  Las líneas no se pueden separar por color, así que se recortó **por dentro de cada recuadro** y ahí se quitó fondo y sombra.
- El generador dibujó roto el salto (solo una cabeza entre dos recuadros), así que el **cuadro 5 se tomó de la versión 1**.
  Se nota otro estilo (cabeza más grande, banda más brillante): es el próximo a reemplazar.
- Todo a la misma altura que antes (47 px caminando), así que el juego se siente igual.

**Versión 3 del arte del mono** (`docs/arte/monkey-hoja-v3.jpg`)
- Diseño nuevo con las **10 poses completas** (incluido el salto), sobre fondo negro.
- El pelaje en sombra era casi tan oscuro como el fondo: el fondo se quitó "inundando" desde los
  bordes, se rellenaron huecos chicos (pupilas) y se quitó la sombra gris bajo los pies.
- Se le agregó un **contorno oscuro de 1 px**, como el de los perros: sin él, el mono se perdía
  un poco contra los ladrillos.
- Mismo tamaño de cuadro y misma altura (47 px caminando): no hubo que cambiar código.

**🐛 Bug encontrado: "el mono no aparece"**
El mono sí aparecía, pero caía a través de todo el nivel y salía por abajo de la pantalla en el primer instante.
- Los niveles colocaban a cada personaje por su **centro**, una celda (24 px) arriba de la plataforma.
- Con la figura vieja (42 px de alto), los pies quedaban 3 px *arriba* del piso. ✅
- Con el sprite real (64 px), los pies quedaban 8 px *dentro* del piso. ❌
- Las plataformas solo chocan por **arriba**: si ya estás adentro, la física no te empuja hacia arriba, te deja pasar.

**Arreglo:** ahora los niveles indican dónde van los **pies** (`LevelBuilder.toPixels`) y cada personaje
calcula su centro según su propio tamaño con `placeOnFeet()` (en `spriteUtils.ts`).
Lección: cuando cambies el tamaño de un sprite, revisa todo lo que asumía el tamaño anterior.

**Ejercicios**
1. Activa `debug: true` y verifica que la caja de colisión quede sobre el cuerpo del mono.
2. Cambia el `frameRate` de `walk` (8, 12, 14) y encuentra el que mejor se sienta con `Player.SPEED`.
3. Reto: usa el cuadro 4 (agachado) por un instante **justo antes** de saltar o al aterrizar.
4. Reto: desactiva el `monkey` en `assets.ts` (`enabled: false`) y comprueba que vuelve la figura generada.

---

## Lección 11 — Arte real de los perros ✅  (rama `feature/arte-perros`)

**Qué cambió**
- `public/assets/sprites/dog-terrier.png`, `dog-chihuahua.png`, `dog-bulldog.png`: una hoja por raza,
  **9 cuadros de 52x44**. Recortadas de `docs/arte/perros-hoja-v3.jpg` (versión mejorada).
  Se probaron tres versiones del arte: la v1 (fondo gris), la v2 (con un **cuadriculado pintado** que imitaba
  transparencia: difícil de quitar porque el terrier también es blanco) y la v3 (**fondo morado liso**).
  La v3 quedó más limpia: un fondo de un color que no aparece en los personajes se separa sin errores.
  Consejo para generar arte: pide fondo liso de un color que no usen los personajes (o PNG con transparencia real).
- El **sabueso** se reemplazó por el **chihuahua** (en `theme.ts`, `assets.ts` y la figura provisional).
- `src/assets.ts`: nuevo orden de cuadros y animaciones `trapped` y `roll` por raza.
- `src/objects/Enemy.ts`: cada perro usa **su propia bola** (con su cara al quedar atrapado).

**Cuadros de cada hoja**
| Cuadro | Pose | Animación |
|---|---|---|
| 0–2 | Caminar | `walk` (0,1,2,1: ida y vuelta) · `defeated` (0) |
| 3 | Poco lodo | `mud1` |
| 4 | Mucho lodo | `mud2` y `mud3` |
| 5 | Atrapado en la bola (con su cara) | `trapped` |
| 6–8 | Bola rodando | `roll` |

**Decisiones al preparar el arte**
- **Perros a la escala del mono** (0.33): el bulldog se ve más grande que el chihuahua, como en el diseño.
- **Todas las bolas al mismo diámetro (38 px)**, aunque en el diseño la del bulldog es enorme:
  si no, la bola "encogería" en el instante de patearla (de `trapped` a `roll`).
- Se quitó el **polvo** pegado a las bolas rodando (el efecto de lodo ya lo hacen las partículas).
- Se **rellenaron huecos**: partes grises o blancas (el bulldog, las caras) se parecían al fondo
  gris de la hoja y quedaban transparentes.

**Cambios de código y por qué**
| Antes | Ahora | Por qué |
|---|---|---|
| `freeze()` ponía la textura `mudball` | Reproduce `trapped` de su raza (si no hay arte, `mudball`) | Cada raza tiene su bola |
| `updateRolling()` usaba `mudball-roll` | Primero `${raza}-roll`, luego el genérico, luego girar | Mismo patrón *fallback* |
| `defeat()` miraba la textura para saber si era bola | Mira si **estaba rodando** | Perro y bola ahora comparten hoja: la textura ya no distingue |

El último punto es la lección importante: **no uses un detalle visual (la textura) para decidir lógica**.
Funcionaba por casualidad; al cambiar el arte se rompió. El estado (`state`) es la fuente de verdad.

**🐛 Bug encontrado: "tengo que estar muy cerca para pegarles"**
Medido en el juego (perro quieto en el piso, disparando desde distintas distancias):

| Distancia | Antes (chihuahua / bulldog) | Después |
|---|---|---|
| 60 px | pega / falla | pega / pega |
| 90–240 px | falla / falla | pega / pega |

- El disparo salía de `this.y - 6`: 6 px arriba del **centro del dibujo** del mono.
- Con la figura vieja (42 px) eso era media altura de un perro. Con el sprite real (64 px)
  el centro subió y el lodo salía a la altura de la cabeza de los perros; como además sube
  un poco al salir, les pasaba por encima.
- **Arreglo:** el disparo sale desde la **caja de colisión**: `body.bottom - SHOT_HEIGHT` (18 px sobre los pies).

Es el mismo error que el del mono que caía a través del piso (lección 10): **calcular posiciones
de juego con medidas del dibujo**. El dibujo puede cambiar; la caja de colisión (`BODY`) no.
Regla práctica: para la lógica, usa `body`; el sprite solo para lo visual.

**Ejercicios**
1. Cambia el `frameRate` de `walk` y de `roll` en `assets.ts`.
2. Cambia `mud2` a `[3]` y compara cómo se lee el avance del lodo.
3. Reto: que cada raza tenga **otra velocidad** (chihuahua rápido, bulldog lento) agregando `speed` a `DogBreed` en `theme.ts`.
4. Reto: que la bola del bulldog sea un poco más grande ajustando `BODY` por raza.

---

## Lección 12 — Pausa y controles configurables ✅  (rama `feature/pausa-controles`)

**Cómo se usa**
- **P**, **ESC** o el botón **[ II PAUSA ]** del HUD pausan el juego y abren el menú de pausa.
- En la pausa: **↑ ↓** para elegir, **ENTER** para aceptar, **P / ESC** para continuar (también con el mouse).
- Para cambiar una tecla: elige la acción, ENTER, y presiona la tecla nueva (ESC cancela).
  Si esa tecla ya la usaba otra acción, **se intercambian**. P, ESC y ENTER están reservadas.
- Los controles se guardan en el navegador (`localStorage`) y el menú principal los muestra.

**Archivos**
- `src/input/controls.ts` (nuevo) → acciones, teclas por defecto, guardar/cargar, nombres legibles.
- `src/scenes/PauseScene.ts` (nuevo) → el menú de pausa, encima del juego.
- `Player.ts` → lee **acciones** (`this.keys.jump`) en vez de teclas fijas (`cursors.up`); `reloadControls()`.
- `GameScene.ts` → abre la pausa, recarga controles al volver y tiene su **reloj de juego**.
- `Hud.ts` → botón de pausa. `MenuScene.ts` → texto de controles dinámico. `main.ts` → registra la escena.

**🐛 El bug que había que evitar: el reloj que no se pausa**
`this.time.now` de Phaser es la hora del juego completo: **sigue avanzando aunque la escena esté pausada**.
Toda la lógica la usaba (bola atrapada 5 s, invulnerabilidad, lodo que se seca, cadencia de disparo).
Si pausabas 10 s, al volver la bola se escapaba de golpe porque "ya había pasado su tiempo".
**Arreglo:** `GameScene.gameTime`, un reloj propio que suma `delta` solo en `update()`. Al pausar, deja de sumar.
Por eso los enemigos ya no usan `runChildUpdate`: la escena les pasa ese reloj.
Comprobado: con 6.5 s en pausa, el reloj de juego no se movió y la bola siguió atrapada.

**Conceptos**
| Concepto | Para qué | Equivalente web |
|---|---|---|
| `scene.pause()` + `scene.launch('PauseScene')` | Congelar una escena y abrir otra encima | Un modal sobre la página |
| `scene.resume()` / evento `RESUME` | Volver y reaccionar al regreso | `onClose` del modal |
| Acciones en vez de teclas | Cambiar teclas sin tocar `Player` | Inyección de dependencias |
| Reloj propio con `delta` | Tiempo que respeta la pausa | — |
| `events.once(SHUTDOWN, ...)` para quitar listeners | Que no se acumulen al reiniciar | *cleanup* de `useEffect` |

**Ejercicios**
1. Cambia las teclas por defecto en `DEFAULT_BINDINGS` (por ejemplo, A / D / W / J).
2. Reto: que al pausar baje el volumen de la música (cuando haya sonido).
3. Reto: pausar automáticamente si la ventana pierde el foco (pista: `this.game.events.on('blur', ...)`).
4. Reto: soporte para control con `this.input.gamepad` usando las mismas acciones.

---

## Lección 13 — Sonido y música ✅  (rama `feature/sonido` y `feature/musica`)

**Efectos** (`src/systems/sfx.ts` → `playSfx(scene, 'sfx-...')`): salto, lanzar, golpe, rebote,
perder vida, perro arrollado y patada. Se declaran en `AUDIO` (assets.ts) con su volumen.
Si un archivo falta, el juego sigue en silencio para ese efecto.

**Música** (`src/systems/music.ts`):
- Suena en loop desde el menú principal y durante la partida; **no se reinicia** al empezar ni al pasar de nivel (usa el administrador
  de sonido global y no la vuelve a crear si ya suena).
- En pausa baja al 35% (*ducking*); en Game Over o al salir al menú se detiene.
- Se activa/desactiva en la pausa (**Música: SÍ/NO**) o con **M** en el menú principal. Se guarda en el navegador.

**Por qué OGG y no MP3 para el loop:** al convertir a MP3 se agregan ~26 ms de silencio
(13.714 s → 13.740 s) y al repetir se oye un saltito. El OGG conserva la duración exacta.

**Ejercicios**
1. Ajusta los volúmenes en `AUDIO` hasta que ningún efecto tape a los demás.
2. Reto: un control de volumen (no solo SÍ/NO) en la pausa.
3. Reto: otra canción para el menú que se cambie al empezar la partida.

---

## Lección 14 — Introducción animada (cinemática) ✅

**La historia:** Charly llega en su carrito azul con la música a todo volumen. El terrier le grita
"¡Bájale a tu desmadre!", Charly le contesta "No tengo su tiempo", llegan los otros perros y le
arrancan la defensa al carro. Charly se baja... **¡A PELEAR!** Se salta con ENTER, ESC, espacio o clic.

**Archivos**
- `src/scenes/IntroScene.ts` (nuevo): la cinemática. Menú → **IntroScene** → GameScene.
- `src/theme.ts`: los diálogos (`THEME.texts.intro`) y los colores del carro. Cambia los textos ahí.
- `src/art/placeholders.ts`: el carro, sus llantas y la defensa (figuras provisionales).
- `src/assets.ts`: `car`, `car-wheel` y `car-bumper` listos para arte real.
- `src/systems/music.ts`: `setMusicLevel()` para subir la música "a todo volumen".

**Conceptos**
| Concepto | Para qué | Equivalente web |
|---|---|---|
| `async/await` con `wait()` y `tween()` | Escribir la historia paso a paso, en orden | Encadenar llamadas a una API |
| `Promise.all([...])` | Varias animaciones al mismo tiempo (los 3 perros saltan) | Peticiones en paralelo |
| `Container` | Mover el carro con Charly, llantas y defensa juntos | Un `<div>` con hijos |
| Sacar un hijo del Container (`remove` + `add.existing`) | La defensa sale volando por su cuenta | Mover un nodo del DOM |
| Ventana transparente + Charly detrás | Ver al mono "dentro" del carro | `z-index` |
| Máquina de escribir | Los diálogos aparecen letra por letra | Un `setInterval` |

**Ejercicios**
1. Cambia los diálogos en `theme.ts` y la velocidad de la máquina de escribir (35 ms por letra).
2. Reto: que la introducción solo se vea la primera vez (pista: `localStorage`, como el récord).
3. Reto: que el carro aparezca de fondo, chueco y sin defensa, en el nivel 1.

---

## Próximas lecciones
- Sonido: efectos (lanzar lodo, patada, ladridos) y música, cargados desde el manifest en `BootScene`.
- Game feel: salto variable (soltar la tecla corta el salto), *coyote time*, *jump buffer*.
- Arte real: reemplazar las figuras por spritesheets siguiendo `public/assets/README.md`.
