# cada lugar recuerda sus sprites

Si está activado, **cada lugar guarda lo que pasa adentro**. Al salir de un lugar, todos sus sprites (personajes, enemigos, objetos) se guardan; al volver, aparecen **exactamente como estaban**: en la misma posición, con su velocidad, su animación y sus datos.

* Los sprites que fueron **destruidos** (por ejemplo, un enemigo vencido) **no vuelven**.
* El **jugador** y los sprites que **viajan con el jugador** no se guardan: lo acompañan.
* Mientras están guardados, los sprites quedan **invisibles, quietos y sin chocar**.

Para crear los personajes de un lugar **una sola vez**, usá "es la primera vez que entro a" dentro de "al entrar a". Si no, se crearían de nuevo en cada visita.

## Ejemplo

```blocks
let heroe = sprites.create(img`
    . 4 4 .
    4 4 4 4
    4 1 1 4
    . 4 4 .
`, SpriteKind.Player)
puertas.usarCon(heroe)
puertas.recordarSpritesDeCadaLugar(true)
```

## Para tener en cuenta

* Con esta opción activada, "al cruzar una puerta destruir sprites de tipo" no se usa: los sprites se guardan en vez de destruirse.
* Para que un lugar vuelva a empezar de cero (sprites incluidos), usá "reiniciar lugar".
* Los sprites con profundidad (z) de 90 o más, y los que están fijos a la pantalla, no se guardan.
