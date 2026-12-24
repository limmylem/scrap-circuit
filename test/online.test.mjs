import test from 'node:test'; import assert from 'node:assert/strict';
import { Hub } from '../server/rooms.js'; import { serve } from '../server/server.js'; import WebSocket from 'ws';
import { VERSION, HZ, GO, Predictor, netRace, pack, unpack, snapshot, restore, tickRace } from '../app/sim/netplay.js'; import { STARTER, buildSpec, cleanDesign, kit } from '../app/sim/kart.js'; import { rng } from '../app/sim/terrain.js';
const say = m => JSON.stringify({ v: VERSION, ...m }), hub = new Hub();

// A pretend internet in pretend time: every message is late, some much later (a lost packet has to be sent again), and order is kept.
export const other = i => cleanDesign({ ...STARTER, parts: { ...STARTER.parts, flywheel: { id: 'flywheel.' + ['light', 'mid', 'heavy'][i % 3], t: 0, q: i / 10 }, pistons: { ...STARTER.parts.pistons, q: .3 + i / 20 } } });
function world({ delay = 0, jitter = 0, loss = 0, seed = 7, h = hub } = {}) {
  const R = rng(seed), W = { now: 1000, mail: [], people: [], h };
  const link = deliver => { let last = 0; return d => { let t = W.now + delay + R() * jitter; while (R() < loss) t += delay * 2 + .05; last = t = Math.max(last, t); W.mail.push([t, () => deliver(typeof d === 'string' ? d : d.slice())]); }; };
  W.person = (name, design = STARTER) => {
    const p = { name, design, rooms: null, errors: [], fixes: [], on: true };
    p.dial = first => { const c = { send: link(d => p.conn === c && p.hear(d)) }; p.conn = c; p.on = true; p.up = link(d => c.dead || h.message(c, d, W.now)); p.up(first); };
    p.drop = () => { const c = p.conn; p.conn = null; p.on = false; c.dead = true; h.closed(c, W.now); };
    p.send = m => p.up(say(m)); p.back = () => p.dial(say({ t: 'rejoin', code: p.code, token: p.token }));
    p.hear = d => { if (typeof d !== 'string') { const a = new Float32Array(d.buffer.slice(d.byteOffset, d.byteOffset + d.length)); if (!p.sim) return; p.sim.receive(a, W.now); if (p.sim.race.t > GO) p.fixes.push(p.sim.fix); return; }
      const m = JSON.parse(d); if (m.t === 'joined') Object.assign(p, { code: m.code, token: m.token, id: m.id }); if (m.t === 'room') p.room = m; if (m.t === 'error') p.errors.push(m.why); if (m.t === 'result') { p.result = m; p.sim = null; }
      if (m.t === 'race') { const race = netRace(h.ter, m.event, m.laps, m.tier, m.racers.map(r => ({ ...r, spec: buildSpec(r.design) }))); p.sim = new Predictor(race, m.me, h.ter, h.near, W.now, m.tick); p.starts = (p.starts || 0) + 1; } };
    p.play = () => { const s = p.sim; if (!s || !p.on) return; const r = s.me, c = r.done || s.race.t < GO ? { throttle: 0, brake: 0, steer: 0 } : s.race.drive({ ...r, s: r.s, ctl: {}, stuck: 0, skill: p.skill || .8 }, 1 / HZ); const m = s.advance(W.now, () => c); if (m) p.up(m); };
    W.people.push(p); return p; };
  W.run = (secs, until = () => false) => { for (const end = W.now + secs; W.now < end && !until();) { W.now += 1 / 60; W.mail.sort((a, b) => a[0] - b[0]); while (W.mail.length && W.mail[0][0] <= W.now) W.mail.shift()[1](); h.update(W.now); for (const p of W.people) p.play(); } };
  W.gather = (n, set = {}) => { const a = W.person('P0'); a.dial(say({ t: 'create', name: 'P0', design: STARTER })); W.run(3, () => a.code); for (let i = 1; i < n; i++) W.person('P' + i).dial(say({ t: 'join', code: a.code, name: 'P' + i, design: other(i) })); W.run(3, () => W.people.every(p => p.code)); a.send({ t: 'set', event: 'city', tier: 0, laps: 1, bots: 0, ...set }); for (const p of W.people) p !== a && p.send({ t: 'ready', on: true }); W.run(3, () => a.room.players.slice(1).every(p => p.ready) && a.room.set.event === (set.event || 'city')); a.send({ t: 'start' }); W.run(3, () => W.people.every(p => p.sim)); return a; };
  return W;
}
const agree = W => { const r = JSON.stringify(W.people[0].result.rows); for (const p of W.people) assert.equal(JSON.stringify(p.result.rows), r); };
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)] || 0;

test('a race sent through the network packing comes back the same', () => {
  const mk = () => netRace(hub.ter, 'city', 1, 1, [0, 1, 2, 3].map(i => ({ name: 'k' + i, spec: buildSpec(other(i)), skill: .8, lane: i - 1.5 }))), a = mk(), b = mk(); for (const r of a.racers) r.auto = true;
  for (let i = 0; i < GO + 1200; i++) tickRace(a, hub.ter, hub.near); restore(b, snapshot(a)); for (let i = 0; i < 60; i++) { tickRace(a, hub.ter, hub.near); tickRace(b, hub.ter, hub.near); }
  a.racers.forEach((r, i) => assert.ok(Math.hypot(r.s.x - b.racers[i].s.x, r.s.z - b.racers[i].s.z) < .01)); for (const i of [{ throttle: 1, brake: .5, steer: -1, up: 1 }, { throttle: NaN, brake: 9, steer: 'x', hand: 1 }]) assert.deepEqual(unpack(pack(i)), unpack(pack(unpack(pack(i)))));
});
test('eight players race over a bad connection and all see the same result', () => {
  const W = world({ delay: .15, jitter: .03, loss: .02 }); W.gather(8); W.run(400, () => W.people.every(p => p.result)); agree(W); const rows = W.people[0].result.rows, f = W.people.flatMap(p => p.fixes);
  console.log(rows.map(r => `${r.name} ${r.time.toFixed(1)}`).join(' | '), 'correction median', pct(f, .5).toFixed(3), '95%', pct(f, .95).toFixed(2), 'm'); assert.ok(rows.every(r => r.time > 0)); assert.ok(f.length > 5000); assert.ok(pct(f, .5) < .05 && pct(f, .95) < 1.5); assert.equal(rows[0].pay, 350);
});
test('your own kart needs no correction when nobody touches it', () => { const W = world({ delay: .1, jitter: .02 }), a = W.gather(1, { bots: 1 }); W.run(200, () => a.result); assert.ok(a.fixes.length > 500); console.log('worst', Math.max(...a.fixes).toFixed(3)); assert.ok(pct(a.fixes, .98) < .02); assert.equal(a.result.rows.find(r => r.id).pay, 0, 'no prize for beating only AI'); });
test('a dropped player keeps their place and can come back', () => {
  const W = world({ delay: .05 }); W.gather(3); W.run(20); const p = W.people[2], before = p.sim.me.prog; p.drop(); W.run(1); assert.equal(W.people[0].room.players[2].on, false); W.run(9); p.back(); W.run(1); assert.equal(p.starts, 2); assert.ok(p.sim.me.prog > before + 5, 'the AI kept driving'); W.run(1.5); assert.equal(p.sim.me.auto, false, 'back in control'); assert.ok(pct(p.fixes.slice(-10), .5) < .1);
  W.run(300, () => W.people.every(q => q.result)); agree(W); assert.ok(p.result.rows.find(r => r.id === p.id).time > 0);
});
test('leaving hands the room to someone else, and empty rooms close', () => { const W = world(), a = W.gather(2); W.run(6); a.send({ t: 'leave' }); W.run(1); const b = W.people[1]; assert.equal(b.room.host, b.id); a.conn = null; b.drop(); W.run(62); assert.equal(hub.rooms.has(b.code), false); });
test('class limits keep big engines out', () => {
  const W = world(), a = W.person('Al'); a.dial(say({ t: 'create', name: 'Al', design: kit(3, { block: 'four', pistons: 'm', head: 'v4', cam: 'sport', throttle: '56', fuel: 'inject', rails: 'long', radCore: 'm' }) })); W.run(1); a.send({ t: 'set', tier: 0, bots: 2 }); a.send({ t: 'start' }); W.run(1); assert.match(a.errors[0], /Rookie allows 15/); assert.equal(a.room.phase, 'lobby'); a.send({ t: 'set', tier: 2 }); a.send({ t: 'start' }); W.run(1); assert.equal(a.room.phase, 'race'); a.send({ t: 'leave' }); W.run(1);
});
test('nonsense and cheating get nowhere', () => {
  const h = hub, out = [], c = { send: d => out.push(d) }; for (const m of ['', '{', 'null', '[]', '{"t":"create"}', say({ t: 'join', code: { a: 1 } }), say({ t: 'rejoin', code: 'AAAAA', token: null }), say({ t: 'start' }), new Uint8Array(0), new Uint8Array([1, 2, 3])]) h.message(c, m, 1); assert.equal(c.room, undefined);
  h.message(c, say({ t: 'create', name: '<img src=x>\u0000' + 'x'.repeat(99), design: { parts: { block: { id: 'nope' }, seat: { id: 'seat.seat', t: 1e9 } }, name: {} } }), 1); const r = c.room; assert.ok(c.player.name.length <= 16 && !/[<>]/.test(c.player.name)); assert.equal(c.player.design.parts.seat.t, 4); assert.ok(!c.player.design.parts.block);
  for (const m of [{ t: 'set', event: '__proto__', tier: 99, laps: -4, bots: 1e9 }, { t: 'set', event: 'ring', tier: 'a', bots: 1.5 }]) h.message(c, say(m), 1); assert.deepEqual(r.set, { event: 'ring', tier: 2, laps: 1, bots: 4 }); h.message(c, say({ t: 'start' }), 1); assert.equal(r.phase, 'lobby', 'half a kart cannot race'); h.message(c, say({ t: 'kart', name: 'A', design: STARTER }), 1); h.message(c, say({ t: 'start' }), 1);
  const big = new Uint8Array(5 + 240 * 4).fill(255); for (const t of [0, 1e6, 4294967295]) { big[0] = 1; new DataView(big.buffer).setUint32(1, t, true); h.message(c, big, 1); } assert.ok(c.player.queue.size <= 240); h.message(c, say({ t: 'result', rows: [] }), 1); assert.equal(r.phase, 'race'); h.message(c, say({ t: 'leave' }), 1);
  const d = { send: x => out.push(x) }; out.length = 0; h.message(d, JSON.stringify({ t: 'create', v: 999 }), 1); assert.match(out[0], /different versions/);
});
test('a real server takes a real connection', async () => {
  const s = await serve({ port: 0 }); try { const ws = new WebSocket(`ws://127.0.0.1:${s.port}`), got = []; await new Promise(r => ws.on('open', r)); ws.on('message', (d, b) => got.push(b ? 'snap' : JSON.parse(d).t)); ws.send(say({ t: 'create', name: 'A', design: STARTER })); ws.send(say({ t: 'set', bots: 1 })); ws.send(say({ t: 'start' })); await new Promise(r => setTimeout(r, 900)); ws.close(); assert.ok(['joined', 'room', 'race', 'snap'].every(k => got.includes(k)), got.join()); } finally { s.close(); }
});
