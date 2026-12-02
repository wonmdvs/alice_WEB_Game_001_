const C = require('./shared/constants');
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const point = (pad = 55) => ({
  x: pad + Math.random() * (C.WIDTH - 2 * pad),
  y: pad + Math.random() * (C.HEIGHT - 2 * pad)
});
const byNearest = (from, items) => items.reduce((best, p) =>
  !best || distance(from, p) < distance(from, best) ? p : best, null);

function spacedPoint(others, spacing) {
  let candidate;
  for (let i = 0; i < 100; i++) {
    candidate = point(80);
    if (others.every(p => distance(p, candidate) >= spacing)) break;
  }
  return candidate;
}

function createShark(game, type) {
  const living = game.players.filter(p => p.alive);
  const pos = spacedPoint(living, 375);
  game.sharks.push({
    ...pos, id: game.sharks.length, type, angle: Math.random() * Math.PI * 2,
    radius: C[type.toUpperCase()].radius, phase: 'swim', timer: 0, goal: point()
  });
}

function createGame(roster) {
  const game = { time: 0, nextSpawn: 30, players: [], sharks: [], items: [] };
  for (const member of roster) {
    game.players.push({
      ...member, ...spacedPoint(game.players, 170), vx: 0, vy: 0, angle: 0,
      oxygen: C.OXYGEN, score: 0, alive: true, empty: 0, survived: 0,
      input: { x: 0, y: 0, boost: false }, boosting: false, lastBoost: -100
    });
  }
  for (let i = 0; i < C.AIR_COUNT + C.PEARLS; i++) {
    game.items.push({ ...spacedPoint(game.items, 145), id: i,
      type: i < C.AIR_COUNT ? 'air' : 'pearl', ready: 0 });
  }
  createShark(game, 'patrol');
  createShark(game, 'patrol');
  return game;
}

function botInput(p, game) {
  const shark = byNearest(p, game.sharks);
  const supplies = game.items.filter(i => !i.ready && i.type === (p.oxygen < 69 ? 'air' : 'pearl'));
  const goal = byNearest(p, supplies);
  let angle = goal ? angleTo(p, goal) : p.angle;
  const danger = shark && distance(p, shark) < 235;
  if (danger) {
    let bestScore = -Infinity;
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const next = { x: clamp(p.x + Math.cos(a) * 190, 20, C.WIDTH - 20),
        y: clamp(p.y + Math.sin(a) * 190, 20, C.HEIGHT - 20) };
      const score = Math.min(...game.sharks.map(s => distance(next, s))) - (goal ? distance(goal, next) * 0.15 : 0);
      if (score > bestScore) { bestScore = score; angle = a; }
    }
  }
  return { x: Math.cos(angle), y: Math.sin(angle), boost: danger && distance(p, shark) < 135 && p.oxygen > 30 };
}

function eliminate(game, p, reason) {
  if (!p.alive) return false;
  p.alive = false;
  p.boosting = false;
  p.survived = game.time;
  p.reason = reason;
  return true;
}

function movePlayer(game, p, dt, events) {
  const input = p.bot ? botInput(p, game) : p.input;
  const magnitude = Math.hypot(input.x, input.y);
  p.boosting = input.boost && magnitude > 0 && p.oxygen >= C.BOOST_MIN;
  if (p.boosting) p.lastBoost = game.time;
  const speed = p.boosting ? C.BOOST_SPEED : C.SPEED * (p.oxygen <= 0 ? 0.6 : 1);
  const accel = 1 - Math.exp(-dt * (magnitude ? 6.5 : 4.5));
  p.vx += (speed * input.x / Math.max(1, magnitude) - p.vx) * accel;
  p.vy += (speed * input.y / Math.max(1, magnitude) - p.vy) * accel;
  if (Math.hypot(p.vx, p.vy) > 3) p.angle = Math.atan2(p.vy, p.vx);
  p.x = clamp(p.x + p.vx * dt, C.RADIUS, C.WIDTH - C.RADIUS);
  p.y = clamp(p.y + p.vy * dt, C.RADIUS, C.HEIGHT - C.RADIUS);
  p.oxygen = Math.max(0, p.oxygen - (p.boosting ? C.BOOST_DRAIN : C.DRAIN) * dt);
  for (const item of game.items) {
    if (item.ready || distance(p, item) > C.RADIUS + 12) continue;
    if (item.type === 'air') {
      p.oxygen = Math.min(C.OXYGEN, p.oxygen + C.AIR_GAIN);
      item.ready = game.time + C.AIR_DELAY;
    } else {
      p.score += C.POINTS;
      Object.assign(item, spacedPoint(game.players, 90));
    }
    events.push({ event: 'pickup', id: p.id, type: item.type });
  }
  p.empty = p.oxygen <= 0 ? p.empty + dt : 0;
  if (p.empty >= C.GRACE && eliminate(game, p, 'oxygen')) events.push({ event: 'player_eliminated', id: p.id, reason: 'oxygen' });
}

function swim(s, angle, speed, dt, locked = false) {
  const diff = Math.atan2(Math.sin(angle - s.angle), Math.cos(angle - s.angle));
  s.angle += locked ? diff : diff * (1 - Math.exp(-dt * 4));
  s.x = clamp(s.x + Math.cos(s.angle) * speed * dt, s.radius, C.WIDTH - s.radius);
  s.y = clamp(s.y + Math.sin(s.angle) * speed * dt, s.radius, C.HEIGHT - s.radius);
}

function updateShark(s, living, game, dt) {
  const target = byNearest(s, living);
  if (!target) return;
  if (s.type === 'dash' && s.phase !== 'swim') {
    s.timer -= dt;
    if (s.phase === 'dash') swim(s, s.angle, C.DASH.speed, dt, true);
    if (s.phase === 'rest') swim(s, s.angle, 70 * Math.max(0, s.timer / C.DASH.rest), dt, true);
    if (s.timer <= 0) {
      if (s.phase === 'charge') { s.phase = 'dash'; s.timer = C.DASH.duration; }
      else if (s.phase === 'dash') { s.phase = 'rest'; s.timer = C.DASH.rest; }
      else s.phase = 'swim';
    }
    return;
  }
  if (s.type === 'dash' && distance(s, target) < 570) {
    s.angle = angleTo(s, target);
    s.phase = 'charge';
    s.timer = C.DASH.charge;
    return;
  }
  if (s.type === 'hunter') {
    const priority = p => p.oxygen - (game.time - p.lastBoost < 4 ? 110 : 0);
    const prey = living.reduce((best, p) => priority(p) < priority(best) ? p : best);
    return swim(s, angleTo(s, prey), C.HUNTER.speed, dt);
  }
  if (s.type === 'patrol' && distance(s, target) <= C.PATROL.range)
    return swim(s, angleTo(s, target), C.PATROL.chase, dt);
  if (distance(s, s.goal) < 75) s.goal = point();
  swim(s, angleTo(s, s.goal), C.PATROL.cruise, dt);
}

function step(game, dt) {
  game.time += dt;
  const events = [];
  for (const item of game.items) {
    if (item.ready && game.time >= item.ready) Object.assign(item, spacedPoint(game.players, 80), { ready: 0 });
  }
  for (const p of game.players) if (p.alive) movePlayer(game, p, dt, events);
  if (game.time >= game.nextSpawn && game.sharks.length < C.MAX_SHARKS) {
    const n = game.nextSpawn / 30;
    createShark(game, n === 2 ? 'hunter' : n === 1 || n % 2 === 0 ? 'dash' : 'patrol');
    game.nextSpawn += 30;
  }
  for (const s of game.sharks) {
    const living = game.players.filter(p => p.alive);
    updateShark(s, living, game, dt);
    for (const p of living) {
      if (distance(s, p) <= s.radius + C.RADIUS && eliminate(game, p, 'shark'))
        events.push({ event: 'player_eliminated', id: p.id, reason: 'shark' });
    }
  }
  return events;
}

function finished(g) {
  return g.time >= C.SECONDS - 1e-7 || g.players.filter(p => p.alive).length <= (g.players.length === 1 ? 0 : 1);
}
function rankings(g) {
  return g.players.map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot,
    alive: p.alive, survived: Math.min(C.SECONDS, p.alive ? g.time : p.survived), score: p.score }))
    .sort((a, b) => Number(b.alive) - Number(a.alive) || b.survived - a.survived || b.score - a.score);
}
function snapshot(g) {
  return { time: g.time, players: g.players.map(({ id, name, color, x, y, angle, oxygen, alive, boosting, score, empty }) =>
    ({ id, name, color, x, y, angle, oxygen, alive, boosting, score, empty })),
    sharks: g.sharks.map(({ id, type, x, y, angle, phase }) => ({ id, type, x, y, angle, phase })),
    items: g.items.filter(i => !i.ready).map(({ id, x, y, type }) => ({ id, x, y, type })) };
}
module.exports = { createGame, step, finished, eliminate, rankings, snapshot };
