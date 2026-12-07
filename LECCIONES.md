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

## Próximas lecciones
- **Lección 3:** enemigo que patrulla y cambia de dirección.
- **Lección 4:** congelar al enemigo por etapas (máquina de estados).
- **Lección 5:** empujar la bola de nieve y que arrase con otros enemigos.
