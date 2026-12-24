// Private race rooms. Knows nothing about sockets: a connection is anything with send(textOrBytes), so tests can fake a bad network.
import { randomBytes, randomInt } from 'node:crypto';
import { makeTerrain } from '../app/sim/terrain.js'; import { makeScenery } from '../app/sim/scenery.js'; import { EVENTS, rivals } from '../app/sim/race.js';
import { buildSpec, cleanDesign } from '../app/sim/kart.js'; import { VERSION, HZ, GO, SNAP, SEATS, CLASSES, powerOf, netRace, tickRace, snapshot, unpack, hold, prize } from '../app/sim/netplay.js';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', MAX_WAIT = 72, SILENT = 60, KEEP = 60, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), int = (x, a, b, d) => Number.isInteger(x) ? clamp(x, a, b) : d;
const cleanName = n => String(n ?? '').replace(/[\p{C}<>&"]/gu, '').trim().slice(0, 16) || 'Racer';

class Room {
  constructor(code, hub) { Object.assign(this, { code, hub, players: [], set: { event: 'city', tier: 0, laps: 2, bots: 0 }, phase: 'lobby', race: null, nextId: 1 }); }
  add(conn, m, now) { const p = { id: this.nextId++, token: randomBytes(16).toString('hex'), ready: false, conn: null, lost: 0 }; this.dress(p, m); this.players.push(p); this.attach(p, conn, now); return p; }
  dress(p, m) { p.name = cleanName(m.name); p.design = cleanDesign(m.design); p.spec = buildSpec(p.design); p.power = powerOf(p.spec); }
  attach(p, conn, now) { if (p.conn && p.conn !== conn) { p.conn.room = p.conn.player = null; p.conn.send(JSON.stringify({ t: 'bye', why: 'You joined from somewhere else.' })); } p.conn = conn; p.lost = 0; conn.room = this; conn.player = p; conn.send(JSON.stringify({ t: 'joined', code: this.code, id: p.id, token: p.token })); this.tell(); if (this.phase === 'race' && p.racer) { p.silent = 0; conn.send(this.raceMsg(p, now)); } }
  detach(p, now) { p.conn = null; p.lost = now; p.ready = false; this.tell(); }
  remove(p) { this.players = this.players.filter(q => q !== p); if (p.racer) p.racer.gone = true; if (p.conn) p.conn.room = p.conn.player = null; p.conn = null; if (!this.players.length) this.hub.rooms.delete(this.code); else this.tell(); }
  problem(p) { const c = CLASSES[this.set.tier]; return p.spec.problems.length ? 'Your kart will not run. Fix it in the garage.' : p.power > c.cap ? `Your kart makes ${p.power.toFixed(1)} hp per 100 kg. ${c.name} allows ${c.cap}.` : ''; }
  tell() { // everyone sees the same room
    const host = this.players[0]?.id, m = JSON.stringify({ t: 'room', code: this.code, phase: this.phase, set: this.set, host, players: this.players.map(p => ({ id: p.id, name: p.name, kart: p.design.name, hp: Math.round(p.spec.eng.peakP / 745.7), power: +p.power.toFixed(1), ready: p.ready, on: !!p.conn, problem: this.problem(p) })) }); for (const p of this.players) p.conn?.send(m); }
  message(p, m, now) {
    if (m.t === 'leave') return this.remove(p);
    if (this.phase === 'race') { if (m.t === 'kart') this.next = { ...this.next, [p.id]: m }; return; }
    if (m.t === 'kart') { this.dress(p, m); p.ready = false; }
    else if (m.t === 'ready') { const why = m.on && this.problem(p); if (why) return p.conn.send(JSON.stringify({ t: 'error', why })); p.ready = !!m.on; }
    else if (m.t === 'set' && p === this.players[0]) { const s = this.set; s.event = EVENTS.some(e => e.id === m.event) ? m.event : s.event; s.tier = int(m.tier, 0, 2, s.tier); s.laps = int(m.laps, 1, 5, s.laps); s.bots = int(m.bots, 0, 4, s.bots); for (const q of this.players) if (this.problem(q)) q.ready = false; }
    else if (m.t === 'start' && p === this.players[0]) { const here = this.players.filter(q => q.conn), wait = here.filter(q => q !== p && !q.ready), why = this.problem(p) || (wait.length ? `Waiting for ${wait.map(q => q.name).join(', ')}.` : here.length + this.set.bots < 2 ? 'Add a friend or an AI rival first.' : ''); if (why) return p.conn.send(JSON.stringify({ t: 'error', why })); return this.start(here, now); }
    else return;
    this.tell();
  }
  start(here, now) {
    const { event, tier, laps, bots } = this.set, foes = rivals(event, tier, randomInt(1, 30)).slice(0, Math.min(bots, SEATS - here.length)), grid = [...here]; for (let i = grid.length - 1; i > 0; i--) { const j = randomInt(i + 1); [grid[i], grid[j]] = [grid[j], grid[i]]; }
    this.entrants = [...foes.map(f => ({ bot: true, name: f.name, design: f.design, spec: f.spec, skill: f.skill, lane: f.lane })), ...grid.map((p, i) => ({ id: p.id, name: p.name, design: p.design, spec: p.spec, skill: .75, lane: (i % 4 - 1.5) * 1.6 }))];
    this.race = netRace(this.hub.ter, event, laps, tier, this.entrants); this.phase = 'race'; this.began = now; this.delay = 12; this.end = 0; this.humans = here.length;
    for (const p of here) { p.racer = this.race.racers.find(r => r.id === p.id); p.queue = new Map(); p.silent = 0; p.ready = false; p.conn.send(this.raceMsg(p, now)); } this.tell();
  }
  raceMsg(p, now) { const { event, tier, laps } = this.set; return JSON.stringify({ t: 'race', event, tier, laps: this.race.event.laps, tick: Math.max(0, Math.floor((now - this.began) * HZ)), me: this.race.racers.indexOf(p.racer), racers: this.entrants.map(({ spec, ...e }) => e) }); }
  input(p, b) { // [1][first tick, 4 bytes][4 bytes for each tick]
    if (this.phase !== 'race' || !p.racer || b.length < 9 || b.length > 5 + 240 * 4 || (b.length - 5) % 4) return; const from = new DataView(b.buffer, b.byteOffset).getUint32(1, true);
    for (let i = 0; i < (b.length - 5) / 4; i++) { const t = from + i; if (t >= this.race.t && t < this.race.t + 600) p.queue.set(t, unpack(b.subarray(5 + i * 4, 9 + i * 4))); }
  }
  update(now) {
    for (const p of [...this.players]) if (p.lost && now - p.lost > KEEP && (this.phase === 'lobby' || !this.players.some(q => q.conn))) this.remove(p);
    if (this.phase !== 'race' || !this.players.length) return; const race = this.race, want = Math.floor((now - this.began) * HZ), live = this.players.filter(p => p.racer && !p.racer.gone); let n = 0;
    while (race.t < want - this.delay && n++ < 480) {
      const t = race.t; if (t >= GO - 300 && this.delay < MAX_WAIT && live.some(p => p.conn && p.silent < SILENT && !p.queue.has(t))) { this.delay++; continue; } // someone's inputs are slow, so run a little further behind
      for (const r of race.racers) if (r.gone) r.auto = true;
      for (const p of live) { const r = p.racer, q = p.queue.get(t); if (q) { r.inp = q; p.silent = 0; p.queue.delete(t); } else { r.inp = hold(r.inp); p.silent++; } r.auto = p.silent > SILENT; } // the AI holds your place while you are gone
      tickRace(race, this.hub.ter, this.hub.near); this.onTick?.(race);
      for (const r of race.racers) if (r.done && !this.end) this.end = race.t + 60 * HZ;
      if (race.t % SNAP === 0) { const a = snapshot(race), b = new Uint8Array(a.buffer); for (const p of live) if (p.conn && !p.conn.busy?.()) p.conn.send(b); }
      if ((this.end && race.t >= this.end) || race.t > 900 * HZ || race.racers.every(r => r.done || r.bot && live.every(p => p.racer.done))) return this.finish();
    }
  }
  finish() {
    const rows = this.race.order().map((r, i) => ({ id: r.id || 0, name: r.name, kart: r.design.name, hp: Math.round(r.spec.eng.peakP / 745.7), time: r.done || 0, health: +r.s.health.toFixed(3), pay: r.id && r.done ? prize(this.set.tier, i + 1, this.humans) : 0 })); this.last = rows;
    this.phase = 'lobby'; this.race = null; for (const p of this.players) { p.racer = p.queue = null; const m = this.next?.[p.id]; if (m) this.dress(p, m); if (!p.conn) p.lost ||= 1; } this.next = null; const m = JSON.stringify({ t: 'result', event: this.set.event, tier: this.set.tier, rows }); for (const p of this.players) p.conn?.send(m); this.tell();
  }
}

export class Hub {
  constructor({ maxRooms = 100 } = {}) { this.ter = makeTerrain(); this.near = makeScenery(this.ter).near; this.rooms = new Map(); this.maxRooms = maxRooms; }
  message(conn, raw, now) {
    if (typeof raw !== 'string') { if (raw[0] === 1 && conn.player) conn.room.input(conn.player, raw); return; }
    let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; const no = why => conn.send(JSON.stringify({ t: 'error', why, fatal: true }));
    if (conn.room) return conn.room.message(conn.player, m, now);
    if (!['create', 'join', 'rejoin'].includes(m.t)) return; if (m.v !== VERSION) return no('Your game and this room are different versions. Update both to the newest one.');
    if (m.t === 'create') { if (this.rooms.size >= this.maxRooms) return no('This server is full. Try again in a few minutes.'); let code; do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (this.rooms.has(code)); const r = new Room(code, this); this.rooms.set(code, r); r.add(conn, m, now); return; }
    const room = this.rooms.get(String(m.code || '').toUpperCase()); if (!room) return no('No room has that code. Check it with your friend.');
    if (m.t === 'rejoin') { const p = room.players.find(q => q.token === m.token); return p ? room.attach(p, conn, now) : no('That room has moved on without you. Join again with the code.'); }
    if (room.players.length >= SEATS) return no('That room is full.'); room.add(conn, m, now);
  }
  closed(conn, now) { if (conn.room && conn.player?.conn === conn) conn.room.detach(conn.player, now); }
  update(now) { for (const r of [...this.rooms.values()]) r.update(now); }
}
