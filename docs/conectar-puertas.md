# conectar puertas en

Conecta **las puertas de un mismo mapa** con otros tilemaps, en un solo bloque. Por ejemplo, un pueblo con varias casas, cada una con su interior.

Funciona como una **lista**:

* El bloque trae una lista con **una puerta** adentro.
* Cada vez que apretás **+** en la lista, se **agrega una puerta** al final (como "agregar" en una lista). Con **−** se quita la última.
* Cada puerta dice: columna y fila de la puerta en el mapa, el **tilemap** al que lleva, columna y fila donde aparece el jugador, e **ida y vuelta** o **solo ida**.

## Ejemplo

```blocks
let pueblo = tiles.createTilemap(hex`0100010000`, image.create(1, 1), [image.create(16, 16)], TileScale.Sixteen)
let casaAna = tiles.createTilemap(hex`0100010000`, image.create(1, 1), [image.create(16, 16)], TileScale.Sixteen)
let casaLeo = tiles.createTilemap(hex`0100010000`, image.create(1, 1), [image.create(16, 16)], TileScale.Sixteen)
puertas.conectarLista(pueblo, [
    puertas.puerta(12, 4, casaAna, 7, 15, puertas.Tipo.IdaYVuelta),
    puertas.puerta(24, 13, casaLeo, 3, 9, puertas.Tipo.IdaYVuelta)
])
```

## Para tener en cuenta

* Con **ida y vuelta**, el lugar donde aparece el jugador adentro es también la puerta para salir.
* Para seguir más lejos (de una casa a un sótano), usá otro bloque igual con la casa como mapa de origen.
* Para saber la columna y la fila de una baldosa, en el editor de tilemaps pasá el mouse por encima: abajo se ven sus coordenadas.
