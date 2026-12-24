# viaja con el jugador

El sprite **acompaña al jugador**: al cruzar una puerta, aparece a su lado en el lugar nuevo. Sirve para mascotas, compañeros o un objeto que el jugador lleva.

Un sprite que viaja con el jugador no se guarda con ningún lugar ni se borra al cruzar una puerta.

## Ejemplo

```blocks
let perro = sprites.create(img`
    . 4 4 .
    4 4 4 4
    4 1 1 4
    . 4 4 .
`, SpriteKind.Player)
puertas.viajaConElJugador(perro)
```

## Para tener en cuenta

* Para que la mascota siga al jugador mientras camina, usá el bloque de Sprites "seguir a" (follow).
