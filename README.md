# Tetris

Implementación del clásico **Tetris** en JavaScript vanilla, usando HTML5 Canvas y CSS. Sin dependencias externas, sin frameworks, sin proceso de build: solo abrir y jugar.

![Tech](https://img.shields.io/badge/HTML5-Canvas-orange)
![Tech](https://img.shields.io/badge/CSS3-blueviolet)
![Tech](https://img.shields.io/badge/JavaScript-Vanilla-yellow)

---

## Tabla de contenidos

- [Tetris](#tetris)
  - [Tabla de contenidos](#tabla-de-contenidos)
  - [Qué hace el proyecto](#qué-hace-el-proyecto)
  - [Cómo ejecutar el juego](#cómo-ejecutar-el-juego)
    - [Opción 1: abrir el archivo directamente](#opción-1-abrir-el-archivo-directamente)
    - [Opción 2: servidor local (recomendado)](#opción-2-servidor-local-recomendado)
  - [Controles](#controles)
  - [Récords](#récords)
  - [Cómo funciona](#cómo-funciona)
    - [1. `index.html`](#1-indexhtml)
    - [2. `style.css`](#2-stylecss)
    - [3. `skins.js`](#3-skinsjs)
    - [4. `game.js`](#4-gamejs)
    - [Flujo del juego](#flujo-del-juego)
  - [Tecnologías](#tecnologías)
  - [Estructura del proyecto](#estructura-del-proyecto)
  - [Personalización](#personalización)
  - [Triaje automático de issues](#triaje-automático-de-issues)
  - [Licencia](#licencia)

---

## Qué hace el proyecto

Es una versión jugable del Tetris clásico con todas las mecánicas que esperarías:

- Tablero de **10 × 20** celdas.
- Las **7 piezas estándar** (I, O, T, S, Z, J, L) con colores diferenciados.
- Una **pieza reto: la tuerca** (N), un bloque de 3 × 3 con un hueco circular en el centro. Al fijarse deja ese hueco cerrado en el tablero, así que la fila central de la tuerca no se puede completar hasta que se eliminen las de encima: piensa bien dónde colocarla.
- **Rotación** con _wall kicks_ básicos (pequeños desplazamientos para que la pieza pueda rotar pegada a la pared).
- **Soft drop** (bajada acelerada) y **hard drop** (caída instantánea).
- **Pieza fantasma** (_ghost piece_): muestra dónde aterrizará la pieza actual.
- **Vista previa** de la siguiente pieza.
- **Sistema de puntuación** clásico de Tetris (100 / 300 / 500 / 800 multiplicado por nivel).
- **Niveles** que aumentan cada 10 líneas y aceleran la caída.
- **Pantalla de inicio** con la tabla de récords y el botón **Jugar**.
- **Menú de pausa** (`P` o `Esc`) con **Reanudar**, **Reiniciar**, **Ver controles** y selector de **Nivel inicial** (1–10) para la próxima partida. Mientras está abierto no se procesa ningún control del juego.
- **Game Over** con opción de reinicio.
- **Tabla de récords local** (guardada en `localStorage`, ver [Récords](#récords)).
- **Tema claro/oscuro** con un interruptor en el panel lateral (oscuro por defecto; la elección se guarda en `localStorage`).
- **Skins** seleccionables en el panel lateral, que se aplican al instante (incluso en pausa o Game Over) y se guardan en `localStorage`:
  - **Retro** (por defecto): bloques cuadrados de colores planos.
  - **Neon**: bloques con resplandor sobre tablero negro (también en tema claro).
  - **Pastel**: colores suaves y bordes redondeados.
  - **Pixel art**: textura pixelada sobre cada bloque.

  La skin y el tema claro/oscuro son independientes y se combinan.

---

## Cómo ejecutar el juego

No hay nada que instalar ni compilar. Tienes dos opciones:

### Opción 1: abrir el archivo directamente

```bash
open index.html        # macOS
xdg-open index.html    # Linux
start index.html       # Windows
```

### Opción 2: servidor local (recomendado)

Cualquier servidor estático funciona. Algunos ejemplos:

```bash
# Con Python 3
python3 -m http.server 8000

# Con Node.js (npx)
npx serve .

# Con PHP
php -S localhost:8000
```

Después abre `http://localhost:8000` en el navegador.

---

## Controles

| Tecla     | Acción                            |
| --------- | --------------------------------- |
| `←` / `→` | Mover la pieza horizontalmente    |
| `↑` o `X` | Rotar la pieza en sentido horario |
| `↓`       | Soft drop (bajar más rápido)      |
| `Espacio` | Hard drop (caída instantánea)     |
| `P` o `Esc` | Abrir / cerrar el menú de pausa |

En el menú de pausa puedes usar el ratón, o moverte con `Tab` / `Shift` + `Tab` y activar la opción con `Enter` o `Espacio`.

Mientras escribes tu nombre en la tabla de récords, los atajos del juego quedan desactivados y `Enter` lo guarda.

---

## Récords

La pantalla de inicio y la de **Game Over** muestran:

- El **top 5** de puntuaciones con el nombre del jugador. Si tu puntuación entra en el top, la fila se resalta y puedes escribir tu nombre (máximo 12 caracteres). Si reinicias sin guardarlo, se guarda igualmente (como `Anónimo` si el campo está vacío). En caso de empate queda delante la puntuación más antigua.
- El **mejor combo**: máximo de piezas consecutivas que limpiaron al menos una línea en una partida. No afecta a la puntuación.
- Las **líneas máximas** conseguidas en una partida.
- El botón **Borrar récords**, que pide confirmación y elimina todo lo anterior.

Los datos se guardan en este navegador (clave `tetris-records`). Si `localStorage` no está disponible, los récords duran hasta cerrar la página.

---

## Cómo funciona

El juego se compone de cuatro archivos que cooperan:

### 1. `index.html`

Define la estructura visual:

- Un `<canvas id="board">` de **300 × 600** píxeles donde se renderiza el tablero.
- Un panel lateral con `SCORE`, `LINES`, `LEVEL`, vista de la siguiente pieza, interruptor de tema, selector de skin y la lista de controles.
- Un overlay para la pantalla de inicio, el menú de **PAUSA** y el estado **GAME OVER**, con la tabla de récords.

### 2. `style.css`

Aporta el aspecto visual con estética _dark / retro arcade_: fondo oscuro, tipografía monoespaciada para los marcadores y _backdrop blur_ en los overlays.

### 3. `skins.js`

Define las paletas de color y la función de dibujo de bloques de cada skin (`SKINS`). Se carga antes que `game.js`.

### 4. `game.js`

Contiene toda la lógica del juego. A grandes rasgos:

- **Modelo del tablero**: una matriz `ROWS × COLS` donde cada celda guarda `0` (vacía) o un índice de color (1–8) que identifica la pieza.
- **Piezas**: definidas como matrices cuadradas. Para rotar se calcula la transposición + reverso de filas (`rotateCW`).
- **Detección de colisiones** (`collide`): comprueba que ninguna celda de la pieza salga del tablero ni se solape con bloques ya fijados.
- **Wall kicks** (`tryRotate`): si la rotación choca, intenta desplazar la pieza ±1 y ±2 columnas antes de descartar el giro.
- **Game loop** (`loop`): basado en `requestAnimationFrame`, acumula el tiempo transcurrido y baja la pieza una fila cuando se supera `dropInterval`.
- **Limpieza de líneas** (`clearLines`): recorre el tablero de abajo hacia arriba; cada fila completa se elimina y se inserta una vacía en la cima.
- **Puntuación**: usa la tabla clásica `[0, 100, 300, 500, 800]` multiplicada por el nivel actual; el hard drop suma 2 puntos por celda recorrida y el soft drop 1 punto por fila.
- **Nivel y velocidad**: la partida arranca en el nivel inicial elegido en el menú de pausa (1 por defecto; no se conserva al recargar la página) y sube uno cada 10 líneas; la velocidad de caída se calcula como `max(100, 1000 − (level − 1) × 90)` milisegundos.
- **Ghost piece** (`ghostY`): proyecta la posición final de la pieza actual hacia abajo y la dibuja semitransparente (la opacidad depende de la skin).

### Flujo del juego

```
showStartScreen()                   → récords + botón Jugar
        ↓
init()
  ├─ createBoard()                  → matriz vacía
  ├─ next = randomPiece()
  ├─ spawn()                        → mueve next a current y genera nueva next
  └─ requestAnimationFrame(loop)
        ↓
   loop(timestamp)
     ├─ acumula dt
     ├─ si dt ≥ dropInterval → baja la pieza o llama a lockPiece()
     ├─ draw()  (grid + tablero + ghost + pieza actual)
     └─ requestAnimationFrame(loop)

   keydown → mover / rotar / soft-drop / hard-drop / pausa
```

Cuando una pieza recién generada ya colisiona al aparecer (`spawn`), se dispara `endGame()`, se actualizan los récords y se muestra el overlay de **Game Over**.

---

## Tecnologías

- **HTML5** — marcado y dos elementos `<canvas>` (tablero y vista previa).
- **CSS3** — _flexbox_, variables de color, `backdrop-filter` y `box-shadow`.
- **JavaScript (ES6+) vanilla** — `const`/`let`, _arrow functions_, _spread operator_, `Array.from`, _template literals_…
- **Canvas 2D API** — para todo el renderizado del juego.
- **`requestAnimationFrame`** — para el bucle de juego sincronizado con el navegador.

**Sin dependencias.** No hay `package.json`, ni bundler, ni transpilador.

---

## Estructura del proyecto

```
03-tetris/
├── index.html      # Estructura del DOM y canvas
├── style.css       # Estilos del juego (temas y skins con variables CSS)
├── skins.js        # Paletas y dibujo de bloques de cada skin
├── game.js         # Toda la lógica del Tetris (~600 líneas)
└── README.md
```

---

## Personalización

Algunos parámetros fáciles de tunear en `game.js` (las paletas están en `skins.js`):

| Constante      | Significado                              | Por defecto           |
| -------------- | ---------------------------------------- | --------------------- |
| `COLS`         | Columnas del tablero                     | `10`                  |
| `ROWS`         | Filas del tablero                        | `20`                  |
| `BLOCK`        | Tamaño en píxeles de cada celda          | `30`                  |
| `COLORS`       | Paleta de la skin Retro (`skins.js`)     | 8 colores             |
| `LINE_SCORES`  | Puntos por 1, 2, 3 o 4 líneas eliminadas | `[0,100,300,500,800]` |
| `MAX_START_LEVEL` | Nivel inicial máximo seleccionable    | `10`                  |
| `dropIntervalFor` | Velocidad de caída en ms según nivel  | `1000` en el nivel 1  |

> Si cambias `COLS`, `ROWS` o `BLOCK`, recuerda ajustar también `width` y `height` del `<canvas id="board">` en `index.html` para que coincida (`COLS × BLOCK` × `ROWS × BLOCK`).

---

## Triaje automático de issues

El workflow [`.github/workflows/claude-issue-triage.yml`](.github/workflows/claude-issue-triage.yml) analiza con Claude cada issue cuando **se crea** o cuando **se edita su título o descripción**:

1. Claude lee el issue y el código del repositorio (solo lectura).
2. Se asignan labels automáticamente:

   | Grupo     | Labels                                                                         |
   | --------- | ------------------------------------------------------------------------------ |
   | Tipo      | `bug`, `enhancement`, `documentation`, `question`                              |
   | Área      | `area:gameplay`, `area:controls`, `area:ui`, `area:rendering`, `area:ci`       |
   | Prioridad | `priority:high`, `priority:medium`, `priority:low`                             |
   | Otros     | `good first issue`, `duplicate`, `invalid`                                     |

3. Se publica un comentario **🔍 Diagnóstico automático (Claude)** con resumen, archivos y funciones afectados, causa probable, propuesta de solución, riesgos, cómo verificarlo, preguntas abiertas y complejidad estimada. Al editar el issue, ese mismo comentario se actualiza en lugar de crear uno nuevo.

Requiere el secret `CLAUDE_CODE_OAUTH_TOKEN` (el mismo que usan los demás workflows de Claude).

---

## Licencia

Proyecto de uso libre con fines educativos y de práctica.
