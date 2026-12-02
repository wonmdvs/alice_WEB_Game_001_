const express = require('express');
const http = require('node:http');
const path = require('node:path');
const { randomInt } = require('node:crypto');
const { Server } = require('socket.io');
const C = require('./shared/constants');
const World = require('./game');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { maxHttpBufferSize: 8192 });
app.use(express.static(path.join(__dirname, 'public')));
app.get('/shared/constants.js', (_, res) => res.sendFile(path.join(__dirname, 'shared/constants.js')));
const rooms = new Map();

function roster(r) {
  const bots = r.bots ? Array.from({ length: C.BOTS }, (_, i) => ({
    id: 'bot-' + i, name: ['버블', '산호', '해파리', '소라'][i], color: C.COLORS[(i + 1) % 6], bot: true
  })) : [];
  return [...r.members.values(), ...bots];
}
function publishRoom(r) {
  io.to(r.code).emit('room_updated', { code: r.code, host: r.host, members: roster(r), bots: r.bots, phase: r.phase });
}
function begin(r) {
  r.game = World.createGame(roster(r));
  r.phase = 'playing';
  publishRoom(r);
  io.to(r.code).emit('game_started', World.snapshot(r.game));
}
function finish(r) {
  r.phase = 'result';
  publishRoom(r);
  io.to(r.code).emit('game_over', World.rankings(r.game));
}
function leave(socket) {
  const r = rooms.get(socket.data.code);
  if (!r) return;
  socket.leave(r.code);
  socket.data.code = null;
  r.members.delete(socket.id);
  if (!r.members.size) { rooms.delete(r.code); return; }
  if (r.host === socket.id) r.host = r.members.keys().next().value;
  if (r.phase === 'playing') {
    const p = r.game.players.find(p => p.id === socket.id);
    if (p && World.eliminate(r.game, p, 'leave')) {
      io.to(r.code).emit('player_eliminated', { id: p.id, reason: 'leave' });
      io.to(r.code).emit('game_snapshot', World.snapshot(r.game));
    }
    if (World.finished(r.game)) return finish(r);
  }
  publishRoom(r);
}
function newRoom(host) {
  if (rooms.size >= 10000) return null;
  let code;
  do { code = String(randomInt(10000)).padStart(4, '0'); } while (rooms.has(code));
  const r = { code, host, members: new Map(), bots: false, phase: 'waiting', game: null };
  rooms.set(code, r);
  return r;
}

io.on('connection', socket => {
  const room = () => rooms.get(socket.data.code);
  const fail = message => socket.emit('game_error', message);
  function enter(mode, data) {
    if (room()) return;
    const profile = data && typeof data === 'object' ? data : {};
    let r;
    if (mode === 'join') {
      r = rooms.get(String(profile.code));
      if (!r) return fail('해당 코드의 방을 찾을 수 없습니다.');
      if (r.phase !== 'waiting') return fail('이미 라운드가 시작된 방입니다.');
      if (roster(r).length >= C.CAPACITY) return fail('방이 가득 찼습니다.');
    } else {
      if (mode === 'quick') r = [...rooms.values()].find(r => r.phase === 'waiting' && roster(r).length < C.CAPACITY);
      r ||= newRoom(socket.id);
      if (!r) return fail('현재 생성할 수 있는 방이 없습니다.');
    }
    const name = typeof profile.name === 'string' && profile.name.trim() ?
      Array.from(profile.name.trim()).slice(0, 12).join('') : '다이버 ' + randomInt(100, 1000);
    r.members.set(socket.id, { id: socket.id, name, color: C.COLORS.includes(profile.color) ? profile.color : C.COLORS[0], bot: false });
    socket.data.code = r.code;
    socket.join(r.code);
    publishRoom(r);
  }
  socket.on('create_room', data => enter('create', data));
  socket.on('join_room', data => enter('join', data));
  socket.on('quick_join', data => enter('quick', data));
  socket.on('set_bots', enabled => {
    const r = room();
    if (!r || r.host !== socket.id || r.phase !== 'waiting') return;
    if (enabled && r.members.size + C.BOTS > C.CAPACITY) return fail('봇 4명이 들어갈 자리가 필요합니다.');
    r.bots = enabled === true;
    publishRoom(r);
  });
  socket.on('start_game', () => {
    const r = room();
    if (r?.host === socket.id && r.phase === 'waiting') begin(r);
  });
  socket.on('restart_game', () => {
    const r = room();
    if (r?.host === socket.id && r.phase === 'result') begin(r);
  });
  socket.on('player_input', input => {
    const r = room();
    if (r?.phase !== 'playing' || !input || !Number.isFinite(input.x) || !Number.isFinite(input.y)) return;
    const p = r.game.players.find(p => p.id === socket.id);
    if (p?.alive) p.input = { x: Math.max(-1, Math.min(1, input.x)), y: Math.max(-1, Math.min(1, input.y)), boost: input.boost === true };
  });
  socket.on('leave_room', () => { leave(socket); socket.emit('room_left'); });
  socket.on('disconnect', () => leave(socket));
});

let last = performance.now(), accumulated = 0;
setInterval(() => {
  const now = performance.now();
  accumulated += Math.min((now - last) / 1000, 0.25);
  last = now;
  const ticks = Math.floor(accumulated * C.HZ);
  if (!ticks) return;
  accumulated -= ticks / C.HZ;
  for (const r of rooms.values()) {
    if (r.phase !== 'playing') continue;
    for (let i = 0; i < ticks; i++) {
      for (const event of World.step(r.game, 1 / C.HZ)) io.to(r.code).emit(event.event, event);
      if (World.finished(r.game)) break;
    }
    io.to(r.code).emit('game_snapshot', World.snapshot(r.game));
    if (World.finished(r.game)) finish(r);
  }
}, 1000 / C.HZ);

const port = process.env.PORT || 3000;
server.listen(port, () => console.log('Deep Dive: Shark Escape — http://localhost:' + server.address().port));
