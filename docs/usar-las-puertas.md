# usar las puertas

Elige **cómo se entra** a una puerta:

* **al pisarlas**: el personaje entra apenas pisa la puerta. Es lo normal en juegos **vistos desde arriba** (laberintos, mundos abiertos). Es lo que viene elegido.
* **con el botón arriba**: el personaje se para frente a la puerta y aprieta **arriba**. Es lo normal en juegos de **plataformas**.
* **con el botón A**: igual, pero con el botón **A**.

Con los botones, para salir se hace lo mismo: pararse en la puerta de llegada y apretar el botón.

## Ejemplo

```blocks
let heroe = sprites.create(img`
    . 8 8 .
    8 1 1 8
    8 8 8 8
    8 . . 8
`, SpriteKind.Player)
heroe.ay = 300
controller.moveSprite(heroe, 80, 0)
puertas.usarCon(heroe)
puertas.usarLasPuertas(puertas.ModoPuerta.BotonArriba)
```

## Para tener en cuenta

* Este bloque no cambia lo que hacen los botones en el resto del juego: si el botón A también salta o dispara, lo sigue haciendo.
* Para mostrar un aviso cuando el personaje está frente a una puerta, usá **el jugador está en una puerta**.
