# es la primera vez que entro a

Es **verdadero** si es la primera vez que el jugador entra a ese lugar (o la primera vez después de "reiniciar lugar").

Se usa dentro de **al entrar a** para crear los personajes de un lugar **una sola vez**. Así, con "cada lugar recuerda sus sprites" activado, no se duplican en cada visita.

## Ejemplo

```blocks
puertas.alEntrarA(tiles.createTilemap(hex`0100010000`, image.create(1, 1), [image.create(16, 16)], TileScale.Sixteen), function () {
    if (puertas.primeraVezEn(tiles.createTilemap(hex`0100010000`, image.create(1, 1), [image.create(16, 16)], TileScale.Sixteen))) {
        let guardia = sprites.create(img`
            . 4 4 .
            4 4 4 4
            4 1 1 4
            . 4 4 .
        `, SpriteKind.Player)
    }
})
```
