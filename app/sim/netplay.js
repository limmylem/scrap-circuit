// Online racing rules shared by the game and the race server. Both run tickRace() on the same inputs, so they agree.
// The server is always right: it runs a little behind, and each game replays its own newest inputs on top of what the server says.
import { EVENTS, TIERS, makeRace, bump } from './race.js';
import { step, DT } from './vehicle.js';
import { collide } from './scenery.js';
export const VERSION = 1, HZ = 120, GO = 480, SNAP = 6, SEATS = 8; // ticks per second, ticks before "Go!", ticks between updates, players
export const CLASSES = [{ name: 'Rookie', cap: 15 }, { name: 'Pro', cap: 40 }, { name: 'Legend', cap: Infinity }]; // horsepower per 100 kg, driver included
export const powerOf = spec => spec.eng.peakP / 745.7 / spec.mass * 100;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), IDLE = { throttle: 0, brake: 0, steer: 0 };

export function netRace(ter, eventId, laps, tier, entrants) {
  const ev = EVENTS.find(e => e.id === eventId), race = makeRace(ter, { ...ev, laps: ter.roads[ev.road].closed ? laps : 1 }, tier, entrants);
  race.t = 0; race.countdown = GO * DT; for (const r of race.racers) { r.inp = IDLE; r.auto = !!r.bot; } return race;
}
// Pedals and wheel travel as four bytes a tick. The game drives with the rounded values too, so both sides match.
export const pack = i => [Math.round(clamp(+i.throttle || 0, 0, 1) * 255), Math.round(clamp(+i.brake || 0, 0, 1) * 255), Math.round(clamp(+i.steer || 0, -1, 1) * 127) + 128, (i.hand ? 1 : 0) | (i.up ? 2 : 0) | (i.down ? 4 : 0) | (i.manual ? 8 : 0) | (i.reset ? 16 : 0)];
export const unpack = b => ({ throttle: b[0] / 255, brake: b[1] / 255, steer: clamp((b[2] - 128) / 127, -1, 1), hand: !!(b[3] & 1), up: !!(b[3] & 2), down: !!(b[3] & 4), manual: !!(b[3] & 8), reset: !!(b[3] & 16) });
export const hold = i => ({ ...i, up: false, down: false, reset: false }); // what to assume when an input has not arrived

export function tickRace(race, ter, near, hit) { // one 1/120 s step for every kart. hit(racer, speed) reports bangs, for sound
  const held = race.t < GO, { racers } = race; race.t++; race.countdown = Math.max(0, (GO - race.t) * DT); race.time = Math.max(0, (race.t - GO) * DT);
  for (const r of racers) {
    const s = r.s, eng = r.spec.eng; if (held) { s.rpm += ((r.inp.throttle ? eng.redline * .75 : eng.idle) - s.rpm) * DT * 5; continue; }
    if (r.inp.reset && !r.auto && !r.done) race.reset(r);
    const c = r.auto ? race.drive(r, DT) : r.done ? { throttle: 0, brake: s.u > 1 ? .5 : 0, steer: r.inp.steer } : r.inp;
    step(s, c, r.spec, ter); const v = collide(s, { near }); if (v > 6) s.health = Math.max(0, s.health - (v - 6) * .007 / Math.max(.6, r.spec.strength)); if (hit && Math.max(v, s.bump * .6) > 2.5) hit(r, Math.max(v, s.bump * .6)); if (s.y < -.6) race.reset(r);
  }
  if (held) return;
  for (let i = 0; i < racers.length; i++) for (let k = i + 1; k < racers.length; k++) { const a = racers[i], b = racers[k], v = bump(a.s, b.s, a.spec.mass, b.spec.mass); if (v > 1.5 && hit) { hit(a, v); hit(b, v); } }
  for (const r of racers) { race.advance(r); if (!r.done && r.prog >= race.total) r.done = race.time; }
}

const FIELDS = ['x', 'y', 'z', 'heading', 'u', 'v', 'r', 'vy', 'rpm', 'gear', 'shift', 'spool', 'steer', 'temp', 'health', 'charge', 'slip', 'ax', 'ay', 'dist'], EXTRA = 9, SIZE = FIELDS.length + EXTRA;
export function snapshot(race) {
  const a = new Float32Array(2 + race.racers.length * SIZE); a[0] = race.t; a[1] = race.racers.length; let i = 2;
  for (const r of race.racers) { for (const f of FIELDS) a[i++] = r.s[f]; a[i++] = r.s.air ? 1 : 0; a[i++] = r.prog; a[i++] = r.done; a[i++] = r.stuck; a[i++] = r.auto ? 1 : 0; for (const b of pack(hold(r.inp))) a[i++] = b; }
  return a;
}
export function restore(race, a) {
  let i = 2; for (const r of race.racers) { for (const f of FIELDS) r.s[f] = a[i++]; r.s.air = !!a[i++]; r.prog = a[i++]; r.done = a[i++]; r.stuck = a[i++]; r.auto = !!a[i++]; r.inp = unpack(a.subarray(i, i += 4)); r.lap = clamp(Math.floor(r.prog / race.n) + 1, 1, race.event.laps); }
  race.t = a[0]; race.countdown = Math.max(0, (GO - race.t) * DT); race.time = Math.max(0, (race.t - GO) * DT);
}
export const validSnapshot = (race, a) => a.length === 2 + race.racers.length * SIZE && a[1] === race.racers.length && a.every(Number.isFinite);

// The game's side: run ahead on our own inputs, then correct when the server's word arrives.
export class Predictor {
  constructor(race, me, ter, near, now, tick = 0) { Object.assign(this, { race, me: race.racers[me], ter, near, start: now - tick / HZ, last: -1, hist: new Map(), fix: 0 }); for (const r of race.racers) r.off = { x: 0, y: 0, z: 0, h: 0 }; }
  advance(now, sample, on = {}) { // returns the inputs to send, or null
    const { race, me } = this, target = Math.floor((now - this.start) * HZ), end = Math.min(target, race.t + 240), from = race.t, out = [];
    while (race.t < end) { const b = pack(sample()); this.hist.set(race.t, b); out.push(...b); me.inp = unpack(b); tickRace(race, this.ter, this.near, on.hit); on.tick?.(); for (const r of race.racers) if (r !== me) r.inp = hold(r.inp); }
    if (!out.length) return null; const m = new Uint8Array(5 + out.length); new DataView(m.buffer).setUint32(1, from, true); m[0] = 1; m.set(out, 5); return m;
  }
  receive(a, now) {
    const { race, me } = this; if (!validSnapshot(race, a) || a[0] <= this.last) return; this.last = a[0]; const lead = race.t, was = race.racers.map(r => [r.s.x, r.s.y, r.s.z, r.s.heading]);
    restore(race, a); for (const k of this.hist.keys()) if (k < race.t) this.hist.delete(k); if (race.t > lead) this.start = Math.min(this.start, now - race.t / HZ);
    while (race.t < lead) { const b = this.hist.get(race.t); me.inp = b ? unpack(b) : hold(me.inp); tickRace(race, this.ter, this.near); }
    race.racers.forEach((r, i) => { const [x, y, z, h] = was[i], o = r.off, dx = x - r.s.x, dz = z - r.s.z, far = Math.hypot(dx, dz); if (r === me) this.fix = far; o.x += dx; o.y += y - r.s.y; o.z += dz; o.h += Math.atan2(Math.sin(h - r.s.heading), Math.cos(h - r.s.heading)); if (Math.hypot(o.x, o.z) > 8) o.x = o.y = o.z = o.h = 0; });
  }
  settle(dt) { const k = Math.exp(-dt * 9); for (const r of this.race.racers) for (const f in r.off) r.off[f] *= k; } // corrections are eased in, never jumped
  static view(r, to) { return Object.assign(to, r.s, { x: r.s.x + r.off.x, y: r.s.y + r.off.y, z: r.s.z + r.off.z, heading: r.s.heading + r.off.h }); }
}
export const prize = (tier, place, humans) => humans > 1 ? Math.round((TIERS[tier].pay[place - 1] ?? TIERS[tier].pay[4] * .6) / 10) * 10 : 0;
