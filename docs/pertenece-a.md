# pertenece a

Indica que un sprite es **de un lugar**: se esconde al salir de ese lugar y vuelve, **tal como estaba**, al regresar.

* **pertenece a [mapa]**: el lugar se elige con el editor de tilemaps. Si no es el lugar actual, el sprite se esconde enseguida.
* **pertenece al lugar actual**: el lugar donde está el jugador ahora.

Funciona aunque "cada lugar recuerda sus sprites" esté apagado: sirve para casos puntuales (un cofre, un personaje especial). Un sprite que pertenece a un lugar no se borra con "al cruzar una puerta destruir sprites de tipo".

## Ejemplo

```blocks
let gato = sprites.create(img`
    . 4 4 .
    4 4 4 4
    4 1 1 4
    . 4 4 .
`, SpriteKind.Player)
puertas.perteneceAlLugarActual(gato)
```
