// Mini juego de prueba: un pueblo con una casa, un NPC adentro y un cofre afuera.
// Este archivo NO se incluye cuando otro proyecto usa la extensión.

namespace SpriteKind {
    export const NPC = SpriteKind.create()
    export const Cofre = SpriteKind.create()
}

function cuadrado(color: number, borde: number): Image {
    const img = image.create(16, 16)
    img.fill(color)
    img.drawRect(0, 0, 16, 16, borde)
    return img
}

const tileVacio = image.create(16, 16)
const tilePiso = cuadrado(7, 6)
const tileMuro = cuadrado(13, 14)
const tilePuerta = cuadrado(4, 2)

// '.' piso, '#' muro, 'D' puerta
function crearMapa(filas: string[]): tiles.TileMapData {
    const alto = filas.length
    const ancho = filas[0].length
    const datos = control.createBuffer(4 + ancho * alto)
    datos.setNumber(NumberFormat.UInt16LE, 0, ancho)
    datos.setNumber(NumberFormat.UInt16LE, 2, alto)
    const muros = image.create(ancho, alto)
    for (let f = 0; f < alto; f++) {
        for (let c = 0; c < ancho; c++) {
            const ch = filas[f].charAt(c)
            let tile = 1
            if (ch == "#") {
                tile = 2
                muros.setPixel(c, f, 2)
            } else if (ch == "D") {
                tile = 3
            }
            datos.setUint8(4 + c + f * ancho, tile)
        }
    }
    return tiles.createTilemap(datos, muros, [tileVacio, tilePiso, tileMuro, tilePuerta], TileScale.Sixteen)
}

const pueblo = crearMapa([
    "############",
    "#..........#",
    "#..####....#",
    "#..####....#",
    "#..##D#....#",
    "#..........#",
    "#..........#",
    "#..........#",
    "#..........#",
    "############"
])

const casa = crearMapa([
    "########",
    "#......#",
    "#......#",
    "#......#",
    "#......#",
    "#......#",
    "###D####"
])

// --- jugador ---
const jugador = sprites.create(cuadrado(9, 8), SpriteKind.Player)
controller.moveSprite(jugador)
scene.cameraFollowSprite(jugador)

tiles.setCurrentTilemap(pueblo)
tiles.placeOnTile(jugador, tiles.getTileLocation(8, 6))

// --- puertas ---
puertas.conectar(pueblo, 5, 4, casa, 3, 6, puertas.Tipo.IdaYVuelta)
puertas.usarCon(jugador)
puertas.limpiarAlCruzar(SpriteKind.NPC)
puertas.limpiarAlCruzar(SpriteKind.Cofre)

let cofreAbierto = false

puertas.alEntrarA(pueblo, function () {
    if (!cofreAbierto) {
        const cofre = sprites.create(cuadrado(5, 4), SpriteKind.Cofre)
        tiles.placeOnTile(cofre, tiles.getTileLocation(9, 2))
    }
})

puertas.alEntrarA(casa, function () {
    const npc = sprites.create(cuadrado(3, 2), SpriteKind.NPC)
    tiles.placeOnTile(npc, tiles.getTileLocation(3, 2))
})

// --- interact ---
interact.activarConBotonA(jugador)

interact.alInteractuar(SpriteKind.NPC, function (j, npc) {
    npc.sayText("¡Hola! Bienvenido a mi casa.", 2000)
})

interact.alInteractuar(SpriteKind.Cofre, function (j, cofre) {
    cofreAbierto = true
    info.changeScoreBy(10)
    cofre.destroy()
    j.sayText("¡Encontré 10 monedas!", 1500)
})
