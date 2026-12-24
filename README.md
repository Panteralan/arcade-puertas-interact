# Puertas e Interact para MakeCode Arcade

Extensión para hacer juegos de aventura en MakeCode Arcade:

- **Puertas**: conecta tilemaps entre sí (entrar y salir de una casa, una cueva, una tienda…) sin llenar el juego de eventos "al tocar tile".
- **Interact**: al presionar A, el jugador interactúa con el sprite más cercano hacia donde mira (hablar con un NPC, abrir un cofre, leer un cartel), y cada tipo de sprite tiene su propio evento.

## Usar como extensión

1. Abrí [https://arcade.makecode.com/](https://arcade.makecode.com/) y creá un **Nuevo proyecto**.
2. En el menú del engranaje, elegí **Extensiones**.
3. Pegá la URL de este repositorio y elegí la extensión.

## Ejemplo

```ts
// Conectar la puerta del pueblo (columna 5, fila 4) con la entrada de la casa (columna 3, fila 6)
puertas.conectar(tilemap`pueblo`, 5, 4, tilemap`casa`, 3, 6, puertas.Tipo.IdaYVuelta)
puertas.usarCon(jugador)

// Crear el NPC cada vez que se entra a la casa
puertas.alEntrarA(tilemap`casa`, function () {
    const npc = sprites.create(img`...`, SpriteKind.NPC)
    tiles.placeOnTile(npc, tiles.getTileLocation(3, 2))
})
// Y borrarlo al salir
puertas.limpiarAlCruzar(SpriteKind.NPC)

// Interactuar con A
interact.activarConBotonA(jugador)
interact.alInteractuar(SpriteKind.NPC, function (jugador, npc) {
    npc.sayText("¡Hola!", 2000)
})
```

## Varias casas en un solo bloque

```ts
// Un pueblo con 3 casas, cada una lleva a un tilemap distinto
puertas.conectarVarias(tilemap`pueblo`,
    12, 4, tilemap`casaAna`, 7, 15, puertas.Tipo.IdaYVuelta,
    24, 13, tilemap`casaLeo`, 3, 9, puertas.Tipo.IdaYVuelta,
    32, 33, tilemap`cueva`, 2, 2, puertas.Tipo.SoloIda)

// Y desde la casa de Leo se sigue a un sótano
puertas.conectarVarias(tilemap`casaLeo`, 6, 2, tilemap`sotano`, 1, 1, puertas.Tipo.IdaYVuelta)
```

En bloques, el bloque trae una lista con una puerta: el **+** de la lista agrega otra (con su propio destino) y el **−** quita la última.

## Cada lugar guarda lo que pasa adentro

```ts
puertas.recordarSpritesDeCadaLugar(true)
puertas.viajaConElJugador(perro)
puertas.alEntrarA(tilemap`casa`, function () {
    if (puertas.primeraVezEn(tilemap`casa`)) {
        // los personajes de la casa se crean una sola vez
        let guardia = sprites.create(img`...`, SpriteKind.Enemy)
    }
})
```

Al salir de la casa, el guardia se guarda; al volver, está donde lo dejaste. Si lo venciste, no vuelve.

## Pasar a otro mundo

Cuando el jugador termina un mundo y pasa al siguiente, se pueden borrar las puertas del mundo anterior para liberar memoria (sobre todo en consolas físicas):

```ts
puertas.alEntrarA(tilemap`mundo2`, function () {
    puertas.borrarTodas()
    clones.olvidarOtrosMapas()   // si usás Clones
    puertas.conectarVarias(tilemap`mundo2`,
        5, 5, tilemap`castillo`, 2, 9, puertas.Tipo.IdaYVuelta)
})
```

## Bloques

### Puertas
| Bloque | Qué hace |
|---|---|
| conectar puerta en *mapa* columna fila con *mapa* columna fila *ida y vuelta / solo ida* | Crea una puerta. En "ida y vuelta", el lugar de llegada también sirve para volver. |
| conectar puertas en *mapa* *lista de puertas* | Varias puertas de un mismo mapa en un solo bloque. Es una lista: cada **+** agrega una puerta, cada **−** quita la última. |
| usar puertas con *sprite* | El sprite que cruza las puertas (el jugador). |
| usar las puertas *al pisarlas / con el botón arriba / con el botón A* | Cómo se entra a las puertas. Con botón es lo normal en plataformas: pararse en la puerta y apretar. |
| cada lugar recuerda sus sprites *sí/no* | Cada lugar guarda lo que pasa adentro: al volver, sus sprites están como los dejaste. |
| *sprite* pertenece a *mapa* / al lugar actual | Un sprite puntual que es de un lugar. |
| *sprite* viaja con el jugador | Mascotas o compañeros que cruzan las puertas con él. |
| es la primera vez que entro a *mapa* | Para crear los personajes de un lugar una sola vez. |
| el jugador está en una puerta | Verdadero si está parado en una puerta (para mostrar "↑ entrar"). |
| al cruzar una puerta destruir sprites de tipo *tipo* | Borra los sprites del mapa anterior (NPCs, enemigos…). |
| al volver a entrar a un lugar *recordar lo que pasó / empezar de nuevo* | Por defecto cada lugar recuerda lo que pasó en él. |
| ir a *mapa* columna fila | Cambia de mapa desde el código, como si cruzaras una puerta. |
| reiniciar lugar *mapa* | La próxima vez que se entre, ese lugar va a estar como al principio. |
| reiniciar todos los lugares | Lo mismo, para todos los lugares. |
| al entrar a *mapa* | Se ejecuta cada vez que se carga ese mapa. |
| borrar todas las puertas | Olvida todas las puertas y lo que se recordaba de cada lugar. Para pasar a otro mundo y liberar memoria. Los eventos "al entrar a" se mantienen. |
| borrar puertas de *mapa* | Borra solo las puertas que salen de ese mapa. |
| estoy en *mapa* | Verdadero si el mapa actual es ese. |

### Interact
| Bloque | Qué hace |
|---|---|
| interactuar con A usando *sprite* | Al presionar A, el sprite interactúa. No reemplaza tus propios eventos de A. |
| fijar alcance de interacción a *píxeles* | Distancia máxima (24 por defecto). |
| al interactuar con sprite de tipo *tipo* | Qué pasa al interactuar con ese tipo de sprite. |
| *sprite* interactúa | Interactuar desde el código (por ejemplo con otro botón). |

## Cómo funciona

- **Cada lugar recuerda lo que pasó.** Si cambiás baldosas en un lugar (por ejemplo, abrir una reja), siguen así al volver. Con la extensión **arcade-clones-baldosas** (v0.2.0 o posterior), lo que se juntó o destruyó no reaparece. Para que un lugar vuelva a empezar, usá "reiniciar lugar" o "al volver a entrar a un lugar empezar de nuevo".
- Definí las puertas al comienzo del juego (en "al iniciar"): así se guarda el estado inicial de cada lugar.

- Después de cruzar una puerta, el jugador tiene que salir de la casilla de llegada antes de que la puerta vuelva a funcionar. Así no rebota.
- Arcade no guarda hacia dónde mira un sprite, así que la extensión usa la dirección de su último movimiento.
- Los tilemaps se comparan por contenido (se toleran pequeñas diferencias, como las baldosas que cambia Clones), así que dos mapas casi idénticos se consideran el mismo lugar.

## Editar esta extensión

El archivo `test.ts` tiene un mini juego de prueba (un pueblo, una casa, un NPC y un cofre). Corre en el simulador cuando editás la extensión, pero no se incluye en los proyectos que la usan.

#### Metadatos (usado para búsqueda y renderizado)

* for PXT/arcade
<script src="https://makecode.com/gh-pages-embed.js"></script><script>makeCodeRender("{{ site.makecode.home_url }}", "{{ site.github.owner_name }}/{{ site.github.repository_name }}");</script>
