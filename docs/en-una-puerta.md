# el jugador está en una puerta

Es **verdadero** si el jugador (el sprite de "usar puertas con") está parado en una puerta.

Sirve para mostrar un aviso, como "↑ entrar", cuando las puertas se usan con un botón.

## Ejemplo

```blocks
let heroe = sprites.create(img`
    . 8 8 .
    8 1 1 8
    8 8 8 8
    8 . . 8
`, SpriteKind.Player)
puertas.usarCon(heroe)
puertas.usarLasPuertas(puertas.ModoPuerta.BotonArriba)
game.onUpdate(function () {
    if (puertas.jugadorEnPuerta()) {
        heroe.sayText("↑ entrar")
    } else {
        heroe.sayText("")
    }
})
```
