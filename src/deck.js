const PALOS = ['oros', 'copas', 'espadas', 'bastos'];
const NUMEROS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
const SIMBOLOS = { oros: '🪙', copas: '🍷', espadas: '⚔️', bastos: '🥢' };

function crearBaraja() {
  const baraja = [];
  for (const palo of PALOS) {
    for (const numero of NUMEROS) {
      baraja.push({ palo, numero, id: `${palo}-${numero}` });
    }
  }
  return baraja;
}

function barajar(baraja) {
  const mezclada = [...baraja];
  for (let i = mezclada.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [mezclada[i], mezclada[j]] = [mezclada[j], mezclada[i]];
  }
  return mezclada;
}

function repartir(baraja, numJugadores) {
  const manos = Array.from({ length: numJugadores }, () => []);
  baraja.forEach((carta, i) => {
    manos[i % numJugadores].push(carta);
  });
  return manos;
}

function cartaATexto(carta) {
  return `${carta.numero} de ${carta.palo}`;
}

module.exports = {
  PALOS,
  NUMEROS,
  SIMBOLOS,
  crearBaraja,
  barajar,
  repartir,
  cartaATexto
};
