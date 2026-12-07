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
4. Reto: en vez de patear al tocar, que el jugador la **empuje** caminando y la patee con `Z`.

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
4. Reto: que cada nivel tenga un enemigo más que el anterior (usa `REG.LEVEL`).

**Git**
```bash
git add .
git commit -m "Lección 6: menú, vidas, puntaje, récord y Game Over"
git switch main
git merge feature/vidas-menu   # trae también lo de feature/enemigos
```

---

## Próximas lecciones
- Varios niveles definidos como datos.
- Sprites y animaciones.
- Sonidos.
