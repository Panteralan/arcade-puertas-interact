/**
 * Puertas: conecta tilemaps entre sí (entrar y salir de una casa, una cueva, etc.)
 */
//% color="#8a5a2b" icon="" block="Puertas"
//% groups='["Configurar", "Viajar", "Eventos", "Sprites de cada lugar"]'
namespace puertas {
    export enum Tipo {
        //% block="ida y vuelta"
        IdaYVuelta,
        //% block="solo ida"
        SoloIda
    }

    export enum ModoPuerta {
        //% block="al pisarlas"
        AlPisar,
        //% block="con el botón arriba"
        BotonArriba,
        //% block="con el botón A"
        BotonA
    }

    export enum AlVolver {
        //% block="recordar lo que pasó"
        Recordar,
        //% block="empezar de nuevo"
        EmpezarDeNuevo
    }

    class Puerta {
        constructor(
            public origen: tiles.TileMapData,
            public col: number,
            public fila: number,
            public destino: tiles.TileMapData,
            public destCol: number,
            public destFila: number
        ) { }
    }

    class EventoMapa {
        constructor(public mapa: tiles.TileMapData, public handler: () => void) { }
    }

    let puertasRegistradas: Puerta[] = [];
    // copia intacta de cada lugar (su estado inicial)...
    let mapasRegistrados: tiles.TileMapData[] = [];
    // ...y el mapa "vivo" de cada lugar, con lo que pasó ahí (o null si nunca se entró)
    let mapasVivos: tiles.TileMapData[] = [];
    let modoAlVolver = AlVolver.Recordar;
    let modoPuerta = ModoPuerta.AlPisar;

    // ---- sprites de cada lugar ----
    // un sprite guardado: escondido mientras el jugador está en otro lugar
    class SpriteGuardado {
        public vx = 0; public vy = 0; public ax = 0; public ay = 0;
        public eraInvisible = false; public eraFantasma = false;
        public escondido = false;
        constructor(public sprite: Sprite, public lugar: tiles.TileMapData) { }
    }
    let guardarSpritesDeCadaLugar = false;
    let guardados: SpriteGuardado[] = [];   // sprites con lugar (escondidos o no)
    let acompanantes: Sprite[] = [];
    let visitas: number[] = [];             // veces que se entró a cada lugar registrado

    function buscarGuardado(s: Sprite): SpriteGuardado {
        for (const g of guardados) if (g.sprite === s) return g;
        return null;
    }

    function esconder(g: SpriteGuardado) {
        if (g.escondido) return;
        const s = g.sprite;
        g.vx = s.vx; g.vy = s.vy; g.ax = s.ax; g.ay = s.ay;
        g.eraInvisible = !!(s.flags & sprites.Flag.Invisible);
        g.eraFantasma = !!(s.flags & sprites.Flag.Ghost);
        s.vx = 0; s.vy = 0; s.ax = 0; s.ay = 0;
        s.setFlag(SpriteFlag.Invisible, true);
        s.setFlag(SpriteFlag.Ghost, true);
        g.escondido = true;
    }

    function mostrar(g: SpriteGuardado) {
        if (!g.escondido) return;
        const s = g.sprite;
        s.setFlag(SpriteFlag.Invisible, g.eraInvisible);
        s.setFlag(SpriteFlag.Ghost, g.eraFantasma);
        s.vx = g.vx; s.vy = g.vy; s.ax = g.ax; s.ay = g.ay;
        g.escondido = false;
    }

    function limpiarGuardadosDestruidos() {
        for (let i = guardados.length - 1; i >= 0; i--) {
            if (guardados[i].sprite.flags & sprites.Flag.Destroyed) guardados.removeAt(i);
        }
        for (let i = acompanantes.length - 1; i >= 0; i--) {
            if (acompanantes[i].flags & sprites.Flag.Destroyed) acompanantes.removeAt(i);
        }
    }

    // ¿este sprite se puede guardar con el lugar? (no el jugador, ni los
    // acompañantes, ni textos de pantalla como los diálogos)
    function esDelLugar(s: Sprite): boolean {
        if (s === jugador) return false;
        if (acompanantes.indexOf(s) >= 0) return false;
        if (s.flags & sprites.Flag.Destroyed) return false;
        if (s.flags & sprites.Flag.RelativeToCamera) return false;
        if (s.z >= 90) return false;
        return true;
    }

    // al salir de un lugar: se esconden sus sprites
    function guardarLugar(lugar: tiles.TileMapData) {
        limpiarGuardadosDestruidos();
        if (!lugar) return;
        if (guardarSpritesDeCadaLugar) {
            for (const b of game.currentScene().allSprites) {
                if (!(b instanceof Sprite)) continue;
                const s = b as Sprite;
                if (!esDelLugar(s)) continue;
                const g = buscarGuardado(s);
                if (g) {
                    if (!g.escondido) g.lugar = lugar;
                } else {
                    guardados.push(new SpriteGuardado(s, lugar));
                }
            }
        }
        for (const g of guardados) {
            if (g.lugar === lugar) esconder(g);
        }
    }

    // al entrar a un lugar: vuelven sus sprites
    function restaurarLugar(lugar: tiles.TileMapData) {
        for (const g of guardados) {
            if (g.lugar === lugar) mostrar(g);
        }
    }

    function contarVisita(lugar: tiles.TileMapData) {
        const i = mapasRegistrados.indexOf(lugar);
        if (i < 0) return;
        while (visitas.length <= i) visitas.push(0);
        visitas[i]++;
    }
    let eventosEntrada: EventoMapa[] = [];
    let tiposALimpiar: number[] = [];

    let jugador: Sprite = null;
    let ultimoMapaCargado: tiles.TileMapData = null;
    let mapaActual: tiles.TileMapData = null;
    let esperandoSalir = false;
    let iniciado = false;

    /**
     * Compara dos tilemaps por contenido. Los tilemaps del editor
     * (tilemap`nombre`) crean un objeto nuevo cada vez que se usan,
     * así que no alcanza con comparar referencias.
     * Devuelve qué fracción de las baldosas coincide (0 a 1), o 0 si
     * el tamaño o los muros son distintos. Se toleran algunas diferencias
     * porque otras extensiones (como Clones) cambian baldosas al cargar el mapa.
     */
    function parecido(a: tiles.TileMapData, b: tiles.TileMapData): number {
        if (a === b) return 1;
        if (!a || !b) return 0;
        if (a.width != b.width || a.height != b.height || a.scale != b.scale) return 0;
        let iguales = 0;
        for (let f = 0; f < a.height; f++) {
            for (let c = 0; c < a.width; c++) {
                if (a.isWall(c, f) != b.isWall(c, f)) return 0;
                if (a.getTile(c, f) == b.getTile(c, f)) iguales++;
            }
        }
        return iguales / (a.width * a.height);
    }

    // copia independiente de un tilemap, para poder cargarlo "como nuevo"
    function copiarMapa(m: tiles.TileMapData): tiles.TileMapData {
        const datos = control.createBuffer(4 + m.width * m.height);
        datos.setNumber(NumberFormat.UInt16LE, 0, m.width);
        datos.setNumber(NumberFormat.UInt16LE, 2, m.height);
        const muros = image.create(m.width, m.height);
        for (let f = 0; f < m.height; f++) {
            for (let c = 0; c < m.width; c++) {
                datos.setUint8(4 + c + f * m.width, m.getTile(c, f));
                if (m.isWall(c, f)) muros.setPixel(c, f, 2);
            }
        }
        return tiles.createTilemap(datos, muros, m.getTileset().slice(), m.scale);
    }

    // guarda una copia intacta de cada mapa usado con puertas o eventos
    // mapas (objetos) que ya se vieron y a qué lugar registrado corresponden.
    // Así un mapa se sigue reconociendo aunque Clones le haya cambiado baldosas.
    let objetosVistos: tiles.TileMapData[] = [];
    let lugarDeObjeto: tiles.TileMapData[] = [];

    function recordarObjeto(obj: tiles.TileMapData, lugar: tiles.TileMapData) {
        if (!obj || !lugar) return;
        const i = objetosVistos.indexOf(obj);
        if (i >= 0) lugarDeObjeto[i] = lugar;
        else {
            objetosVistos.push(obj);
            lugarDeObjeto.push(lugar);
        }
    }

    function lugarConocido(obj: tiles.TileMapData): tiles.TileMapData {
        const i = objetosVistos.indexOf(obj);
        return i >= 0 ? lugarDeObjeto[i] : null;
    }

    // registrar: primero por objeto ya visto, después EXACTO por contenido.
    // Dos mapas parecidos pero distintos son dos lugares distintos.
    function registrarMapa(mapa: tiles.TileMapData): tiles.TileMapData {
        const conocido = lugarConocido(mapa);
        if (conocido) return conocido;
        for (const m of mapasRegistrados) {
            if (parecido(m, mapa) == 1) {
                recordarObjeto(mapa, m);
                return m;
            }
        }
        const copia = copiarMapa(mapa);
        mapasRegistrados.push(copia);
        mapasVivos.push(null);
        visitas.push(0);
        recordarObjeto(mapa, copia);
        return copia;
    }

    // ¿a qué mapa registrado corresponde el tilemap cargado?
    function buscarRegistrado(mapa: tiles.TileMapData): tiles.TileMapData {
        if (!mapa) return null;
        const conocido = lugarConocido(mapa);
        if (conocido) return conocido;
        // primero, uno exactamente igual
        for (const m of mapasRegistrados) {
            if (parecido(m, mapa) == 1) {
                recordarObjeto(mapa, m);
                return m;
            }
        }
        // si no, el MÁS parecido (por ejemplo, el mapa cargado con baldosas
        // que Clones ya convirtió en sprites)
        let mejor: tiles.TileMapData = null;
        let mejorParecido = 0.9; // al menos 90% de baldosas iguales
        for (const m of mapasRegistrados) {
            const p = parecido(m, mapa);
            if (p >= mejorParecido) {
                mejor = m;
                mejorParecido = p;
            }
        }
        if (mejor) recordarObjeto(mapa, mejor);
        return mejor;
    }

    function buscarPuerta(mapa: tiles.TileMapData, col: number, fila: number): Puerta {
        if (!mapa) return null;
        for (const p of puertasRegistradas) {
            if (p.origen === mapa && p.col == col && p.fila == fila) return p;
        }
        return null;
    }

    function agregarPuerta(p: Puerta) {
        // si ya había una puerta en ese lugar, la reemplazamos
        for (let i = 0; i < puertasRegistradas.length; i++) {
            const q = puertasRegistradas[i];
            if (q.origen === p.origen && q.col == p.col && q.fila == p.fila) {
                puertasRegistradas[i] = p;
                return;
            }
        }
        puertasRegistradas.push(p);
    }

    // los eventos guardan su propia copia del mapa: se comparan por contenido,
    // así siguen funcionando después de "borrar todas las puertas"
    function lanzarEventosDeEntrada() {
        if (!mapaActual) return;
        for (const e of eventosEntrada) {
            if (e.mapa === mapaActual || parecido(e.mapa, mapaActual) == 1) e.handler();
        }
    }

    // tras borrar, el mapa actual se vuelve a identificar sin repetir sus eventos
    let lanzarEventos = true;

    // vuelve a reconocer el mapa actual en el próximo cuadro. Si el juego ya
    // estaba en marcha, no repite los eventos "al entrar a" de ese mapa
    function reidentificarMapaActual() {
        if (ultimoMapaCargado) lanzarEventos = false;
        ultimoMapaCargado = null;
    }

    function iniciar() {
        if (iniciado) return;
        iniciado = true;
        game.onUpdate(actualizar);
        // addEventListener no pisa los eventos de botones del juego
        controller.up.addEventListener(ControllerButtonEvent.Pressed, () => usarConBoton(ModoPuerta.BotonArriba));
        controller.A.addEventListener(ControllerButtonEvent.Pressed, () => usarConBoton(ModoPuerta.BotonA));
    }

    // la puerta en la que está parado el jugador (o null)
    function puertaDelJugador(): Puerta {
        if (!jugador || (jugador.flags & sprites.Flag.Destroyed) || !mapaActual) return null;
        const loc = jugador.tilemapLocation();
        return buscarPuerta(mapaActual, loc.column, loc.row);
    }

    function usarConBoton(boton: ModoPuerta) {
        if (modoPuerta !== boton) return;
        const p = puertaDelJugador();
        if (p) viajar(p.destino, p.destCol, p.destFila);
    }

    function actualizar() {
        const tm = game.currentScene().tileMap;
        if (!tm || !tm.data) return;

        if (tm.data !== ultimoMapaCargado) {
            ultimoMapaCargado = tm.data;
            const conEventos = lanzarEventos;
            lanzarEventos = true;
            // un mapa cargado desde el código del usuario (por ejemplo al empezar):
            // pasa a ser el mapa vivo de ese lugar
            mapaActual = buscarRegistrado(tm.data);
            if (mapaActual) {
                mapasVivos[mapasRegistrados.indexOf(mapaActual)] = tm.data;
                if (conEventos) {
                    contarVisita(mapaActual);
                    lanzarEventosDeEntrada();
                }
            }
        }

        if (!jugador || (jugador.flags & sprites.Flag.Destroyed)) return;
        if (modoPuerta !== ModoPuerta.AlPisar) return; // se entra con un botón

        const p = puertaDelJugador();
        if (!p) {
            esperandoSalir = false;
            return;
        }
        if (esperandoSalir) return;
        viajar(p.destino, p.destCol, p.destFila);
    }

    function viajar(destino: tiles.TileMapData, col: number, fila: number) {
        // "destruir al cruzar": solo si los lugares no recuerdan sus sprites,
        // y nunca a los sprites que tienen un lugar ("pertenece a")
        if (!guardarSpritesDeCadaLugar) {
            for (const tipo of tiposALimpiar) {
                for (const s of sprites.allOfKind(tipo)) {
                    if (s === jugador || acompanantes.indexOf(s) >= 0) continue;
                    if (buscarGuardado(s)) continue;
                    s.destroy();
                }
            }
        }
        // se guardan los sprites del lugar que se deja
        guardarLugar(mapaActual);
        const i = mapasRegistrados.indexOf(destino);
        let cargado = mapasVivos[i];
        if (!cargado || modoAlVolver == AlVolver.EmpezarDeNuevo) {
            // primera vez (o empezar de nuevo): una copia nueva del estado inicial
            cargado = copiarMapa(destino);
            mapasVivos[i] = cargado;
        }
        recordarObjeto(cargado, destino);
        tiles.setCurrentTilemap(cargado);
        ultimoMapaCargado = cargado;
        mapaActual = destino;
        // vuelven los sprites guardados de este lugar
        restaurarLugar(destino);
        contarVisita(destino);
        lanzarEventosDeEntrada();
        if (jugador) {
            tiles.placeOnTile(jugador, tiles.getTileLocation(col, fila));
            jugador.vx = 0;
            jugador.vy = 0;
            // los acompañantes aparecen al lado del jugador
            for (const a of acompanantes) {
                if (a.flags & sprites.Flag.Destroyed) continue;
                a.setPosition(jugador.x, jugador.y);
                a.vx = 0;
                a.vy = 0;
            }
        }
        // si llegamos parados sobre una puerta, hay que salir de ella
        // antes de que vuelva a funcionar (evita el "rebote")
        esperandoSalir = true;
    }

    /** Los datos de una puerta (la crea el bloque "puerta"). */
    export class DatosPuerta {
        constructor(public col: number, public fila: number, public destino: tiles.TileMapData,
            public destCol: number, public destFila: number, public tipo: Tipo) { }
    }

    /**
     * Conecta un lugar de un tilemap con un lugar de otro tilemap.
     * Si es "ida y vuelta", el lugar de llegada también funciona como
     * puerta de regreso.
     */
    //% blockId=puertas_conectar
    //% block="conectar puerta en $origen columna $col fila $fila con $destino columna $destCol fila $destFila $tipo"
    //% origen.shadow=tiles_tilemap_editor
    //% destino.shadow=tiles_tilemap_editor
    //% tipo.defl=puertas.Tipo.IdaYVuelta
    //% inlineInputMode=external
    //% group="Configurar" weight=100
    export function conectar(
        origen: tiles.TileMapData, col: number, fila: number,
        destino: tiles.TileMapData, destCol: number, destFila: number,
        tipo: Tipo = Tipo.IdaYVuelta
    ) {
        iniciar();
        const o = registrarMapa(origen);
        const d = registrarMapa(destino);
        agregarPuerta(new Puerta(o, col, fila, d, destCol, destFila));
        if (tipo == Tipo.IdaYVuelta) {
            agregarPuerta(new Puerta(d, destCol, destFila, o, col, fila));
        }
        // por si el mapa actual se cargó antes de registrar las puertas
        reidentificarMapaActual();
    }

    /**
     * Una puerta para usar dentro de "conectar puertas en ... la lista".
     * Dice dónde está la puerta, a qué tilemap lleva y dónde aparece el jugador.
     */
    //% blockId=puertas_puerta
    //% block="puerta: columna $col fila $fila con $destino columna $destCol fila $destFila $tipo"
    //% destino.shadow=tiles_tilemap_editor
    //% tipo.defl=puertas.Tipo.IdaYVuelta
    //% inlineInputMode=inline
    //% group="Configurar" weight=98
    export function puerta(col: number, fila: number, destino: tiles.TileMapData, destCol: number, destFila: number, tipo: Tipo = Tipo.IdaYVuelta): DatosPuerta {
        return new DatosPuerta(col, fila, destino, destCol, destFila, tipo);
    }

    /**
     * Conecta varias puertas de un mismo mapa (por ejemplo, las casas de un
     * pueblo), cada una con su propio destino. Es una lista: cada vez que
     * apretás + se agrega una puerta más, y con − se quita la última.
     */
    //% blockId=puertas_conectar_lista
    //% block="conectar puertas en $origen $lista"
    //% origen.shadow=tiles_tilemap_editor
    //% lista.shadow=lists_create_with lista.defl=puertas_puerta
    //% inlineInputMode=external
    //% help=github:arcade-puertas-interact/docs/conectar-puertas
    //% group="Configurar" weight=99
    export function conectarLista(origen: tiles.TileMapData, lista: DatosPuerta[]) {
        if (!origen || !lista) return;
        for (const p of lista) {
            if (p && p.destino) conectar(origen, p.col, p.fila, p.destino, p.destCol, p.destFila, p.tipo);
        }
    }

    /**
     * Conecta las puertas de un mismo mapa (por ejemplo, las casas de un pueblo)
     * con otros tilemaps, en un solo bloque. Empieza con una puerta; cada vez que
     * apretás + aparece una puerta más, con su propio destino (hasta 20), y con −
     * se quita la última. Para seguir más lejos (de una casa a un sótano), usá
     * otro bloque igual con la casa como mapa de origen.
     */
    //% blockId=puertas_conectar_varias
    //% blockHidden=true
    //% block="conectar puertas en $origen|puerta 1: columna $col1 fila $fila1 con $destino1 columna $dcol1 fila $dfila1 $tipo1||puerta 2: columna $col2 fila $fila2 con $destino2 columna $dcol2 fila $dfila2 $tipo2|puerta 3: columna $col3 fila $fila3 con $destino3 columna $dcol3 fila $dfila3 $tipo3|puerta 4: columna $col4 fila $fila4 con $destino4 columna $dcol4 fila $dfila4 $tipo4|puerta 5: columna $col5 fila $fila5 con $destino5 columna $dcol5 fila $dfila5 $tipo5|puerta 6: columna $col6 fila $fila6 con $destino6 columna $dcol6 fila $dfila6 $tipo6|puerta 7: columna $col7 fila $fila7 con $destino7 columna $dcol7 fila $dfila7 $tipo7|puerta 8: columna $col8 fila $fila8 con $destino8 columna $dcol8 fila $dfila8 $tipo8|puerta 9: columna $col9 fila $fila9 con $destino9 columna $dcol9 fila $dfila9 $tipo9|puerta 10: columna $col10 fila $fila10 con $destino10 columna $dcol10 fila $dfila10 $tipo10|puerta 11: columna $col11 fila $fila11 con $destino11 columna $dcol11 fila $dfila11 $tipo11|puerta 12: columna $col12 fila $fila12 con $destino12 columna $dcol12 fila $dfila12 $tipo12|puerta 13: columna $col13 fila $fila13 con $destino13 columna $dcol13 fila $dfila13 $tipo13|puerta 14: columna $col14 fila $fila14 con $destino14 columna $dcol14 fila $dfila14 $tipo14|puerta 15: columna $col15 fila $fila15 con $destino15 columna $dcol15 fila $dfila15 $tipo15|puerta 16: columna $col16 fila $fila16 con $destino16 columna $dcol16 fila $dfila16 $tipo16|puerta 17: columna $col17 fila $fila17 con $destino17 columna $dcol17 fila $dfila17 $tipo17|puerta 18: columna $col18 fila $fila18 con $destino18 columna $dcol18 fila $dfila18 $tipo18|puerta 19: columna $col19 fila $fila19 con $destino19 columna $dcol19 fila $dfila19 $tipo19|puerta 20: columna $col20 fila $fila20 con $destino20 columna $dcol20 fila $dfila20 $tipo20"
    //% origen.shadow=tiles_tilemap_editor
    //% destino1.shadow=tiles_tilemap_editor
    //% destino2.shadow=tiles_tilemap_editor
    //% destino3.shadow=tiles_tilemap_editor
    //% destino4.shadow=tiles_tilemap_editor
    //% destino5.shadow=tiles_tilemap_editor
    //% destino6.shadow=tiles_tilemap_editor
    //% destino7.shadow=tiles_tilemap_editor
    //% destino8.shadow=tiles_tilemap_editor
    //% destino9.shadow=tiles_tilemap_editor
    //% destino10.shadow=tiles_tilemap_editor
    //% destino11.shadow=tiles_tilemap_editor
    //% destino12.shadow=tiles_tilemap_editor
    //% destino13.shadow=tiles_tilemap_editor
    //% destino14.shadow=tiles_tilemap_editor
    //% destino15.shadow=tiles_tilemap_editor
    //% destino16.shadow=tiles_tilemap_editor
    //% destino17.shadow=tiles_tilemap_editor
    //% destino18.shadow=tiles_tilemap_editor
    //% destino19.shadow=tiles_tilemap_editor
    //% destino20.shadow=tiles_tilemap_editor
    //% expandableArgumentMode="enabled"
    //% expandableArgumentBreaks="6,12,18,24,30,36,42,48,54,60,66,72,78,84,90,96,102,108,114"
    //% inlineInputMode=external
    //% group="Configurar" weight=10
    export function conectarVarias(
        origen: tiles.TileMapData,
        col1: number, fila1: number, destino1: tiles.TileMapData, dcol1: number, dfila1: number, tipo1: Tipo,
        col2?: number, fila2?: number, destino2?: tiles.TileMapData, dcol2?: number, dfila2?: number, tipo2?: Tipo,
        col3?: number, fila3?: number, destino3?: tiles.TileMapData, dcol3?: number, dfila3?: number, tipo3?: Tipo,
        col4?: number, fila4?: number, destino4?: tiles.TileMapData, dcol4?: number, dfila4?: number, tipo4?: Tipo,
        col5?: number, fila5?: number, destino5?: tiles.TileMapData, dcol5?: number, dfila5?: number, tipo5?: Tipo,
        col6?: number, fila6?: number, destino6?: tiles.TileMapData, dcol6?: number, dfila6?: number, tipo6?: Tipo,
        col7?: number, fila7?: number, destino7?: tiles.TileMapData, dcol7?: number, dfila7?: number, tipo7?: Tipo,
        col8?: number, fila8?: number, destino8?: tiles.TileMapData, dcol8?: number, dfila8?: number, tipo8?: Tipo,
        col9?: number, fila9?: number, destino9?: tiles.TileMapData, dcol9?: number, dfila9?: number, tipo9?: Tipo,
        col10?: number, fila10?: number, destino10?: tiles.TileMapData, dcol10?: number, dfila10?: number, tipo10?: Tipo,
        col11?: number, fila11?: number, destino11?: tiles.TileMapData, dcol11?: number, dfila11?: number, tipo11?: Tipo,
        col12?: number, fila12?: number, destino12?: tiles.TileMapData, dcol12?: number, dfila12?: number, tipo12?: Tipo,
        col13?: number, fila13?: number, destino13?: tiles.TileMapData, dcol13?: number, dfila13?: number, tipo13?: Tipo,
        col14?: number, fila14?: number, destino14?: tiles.TileMapData, dcol14?: number, dfila14?: number, tipo14?: Tipo,
        col15?: number, fila15?: number, destino15?: tiles.TileMapData, dcol15?: number, dfila15?: number, tipo15?: Tipo,
        col16?: number, fila16?: number, destino16?: tiles.TileMapData, dcol16?: number, dfila16?: number, tipo16?: Tipo,
        col17?: number, fila17?: number, destino17?: tiles.TileMapData, dcol17?: number, dfila17?: number, tipo17?: Tipo,
        col18?: number, fila18?: number, destino18?: tiles.TileMapData, dcol18?: number, dfila18?: number, tipo18?: Tipo,
        col19?: number, fila19?: number, destino19?: tiles.TileMapData, dcol19?: number, dfila19?: number, tipo19?: Tipo,
        col20?: number, fila20?: number, destino20?: tiles.TileMapData, dcol20?: number, dfila20?: number, tipo20?: Tipo
    ) {
        conectar(origen, col1, fila1, destino1, dcol1, dfila1, tipo1);
        if (destino2) conectar(origen, col2 || 0, fila2 || 0, destino2, dcol2 || 0, dfila2 || 0, tipo2 || Tipo.IdaYVuelta);
        if (destino3) conectar(origen, col3 || 0, fila3 || 0, destino3, dcol3 || 0, dfila3 || 0, tipo3 || Tipo.IdaYVuelta);
        if (destino4) conectar(origen, col4 || 0, fila4 || 0, destino4, dcol4 || 0, dfila4 || 0, tipo4 || Tipo.IdaYVuelta);
        if (destino5) conectar(origen, col5 || 0, fila5 || 0, destino5, dcol5 || 0, dfila5 || 0, tipo5 || Tipo.IdaYVuelta);
        if (destino6) conectar(origen, col6 || 0, fila6 || 0, destino6, dcol6 || 0, dfila6 || 0, tipo6 || Tipo.IdaYVuelta);
        if (destino7) conectar(origen, col7 || 0, fila7 || 0, destino7, dcol7 || 0, dfila7 || 0, tipo7 || Tipo.IdaYVuelta);
        if (destino8) conectar(origen, col8 || 0, fila8 || 0, destino8, dcol8 || 0, dfila8 || 0, tipo8 || Tipo.IdaYVuelta);
        if (destino9) conectar(origen, col9 || 0, fila9 || 0, destino9, dcol9 || 0, dfila9 || 0, tipo9 || Tipo.IdaYVuelta);
        if (destino10) conectar(origen, col10 || 0, fila10 || 0, destino10, dcol10 || 0, dfila10 || 0, tipo10 || Tipo.IdaYVuelta);
        if (destino11) conectar(origen, col11 || 0, fila11 || 0, destino11, dcol11 || 0, dfila11 || 0, tipo11 || Tipo.IdaYVuelta);
        if (destino12) conectar(origen, col12 || 0, fila12 || 0, destino12, dcol12 || 0, dfila12 || 0, tipo12 || Tipo.IdaYVuelta);
        if (destino13) conectar(origen, col13 || 0, fila13 || 0, destino13, dcol13 || 0, dfila13 || 0, tipo13 || Tipo.IdaYVuelta);
        if (destino14) conectar(origen, col14 || 0, fila14 || 0, destino14, dcol14 || 0, dfila14 || 0, tipo14 || Tipo.IdaYVuelta);
        if (destino15) conectar(origen, col15 || 0, fila15 || 0, destino15, dcol15 || 0, dfila15 || 0, tipo15 || Tipo.IdaYVuelta);
        if (destino16) conectar(origen, col16 || 0, fila16 || 0, destino16, dcol16 || 0, dfila16 || 0, tipo16 || Tipo.IdaYVuelta);
        if (destino17) conectar(origen, col17 || 0, fila17 || 0, destino17, dcol17 || 0, dfila17 || 0, tipo17 || Tipo.IdaYVuelta);
        if (destino18) conectar(origen, col18 || 0, fila18 || 0, destino18, dcol18 || 0, dfila18 || 0, tipo18 || Tipo.IdaYVuelta);
        if (destino19) conectar(origen, col19 || 0, fila19 || 0, destino19, dcol19 || 0, dfila19 || 0, tipo19 || Tipo.IdaYVuelta);
        if (destino20) conectar(origen, col20 || 0, fila20 || 0, destino20, dcol20 || 0, dfila20 || 0, tipo20 || Tipo.IdaYVuelta);
    }

    /**
     * El sprite que usa las puertas (normalmente el jugador).
     */
    //% blockId=puertas_usar_con
    //% block="usar puertas con $sprite"
    //% sprite.shadow=variables_get sprite.defl=mySprite
    //% group="Configurar" weight=90
    export function usarCon(sprite: Sprite) {
        iniciar();
        jugador = sprite;
        esperandoSalir = false;
    }

    /**
     * Si está activado, cada lugar recuerda sus sprites: al salir de un lugar,
     * todos sus sprites (NPCs, enemigos, objetos) se guardan, y al volver
     * aparecen exactamente como estaban (misma posición, vida, animación).
     * Los que fueron destruidos no vuelven. El jugador y los acompañantes no
     * se guardan: viajan con él.
     */
    //% blockId=puertas_guardar_sprites
    //% block="cada lugar recuerda sus sprites $activar"
    //% activar.shadow=toggleOnOff activar.defl=true
    //% help=github:arcade-puertas-interact/docs/recordar-sprites
    //% group="Sprites de cada lugar" weight=40 blockGap=8
    export function recordarSpritesDeCadaLugar(activar: boolean) {
        iniciar();
        guardarSpritesDeCadaLugar = activar;
    }

    /**
     * Este sprite es de este lugar: se esconde al salir de él y vuelve, tal
     * como estaba, al regresar. Funciona aunque "cada lugar recuerda sus
     * sprites" esté apagado.
     */
    //% blockId=puertas_pertenece
    //% block="$sprite pertenece a $mapa"
    //% sprite.shadow=variables_get sprite.defl=mySprite
    //% mapa.shadow=tiles_tilemap_editor
    //% help=github:arcade-puertas-interact/docs/pertenece-a
    //% group="Sprites de cada lugar" weight=38 blockGap=8
    export function perteneceA(sprite: Sprite, mapa: tiles.TileMapData) {
        if (!sprite) return;
        iniciar();
        const lugar = registrarMapa(mapa);
        let g = buscarGuardado(sprite);
        if (!g) {
            g = new SpriteGuardado(sprite, lugar);
            guardados.push(g);
        }
        mostrar(g);
        g.lugar = lugar;
        const i = acompanantes.indexOf(sprite);
        if (i >= 0) acompanantes.removeAt(i);
        // si ese lugar no es el actual, se esconde ya
        const actual = mapaActual || buscarRegistrado(game.currentScene().tileMap ? game.currentScene().tileMap.data : null);
        if (actual !== lugar) esconder(g);
    }

    /**
     * Este sprite es del lugar donde está el jugador ahora.
     */
    //% blockId=puertas_pertenece_actual
    //% block="$sprite pertenece al lugar actual"
    //% sprite.shadow=variables_get sprite.defl=mySprite
    //% help=github:arcade-puertas-interact/docs/pertenece-a
    //% group="Sprites de cada lugar" weight=36 blockGap=8
    export function perteneceAlLugarActual(sprite: Sprite) {
        if (!sprite) return;
        iniciar();
        const tm = game.currentScene().tileMap;
        const actual = mapaActual || buscarRegistrado(tm ? tm.data : null) || (tm && tm.data ? registrarMapa(tm.data) : null);
        if (!actual) return;
        let g = buscarGuardado(sprite);
        if (!g) {
            g = new SpriteGuardado(sprite, actual);
            guardados.push(g);
        }
        mostrar(g);
        g.lugar = actual;
        const i = acompanantes.indexOf(sprite);
        if (i >= 0) acompanantes.removeAt(i);
    }

    /**
     * Este sprite viaja con el jugador: al cruzar una puerta aparece al lado
     * de él en el lugar nuevo (mascotas, compañeros).
     */
    //% blockId=puertas_acompanante
    //% block="$sprite viaja con el jugador"
    //% sprite.shadow=variables_get sprite.defl=mySprite
    //% help=github:arcade-puertas-interact/docs/viaja-con-el-jugador
    //% group="Sprites de cada lugar" weight=34 blockGap=8
    export function viajaConElJugador(sprite: Sprite) {
        if (!sprite) return;
        iniciar();
        const g = buscarGuardado(sprite);
        if (g) {
            mostrar(g);
            guardados.removeAt(guardados.indexOf(g));
        }
        if (acompanantes.indexOf(sprite) < 0) acompanantes.push(sprite);
    }

    /**
     * Verdadero si es la primera vez que se entra a este lugar. Útil dentro de
     * "al entrar a" para crear los personajes de un lugar una sola vez.
     */
    //% blockId=puertas_primera_vez
    //% block="es la primera vez que entro a $mapa"
    //% mapa.shadow=tiles_tilemap_editor
    //% help=github:arcade-puertas-interact/docs/primera-vez
    //% group="Sprites de cada lugar" weight=32
    export function primeraVezEn(mapa: tiles.TileMapData): boolean {
        const m = buscarRegistrado(mapa);
        const i = mapasRegistrados.indexOf(m);
        if (i < 0) return true;
        return (visitas[i] || 0) <= 1;
    }

    /**
     * Cómo se usan las puertas: al pisarlas (lo normal en juegos vistos desde
     * arriba) o parándose en la puerta y apretando un botón (lo normal en
     * juegos de plataformas).
     */
    //% blockId=puertas_modo
    //% block="usar las puertas $modo"
    //% modo.defl=puertas.ModoPuerta.AlPisar
    //% help=github:arcade-puertas-interact/docs/usar-las-puertas
    //% group="Configurar" weight=85
    export function usarLasPuertas(modo: ModoPuerta) {
        iniciar();
        modoPuerta = modo;
    }

    /**
     * Verdadero si el jugador está parado en una puerta. Útil para mostrar
     * un aviso como "↑ entrar" cuando las puertas se usan con un botón.
     */
    //% blockId=puertas_en_puerta
    //% block="el jugador está en una puerta"
    //% help=github:arcade-puertas-interact/docs/en-una-puerta
    //% group="Eventos" weight=45
    export function jugadorEnPuerta(): boolean {
        return !!puertaDelJugador();
    }

    /**
     * Al cruzar una puerta, destruir los sprites de este tipo
     * (por ejemplo los NPC o enemigos del mapa anterior).
     */
    //% blockId=puertas_limpiar
    //% block="al cruzar una puerta destruir sprites de tipo $tipo"
    //% tipo.shadow=spritekind
    //% group="Configurar" weight=80
    export function limpiarAlCruzar(tipo: number) {
        if (tiposALimpiar.indexOf(tipo) < 0) tiposALimpiar.push(tipo);
    }

    /**
     * Cambia al tilemap indicado y coloca al jugador en esa posición,
     * igual que si hubiera cruzado una puerta.
     */
    //% blockId=puertas_ir_a
    //% block="ir a $mapa columna $col fila $fila"
    //% mapa.shadow=tiles_tilemap_editor
    //% group="Viajar" weight=70
    export function irA(mapa: tiles.TileMapData, col: number, fila: number) {
        iniciar();
        viajar(registrarMapa(mapa), col, fila);
    }

    /**
     * Se ejecuta cada vez que se carga este tilemap (al empezar el juego,
     * al cruzar una puerta o al cambiar el mapa desde el código).
     * Útil para crear NPCs, enemigos o cambiar la música de ese lugar.
     */
    //% blockId=puertas_al_entrar
    //% block="al entrar a $mapa"
    //% mapa.shadow=tiles_tilemap_editor
    //% group="Eventos" weight=60
    export function alEntrarA(mapa: tiles.TileMapData, handler: () => void) {
        iniciar();
        eventosEntrada.push(new EventoMapa(copiarMapa(mapa), handler));
        reidentificarMapaActual();
    }

    /**
     * Qué pasa al volver a entrar a un lugar donde ya se estuvo:
     * recordar lo que pasó (lo juntado no reaparece) o empezar de nuevo.
     */
    //% blockId=puertas_al_volver
    //% block="al volver a entrar a un lugar $modo"
    //% group="Configurar" weight=75
    export function alVolverAEntrar(modo: AlVolver) {
        modoAlVolver = modo;
    }

    /**
     * La próxima vez que se entre a este lugar, va a estar como al principio.
     */
    //% blockId=puertas_reiniciar
    //% block="reiniciar lugar $mapa"
    //% mapa.shadow=tiles_tilemap_editor
    //% group="Viajar" weight=65
    export function reiniciar(mapa: tiles.TileMapData) {
        const m = buscarRegistrado(mapa);
        const i = mapasRegistrados.indexOf(m);
        if (i < 0) return;
        mapasVivos[i] = null;
        olvidarSpritesDe(m);
        if (m !== mapaActual) visitas[i] = 0;
    }

    // destruye los sprites guardados (escondidos) de un lugar
    function olvidarSpritesDe(lugar: tiles.TileMapData) {
        for (let k = guardados.length - 1; k >= 0; k--) {
            const g = guardados[k];
            if (g.lugar === lugar && g.escondido) {
                g.sprite.destroy();
                guardados.removeAt(k);
            }
        }
    }

    /**
     * La próxima vez que se entre a cualquier lugar, va a estar como al principio.
     */
    //% blockId=puertas_reiniciar_todos
    //% block="reiniciar todos los lugares"
    //% group="Viajar" weight=64
    export function reiniciarTodos() {
        for (let i = 0; i < mapasVivos.length; i++) {
            mapasVivos[i] = null;
            olvidarSpritesDe(mapasRegistrados[i]);
            if (mapasRegistrados[i] !== mapaActual) visitas[i] = 0;
        }
    }

    /**
     * Borra todas las puertas y lo que se recordaba de cada lugar, para liberar
     * memoria al pasar a otro mundo. Después se conectan las puertas del mundo nuevo.
     * Los eventos "al entrar a" se mantienen.
     */
    //% blockId=puertas_borrar_todas
    //% block="borrar todas las puertas"
    //% group="Viajar" weight=63
    export function borrarTodas() {
        puertasRegistradas = [];
        mapasRegistrados = [];
        mapasVivos = [];
        objetosVistos = [];
        lugarDeObjeto = [];
        // los sprites escondidos de los otros lugares se destruyen (liberan memoria)
        for (const g of guardados) if (g.escondido) g.sprite.destroy();
        guardados = [];
        visitas = [];
        mapaActual = null;
        reidentificarMapaActual();
    }

    /**
     * Borra las puertas que salen de este mapa y lo que se recordaba de él.
     */
    //% blockId=puertas_borrar_de
    //% block="borrar puertas de $mapa"
    //% mapa.shadow=tiles_tilemap_editor
    //% group="Viajar" weight=62
    export function borrarPuertasDe(mapa: tiles.TileMapData) {
        const m = buscarRegistrado(mapa);
        if (!m) return;
        for (let i = puertasRegistradas.length - 1; i >= 0; i--) {
            if (puertasRegistradas[i].origen === m) puertasRegistradas.removeAt(i);
        }
        if (m !== mapaActual) mapasVivos[mapasRegistrados.indexOf(m)] = null;
    }

    /**
     * ¿El tilemap actual es este?
     */
    //% blockId=puertas_estoy_en
    //% block="estoy en $mapa"
    //% mapa.shadow=tiles_tilemap_editor
    //% group="Eventos" weight=50
    export function estoyEn(mapa: tiles.TileMapData): boolean {
        const tm = game.currentScene().tileMap;
        if (!tm || !tm.data) return false;
        if (tm.data === mapa) return true;
        const actual = mapaActual || buscarRegistrado(tm.data);
        return !!actual && actual === buscarRegistrado(mapa);
    }
}
