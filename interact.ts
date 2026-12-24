/**
 * Interact: hablar con NPCs, leer carteles, abrir cofres... con un botón.
 * Busca el sprite más cercano, dando prioridad al que está
 * hacia donde mira el jugador.
 */
//% color="#2b7a8a" icon="" block="Interact"
//% groups='["Configurar", "Eventos", "Avanzado"]'
namespace interact {
    class Manejador {
        constructor(public tipo: number, public handler: (jugador: Sprite, otro: Sprite) => void) { }
    }

    let manejadores: Manejador[] = [];
    let alcance = 24;
    let jugador: Sprite = null;
    let dirX = 0;
    let dirY = 1;
    let iniciado = false;

    function iniciar() {
        if (iniciado) return;
        iniciado = true;
        // recordar hacia dónde se movió el jugador por última vez
        game.onUpdate(function () {
            if (!jugador) return;
            if (jugador.vx != 0 || jugador.vy != 0) {
                dirX = jugador.vx;
                dirY = jugador.vy;
            }
        });
        // addEventListener no pisa el "al presionar A" que tenga el usuario
        controller.A.addEventListener(ControllerButtonEvent.Pressed, function () {
            if (jugador) interactuar(jugador);
        });
    }

    /**
     * Al presionar A, el sprite interactúa con lo que tenga más cerca.
     * No reemplaza tus propios eventos del botón A.
     */
    //% blockId=interact_activar
    //% block="interactuar con A usando $sprite"
    //% sprite.shadow=variables_get sprite.defl=mySprite
    //% group="Configurar" weight=100
    export function activarConBotonA(sprite: Sprite) {
        jugador = sprite;
        iniciar();
    }

    /**
     * Distancia máxima (en píxeles) para poder interactuar. Por defecto 24.
     */
    //% blockId=interact_alcance
    //% block="fijar alcance de interacción a $pixeles"
    //% pixeles.defl=24
    //% group="Configurar" weight=90
    export function fijarAlcance(pixeles: number) {
        alcance = Math.max(1, pixeles);
    }

    /**
     * Qué pasa cuando alguien interactúa con un sprite de este tipo.
     * Si ya había un evento para ese tipo, se reemplaza.
     */
    //% blockId=interact_al_interactuar
    //% block="al interactuar con sprite de tipo $tipo"
    //% tipo.shadow=spritekind
    //% draggableParameters="reporter"
    //% handlerStatement
    //% group="Eventos" weight=80
    export function alInteractuar(tipo: number, handler: (jugador: Sprite, otro: Sprite) => void) {
        for (const m of manejadores) {
            if (m.tipo == tipo) {
                m.handler = handler;
                return;
            }
        }
        manejadores.push(new Manejador(tipo, handler));
    }

    /**
     * Hace que el sprite interactúe ahora con lo que tenga más cerca.
     * Devuelve verdadero si encontró algo.
     */
    //% blockId=interact_interactuar
    //% block="$sprite interactúa"
    //% sprite.shadow=variables_get sprite.defl=mySprite
    //% group="Avanzado" weight=70
    export function interactuar(sprite: Sprite): boolean {
        if (!sprite) return false;

        // dirección: la recordada para el jugador, o la velocidad actual
        let fx = sprite.vx;
        let fy = sprite.vy;
        if (sprite === jugador) {
            fx = dirX;
            fy = dirY;
        }
        const largoDir = Math.sqrt(fx * fx + fy * fy);

        let mejor: Sprite = null;
        let mejorManejador: Manejador = null;
        let mejorPuntaje = 0;

        for (const m of manejadores) {
            for (const otro of sprites.allOfKind(m.tipo)) {
                if (otro === sprite || (otro.flags & sprites.Flag.Destroyed)) continue;
                const dx = otro.x - sprite.x;
                const dy = otro.y - sprite.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist > alcance) continue;

                // coseno entre "hacia donde miro" y "hacia donde está el otro":
                // 1 = justo enfrente, -1 = justo detrás
                let cos = 0;
                if (dist > 0 && largoDir > 0) cos = (dx * fx + dy * fy) / (dist * largoDir);
                // enfrente cuenta como más cerca, detrás como más lejos
                const puntaje = dist * (1.5 - 0.5 * cos);

                if (!mejor || puntaje < mejorPuntaje) {
                    mejor = otro;
                    mejorManejador = m;
                    mejorPuntaje = puntaje;
                }
            }
        }

        if (!mejor) return false;
        mejorManejador.handler(sprite, mejor);
        return true;
    }
}
