// ⚠️ NOTE: Do NOT kill all node processes when stopping the game!
// Only stop the specific server process. Killing all processes can cause issues.

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { MentirosoGame, MAX_JUGADORES, MIN_JUGADORES } = require('./src/game');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const game = new MentirosoGame(io);
game.configurarSockets();

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('Servidor corriendo en http://localhost:' + PORT);
  console.log('Accede desde tu red local con: http://<TU_IP>:' + PORT);
  console.log('Jugadores maximos:', MAX_JUGADORES);
  console.log('Jugadores minimos:', MIN_JUGADORES);
});
