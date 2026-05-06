const { crearBaraja, barajar, repartir, cartaATexto, NUMEROS, SIMBOLOS } = require('./deck');

const MAX_JUGADORES = 4;
const MIN_JUGADORES = 2;

class MentirosoGame {
  constructor(io) {
    this.io = io;
    this.jugadores = [];
    this.manos = [];
    this.pozo = [];
    this.turnoActual = 0;
    this.rangoDeclarado = null;
    this.cartasJugadas = [];
    this.estado = 'esperando';
    this.ultimasCartasInfo = null;
  }

  agregarJugador(socket) {
    if (this.jugadores.length >= MAX_JUGADORES) return false;
    const jugador = {
      id: socket.id,
      nombre: 'Jugador ' + (this.jugadores.length + 1),
      socket
    };
    this.jugadores.push(jugador);
    socket.emit('unido', { id: socket.id, nombre: jugador.nombre, posicion: this.jugadores.length - 1 });
    this.broadcastEstado();
    return true;
  }

  eliminarJugador(socketId) {
    const idx = this.jugadores.findIndex(j => j.id === socketId);
    if (idx === -1) return;
    this.jugadores.splice(idx, 1);
    if (this.jugadores.length === 0) this.estado = 'esperando';
    this.broadcastEstado();
  }

  iniciarJuego() {
    if (this.jugadores.length < MIN_JUGADORES || this.estado === 'jugando') return;
    const baraja = barajar(crearBaraja());
    this.manos = repartir(baraja, this.jugadores.length);
    this.pozo = [];
    this.turnoActual = 0;
    this.rangoDeclarado = null;
    this.cartasJugadas = [];
    this.estado = 'jugando';
    this.ultimasCartasInfo = null;
    this.broadcast('juego_iniciado', { mensaje: 'Comienza el juego!' });
    this.broadcastEstado();
  }

  siguienteTurno() {
    const start = this.turnoActual;
    let i = (this.turnoActual + 1) % this.jugadores.length;
    while (i !== start) {
      if (this.manos[i] && this.manos[i].length > 0) {
        this.turnoActual = i;
        return;
      }
      i = (i + 1) % this.jugadores.length;
    }
    this.turnoActual = i;
  }

  jugarCartas(socketId, cartasIds, rango) {
    if (this.estado !== 'jugando') return { error: 'Juego no iniciado' };
    const idxJugador = this.jugadores.findIndex(j => j.id === socketId);
    if (idxJugador !== this.turnoActual) return { error: 'No es tu turno' };

    const mano = this.manos[idxJugador];
    const cartas = cartasIds.map(id => mano.find(c => c.id === id)).filter(Boolean);
    if (cartas.length === 0) return { error: 'Cartas invalidas' };

    if (this.rangoDeclarado === null) {
      if (!NUMEROS.includes(rango)) return { error: 'Rango invalido' };
    } else {
      if (rango !== this.rangoDeclarado) return { error: 'Debes declarar ' + this.rangoDeclarado };
    }

    for (const carta of cartas) {
      const ci = mano.findIndex(c => c.id === carta.id);
      if (ci !== -1) mano.splice(ci, 1);
    }

    this.cartasJugadas = cartas;
    this.rangoDeclarado = rango;
    this.ultimasCartasInfo = { jugador: idxJugador, rango, cantidad: cartas.length };

    this.broadcast('cartas_jugadas', {
      jugador: idxJugador,
      nombre: this.jugadores[idxJugador].nombre,
      cantidad: cartas.length,
      rango: rango
    });

    this.siguienteTurno();
    this.broadcastEstado();
    return { ok: true };
  }

  cantarMentiroso(socketIdCantor) {
    if (this.estado !== 'jugando') return { error: 'Juego no iniciado' };
    if (!this.ultimasCartasInfo) return { error: 'No hay cartas que verificar' };

    const idxCantor = this.jugadores.findIndex(j => j.id === socketIdCantor);
    const idxJugador = this.ultimasCartasInfo.jugador;
    if (idxCantor === idxJugador) return { error: 'No puedes cantarte a ti mismo' };

    const rangoDeclarado = this.ultimasCartasInfo.rango;
    const todasVerdaderas = this.cartasJugadas.every(c => c.numero === rangoDeclarado);
    const nombreCantor = this.jugadores[idxCantor].nombre;
    const nombreJugador = this.jugadores[idxJugador].nombre;

    if (todasVerdaderas) {
      this.manos[idxCantor].push(...this.cartasJugadas);
      this.broadcast('mentiroso_resultado', {
        canto: idxCantor, acusado: idxJugador, verdad: true,
        cartas: this.cartasJugadas.map(cartaATexto), rango: rangoDeclarado,
        mensaje: nombreCantor + ' canto mentira pero ' + nombreJugador + ' decia la verdad. ' + nombreCantor + ' se lleva el pozo.'
      });
    } else {
      this.manos[idxJugador].push(...this.cartasJugadas);
      this.broadcast('mentiroso_resultado', {
        canto: idxCantor, acusado: idxJugador, verdad: false,
        cartas: this.cartasJugadas.map(cartaATexto), rango: rangoDeclarado,
        mensaje: nombreJugador + ' era mentiroso. Se lleva el pozo.'
      });
    }

    this.cartasJugadas = [];
    this.rangoDeclarado = null;
    this.ultimasCartasInfo = null;

    const ganador = this.manos.findIndex(m => m.length === 0);
    if (ganador !== -1) {
      this.estado = 'terminado';
      this.broadcast('juego_terminado', { ganador, nombre: this.jugadores[ganador].nombre });
    } else {
      this.turnoActual = idxCantor;
      this.broadcastEstado();
    }
    return { ok: true };
  }

  getStateForPlayer(socketId) {
    const idx = this.jugadores.findIndex(j => j.id === socketId);
    if (idx === -1) return null;
    return {
      estado: this.estado,
      jugadores: this.jugadores.map((j, i) => ({
        id: j.id,
        nombre: j.nombre,
        cartasMano: this.manos[i] ? this.manos[i].length : 0
      })),
      miMano: this.manos[idx] || [],
      turno: this.turnoActual,
      rangoDeclarado: this.rangoDeclarado,
      pozoCartas: this.pozo.length + this.cartasJugadas.length,
      ultimasCartasInfo: this.ultimasCartasInfo,
      soyTurno: this.turnoActual === idx
    };
  }

  broadcast(evento, datos) {
    this.io.emit(evento, datos);
  }

  broadcastEstado() {
    for (const jugador of this.jugadores) {
      jugador.socket.emit('estado', this.getStateForPlayer(jugador.id));
    }
  }

  configurarSockets() {
    this.io.on('connection', (socket) => {
      if (this.jugadores.length >= MAX_JUGADORES) {
        socket.emit('error_msg', { mensaje: 'Mesa llena' });
        socket.disconnect();
        return;
      }

      this.agregarJugador(socket);
      console.log('Jugador conectado:', socket.id, 'Total:', this.jugadores.length);

      socket.on('iniciar_juego', () => {
        this.iniciarJuego();
      });

      socket.on('jugar_cartas', (data) => {
        const resultado = this.jugarCartas(socket.id, data.cartas, data.rango);
        if (resultado.error) socket.emit('error_msg', { mensaje: resultado.error });
      });

      socket.on('cantar_mentiroso', () => {
        const resultado = this.cantarMentiroso(socket.id);
        if (resultado.error) socket.emit('error_msg', { mensaje: resultado.error });
      });

      socket.on('reiniciar', () => {
        this.estado = 'esperando';
        this.manos = [];
        this.pozo = [];
        this.rangoDeclarado = null;
        this.cartasJugadas = [];
        this.ultimasCartasInfo = null;
        this.broadcast('juego_reiniciado', {});
        this.broadcastEstado();
      });

      socket.on('disconnect', () => {
        this.eliminarJugador(socket.id);
        console.log('Jugador desconectado:', socket.id, 'Total:', this.jugadores.length);
      });
    });
  }
}

module.exports = { MentirosoGame, MAX_JUGADORES, MIN_JUGADORES };
