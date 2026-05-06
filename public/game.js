const socket = io();
const PALOS = ['oros', 'copas', 'espadas', 'bastos'];
const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
const SIMBOLOS = { oros: '\uD83E\uDE99', copas: '\uD83C\uDF77', espadas: '\u2694\uFE0F', bastos: '\uD83E\uDD62' };

let estadoActual = null;
let cartasSeleccionadas = new Set();

const $ = (sel) => document.querySelector(sel);

const ui = {
  lobby: $('#lobby'),
  game: $('#game'),
  lobbyInfo: $('#lobby-info'),
  lobbyPlayers: $('#lobby-players'),
  btnIniciar: $('#btn-iniciar'),
  turnInfo: $('#turn-info'),
  pozoCount: $('#pozo-count'),
  playersArea: $('#players-area'),
  lastPlay: $('#last-play'),
  lastPlayText: $('#last-play-text'),
  btnMentiroso: $('#btn-mentiroso'),
  myHand: $('#my-hand'),
  handCount: $('#hand-count'),
  playControls: $('#play-controls'),
  rangoSelect: $('#rango-select'),
  btnJugar: $('#btn-jugar'),
  messageArea: $('#message-area'),
  gameOver: $('#game-over'),
  winnerText: $('#winner-text'),
  btnReiniciar: $('#btn-reiniciar'),
  toastArea: $('#toast-area')
};

function toast(msg, dur) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  if (dur) t.style.animationDuration = '0.3s, 0.3s ' + (dur / 1000) + 's';
  ui.toastArea.appendChild(t);
  setTimeout(() => t.remove(), dur || 3000);
}

function cartaHTML(carta, seleccionada) {
  const div = document.createElement('div');
  div.className = 'card' + (seleccionada ? ' selected' : '');
  div.dataset.id = carta.id;
  div.innerHTML = '<span class="numero">' + carta.numero + '</span><span class="palo">' + SIMBOLOS[carta.palo] + '</span>';
  div.addEventListener('click', () => toggleCarta(carta.id));
  return div;
}

function toggleCarta(id) {
  if (!estadoActual || !estadoActual.soyTurno) return;
  if (cartasSeleccionadas.has(id)) cartasSeleccionadas.delete(id);
  else cartasSeleccionadas.add(id);
  renderMano();
}

function renderMano() {
  if (!estadoActual) return;
  ui.myHand.innerHTML = '';
  const mano = estadoActual.miMano || [];
  mano.sort((a, b) => {
    if (a.palo !== b.palo) return PALOS.indexOf(a.palo) - PALOS.indexOf(b.palo);
    return NUMEROS.indexOf(a.numero) - NUMEROS.indexOf(b.numero);
  });
  for (const carta of mano) {
    ui.myHand.appendChild(cartaHTML(carta, cartasSeleccionadas.has(carta.id)));
  }
  ui.handCount.textContent = mano.length;
  ui.btnJugar.disabled = cartasSeleccionadas.size === 0 || !estadoActual.soyTurno;
}

function renderRangoSelect() {
  ui.rangoSelect.innerHTML = '';
  for (const n of NUMEROS) {
    const opt = document.createElement('option');
    opt.value = n;
    opt.textContent = n;
    ui.rangoSelect.appendChild(opt);
  }
}

function renderJugadores() {
  if (!estadoActual) return;
  ui.playersArea.innerHTML = '';
  for (let i = 0; i < estadoActual.jugadores.length; i++) {
    const j = estadoActual.jugadores[i];
    const div = document.createElement('div');
    div.className = 'player-card';
    if (i === estadoActual.turno) div.classList.add('active');
    const soyYo = j.id === socket.id;
    if (soyYo) div.classList.add('mine');
    div.innerHTML = '<div class="player-name">' + j.nombre + (soyYo ? ' (tu)' : '') + '</div><div class="player-cards">' + j.cartasMano + ' cartas</div>';
    ui.playersArea.appendChild(div);
  }
  const turno = estadoActual.jugadores[estadoActual.turno];
  ui.turnInfo.textContent = 'Turno de: ' + turno.nombre;
}

function renderEstado() {
  if (!estadoActual) return;
  if (estadoActual.estado === 'jugando') {
    ui.lobby.classList.add('hidden');
    ui.game.classList.remove('hidden');
    ui.gameOver.classList.add('hidden');
    renderJugadores();
    renderMano();
    ui.pozoCount.textContent = estadoActual.pozoCartas;
    ui.playControls.classList.toggle('hidden', !estadoActual.soyTurno);
    ui.btnMentiroso.parentElement.classList.toggle('hidden', !estadoActual.ultimasCartasInfo || estadoActual.ultimasCartasInfo.jugador === estadoActual.jugadores.findIndex(j => j.id === socket.id));
    if (estadoActual.ultimasCartasInfo) {
      const j = estadoActual.jugadores[estadoActual.ultimasCartasInfo.jugador];
      ui.lastPlayText.textContent = j.nombre + ' declaro ' + estadoActual.ultimasCartasInfo.cantidad + ' carta(s) de ' + estadoActual.ultimasCartasInfo.rango;
      ui.lastPlay.classList.remove('hidden');
    } else {
      ui.lastPlay.classList.add('hidden');
    }
    renderRangoSelect();
    if (estadoActual.rangoDeclarado) {
      ui.rangoSelect.value = estadoActual.rangoDeclarado;
    }
  }
}

function renderLobby(jugadores) {
  ui.lobbyPlayers.innerHTML = '';
  if (jugadores) {
    for (const j of jugadores) {
      const div = document.createElement('div');
      div.className = 'lobby-player';
      div.textContent = j.nombre;
      ui.lobbyPlayers.appendChild(div);
    }
    ui.btnIniciar.disabled = jugadores.length < 2;
  }
}

socket.on('unido', (data) => {
  toast('Conectado como ' + data.nombre);
});

socket.on('estado', (data) => {
  estadoActual = data;
  renderEstado();
  if (data.estado === 'esperando') {
    ui.lobby.classList.remove('hidden');
    ui.game.classList.add('hidden');
    ui.lobbyInfo.textContent = 'Esperando jugadores... (' + data.jugadores.length + '/4)';
    renderLobby(data.jugadores);
  }
});

socket.on('juego_iniciado', () => {
  toast('Comienza el juego!');
});

socket.on('cartas_jugadas', (data) => {
  cartasSeleccionadas.clear();
});

socket.on('mentiroso_resultado', (data) => {
  toast(data.mensaje, 5000);
});

socket.on('juego_terminado', (data) => {
  ui.gameOver.classList.remove('hidden');
  const soyYo = estadoActual && estadoActual.jugadores[data.ganador] && estadoActual.jugadores[data.ganador].id === socket.id;
  ui.winnerText.textContent = soyYo ? 'GANASTE!' : data.nombre + ' gano!';
});

socket.on('juego_reiniciado', () => {
  estadoActual = null;
  cartasSeleccionadas.clear();
  ui.gameOver.classList.add('hidden');
  ui.lastPlay.classList.add('hidden');
  ui.lobby.classList.remove('hidden');
  ui.game.classList.add('hidden');
});

socket.on('error_msg', (data) => {
  toast(data.mensaje);
});

ui.btnIniciar.addEventListener('click', () => {
  socket.emit('iniciar_juego');
});

ui.btnJugar.addEventListener('click', () => {
  const rango = parseInt(ui.rangoSelect.value, 10);
  socket.emit('jugar_cartas', { cartas: Array.from(cartasSeleccionadas), rango });
  cartasSeleccionadas.clear();
});

ui.btnMentiroso.addEventListener('click', () => {
  if (confirm('Cantar MENTIROSO?')) {
    socket.emit('cantar_mentiroso');
  }
});

ui.btnReiniciar.addEventListener('click', () => {
  socket.emit('reiniciar');
});
