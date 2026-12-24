// Race events, rival karts and the AI that drives them. Rivals obey the same physics as you.
import { STARTER, buildSpec, cleanDesign } from './kart.js';
import { step, newState, DT } from './vehicle.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), G = 9.81;

export const EVENTS = [
  { id: 'city',   name: 'Downtown Dash',  road: 'city',   laps: 2, ground: 'Tarmac', tip: 'Tight corners. Short wheelbase and sticky tyres win.' },
  { id: 'forest', name: 'Pinewood Rally', road: 'forest', laps: 2, ground: 'Dirt',   tip: 'Loose ground. Knobbly tyres and soft springs.' },
  { id: 'desert', name: 'Dune Scramble',  road: 'desert', laps: 2, ground: 'Sand',   tip: 'Deep sand and 44° heat. Big tyres, bigger radiator.' },
  { id: 'climb',  name: 'Signal Peak Climb', road: 'climb', laps: 1, ground: 'Steep tarmac', tip: 'All uphill. Torque and low gearing.' },
  { id: 'ring',   name: 'Island Tour',    road: 'ring',   laps: 1, ground: 'Fast tarmac', tip: 'Long and flat out. Power, tall gears and cooling.' },
];
// Private practice. The desert and forest loops let you try a design on loose ground.
export const TESTS = { test: 'Tarmac', forest: 'Dirt', desert: 'Sand' };
export const testEvent = road => ({ id: 'test', test: true, name: 'Test track', road, laps: 1e6, ground: TESTS[road] });
export const TIERS = [
  { name: 'Rookie', pay: [350, 220, 140, 80, 50], skill: .8 },
  { name: 'Pro',    pay: [1200, 750, 450, 250, 150], skill: .9 },
  { name: 'Legend', pay: [4000, 2400, 1400, 800, 500], skill: .97 },
];
const NAMES = ['Dot Pickering', 'Marlo Vance', 'Big Tuesday', 'Ines Okoro', 'Socket Joe', 'Priya Nand', 'Clutch Kowalski', 'The Vicar', 'Wren Halloran', 'Gus Bolt'];
const PAINTS = ['#2f7fb8', '#e9b13a', '#4b9b62', '#b84f8a', '#efe6d2', '#3d3f52', '#e2773a', '#7b5bb0'];
const TYRE = { city: 'street', climb: 'street', ring: 'street', forest: 'knobby', desert: 'paddle' };

export function rivals(eventId, tier, seed = 1) {
  return [0, 1, 2, 3].map(i => {
    const k = 1 + (i - 1.5) * .07, ground = tier === 2 && TYRE[eventId] === 'street' ? 'slick' : TYRE[eventId], soft = ground === 'knobby' || ground === 'paddle';
    const base = tier === 0 ? { bore: 84 * k, stroke: 66, throttle: 28, tyre: i > 1 || soft ? ground : 'street' }
      : tier === 1 ? { cylinders: 2 + (i % 3), bore: 64 * k, stroke: 56, redline: 8400, compression: 10.5, cam: 256, throttle: 38 + i * 3, runner: 280, exhLen: 600, exhDia: 34, advance: 26, valves: 4, internals: 'forged', flywheel: 2.2, gears: 5, tyre: ground, tyreWF: 170, tyreWR: 220, radiator: .45, brakes: .6, tube: 36 }
      : { layout: ['v', 'inline', 'flat', 'v'][i], cylinders: [8, 6, 6, 12][i], vAngle: i === 3 ? 60 : 90, bore: [60, 62, 60, 48][i] * k, stroke: 48, redline: 10500, compression: 11, cam: 275, throttle: 66, runner: 220, exhLen: 500, exhDia: 34, advance: 29, valves: 4, internals: 'forged', block: 'alloy', flywheel: 2, gears: 6, tyre: ground, tyreWF: 220, tyreWR: 300, radiator: .75, brakes: .9, tube: 44, wheelbase: 1.75, track: 1.45, wingF: .5, wingR: .5, drive: soft ? 'awd' : 'rwd' };
    // A few rivals run something unusual, which is worth beating for the parts.
    if (tier === 1 && i === 2) Object.assign(base, { kind: 'two', cylinders: 2, bore: 67, stroke: 56, redline: 9400, compression: 9.5, cam: 268, throttle: 54, runner: 240, exhLen: 480, exhDia: 36, advance: 25, flywheel: 1.5 });
    if (tier === 2 && i === 1) Object.assign(base, { kind: 'rotary', cylinders: 3, rotorCc: 330, redline: 9800, compression: 9.5, cam: 275, throttle: 90, runner: 210, exhLen: 470, exhDia: 56, advance: 28, radiator: 1 });
    if (tier === 2 && i === 2) Object.assign(base, { kind: 'electric', motor: 105, battery: 6, redline: 14500, winding: .45, gears: 3, radiator: .3 });
    const top = [34, 50, 68][tier] * (eventId === 'climb' ? .75 : soft ? .82 : eventId === 'ring' ? 1.06 : .95); // target top speed, m/s
    const d = cleanDesign({ ...STARTER, ...base, spring: soft ? .25 : .65, ride: soft ? .2 : .1, tyreRR: ground === 'paddle' ? .24 : .19, body: ['nose', 'tub', 'bare', 'cage'][i], paint: PAINTS[(i * 3 + seed) % 8], trim: PAINTS[(i + seed + 4) % 8], name: NAMES[(i * 3 + seed) % 10] });
    d.first = 2.6; d.top = tier ? .85 : 1; d.final = d.redline / 60 * 2 * Math.PI * d.tyreRR / top / d.top;
    return { name: d.name, design: d, spec: buildSpec(d), skill: TIERS[tier].skill + (i - 1.5) * .025, lane: (i - 1.5) * 1.6 };
  });
}

export function curvature(p) { // smoothed, 1/m, one per path point
  const n = p.pts.length, idx = i => p.closed ? ((i % n) + n) % n : clamp(i, 0, n - 1);
  return p.pts.map((_, i) => { const a = p.pts[idx(i - 3)], b = p.pts[i], c = p.pts[idx(i + 3)]; const x = Math.atan2(b.x - a.x, b.z - a.z), y = Math.atan2(c.x - b.x, c.z - b.z); return Math.abs(Math.atan2(Math.sin(y - x), Math.cos(y - x))) / 12; });
}

export function makeRace(terrain, event, tier, entrants) {
  const path = terrain.roads[event.road], n = path.pts.length, curve = curvature(path);
  const total = path.closed ? n * event.laps : n - 8, start = path.closed ? 0 : 6;
  const wrap = i => path.closed ? ((i % n) + n) % n : clamp(i, 0, n - 1);
  const dirAt = i => { const a = path.pts[wrap(i)], b = path.pts[wrap(i + 1)]; return a === b ? dirAt(i - 1) : Math.atan2(b.x - a.x, b.z - a.z); };
  const racers = entrants.map((e, i) => {
    const row = i >> 1, k = path.closed ? -3 - row * 2 : start - row * 1 + 0, p = path.pts[wrap(k)], h = dirAt(k), side = (i % 2 ? 1 : -1) * 1.9;
    const x = p.x + Math.cos(h) * side, z = p.z - Math.sin(h) * side;
    return { ...e, s: newState(x, z, h, terrain.height(x, z)), prog: k, lap: 1, done: 0, stuck: 0, ctl: { throttle: 0, brake: 0, steer: 0 } };
  });
  const race = { event, tier, path, offRoad: s => terrain.roadDist(s.x, s.z) > 1, racers, total, n, time: 0, countdown: 3.5, wrap, dirAt, finished: 0,
    update(dt) {
      if (race.countdown > 0) { race.countdown -= dt; return; }
      race.time += dt;
      for (const r of racers) { race.advance(r); if (!r.done && r.prog >= total) { r.done = race.time; r.place = ++race.finished; } }
    },
    advance(r) { // progress only moves along the road, so shortcuts across the map do not count
      for (let k = 0; k < 6; k++) { const a = path.pts[wrap(r.prog)], b = path.pts[wrap(r.prog + 1)]; if (!path.closed && r.prog >= n - 1) break;
        const d = Math.hypot(b.x - a.x, b.z - a.z) || 1, along = ((r.s.x - a.x) * (b.x - a.x) + (r.s.z - a.z) * (b.z - a.z)) / d, off = Math.hypot(r.s.x - b.x, r.s.z - b.z);
        if (along > d && off < 26) r.prog++; else break; }
      r.lap = clamp(Math.floor(r.prog / n) + 1, 1, event.laps);
    },
    order: () => [...racers].sort((a, b) => (a.done || 1e9) - (b.done || 1e9) || b.prog - a.prog),
    drive(r, dt) { // AI controls for one racer
      const s = r.s, c = r.ctl, look = 2 + Math.abs(s.u) * .13;
      const i = r.prog + 1 + Math.round(look), p = path.pts[wrap(i)], h = dirAt(i), lane = r.lane * (path.width / 12);
      const tx = p.x + Math.cos(h) * lane, tz = p.z - Math.sin(h) * lane;
      let e = Math.atan2(tx - s.x, tz - s.z) - s.heading; e = Math.atan2(Math.sin(e), Math.cos(e));
      c.steer = clamp(e * 2.6 - s.r * .12, -1, 1);
      const mu = r.spec.tyre[path.surf] * .82 * r.skill, brk = Math.min(mu, r.spec.brakeMu) * G * .55;
      let v = 90; const far = Math.min(60, 6 + s.u * s.u / (2 * brk) / 4);
      for (let k = 0; k < far; k++) { const q = Math.max(.0015, curve[wrap(r.prog + k)]), vc2 = mu * G / q; v = Math.min(v, Math.sqrt(vc2 + 2 * brk * k * 4)); }
      if (r.done) v = 8;
      c.throttle = s.u < v ? clamp((v - s.u) * .6, 0, 1) * (Math.abs(e) > .7 ? .4 : 1) : 0; c.brake = s.u > v + 1 ? clamp((s.u - v) * .3, 0, 1) : 0;
      r.stuck = s.u < 1.5 && !r.done ? r.stuck + dt : 0;
      if (r.stuck > 3 || terrain.roadDist(s.x, s.z) > 18) race.reset(r);
      return c;
    },
    reset(r) { const p = path.pts[wrap(r.prog)], h = dirAt(r.prog); const t = r.s; Object.assign(t, newState(p.x, p.z, h, terrain.height(p.x, p.z)), { temp: t.temp, health: t.health, charge: t.charge, dist: t.dist }); r.stuck = 0; },
  };
  return race;
}
export function bump(a, b, ma, mb) { // simple kart-to-kart shove
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d > 1.5 || d < 1e-4 || Math.abs(a.y - b.y) > 1.5) return 0;
  const nx = dx / d, nz = dz / d, push = 1.5 - d, w = mb / (ma + mb); a.x -= nx * push * w; a.z -= nz * push * w; b.x += nx * push * (1 - w); b.z += nz * push * (1 - w);
  const vel = s => [s.u * Math.sin(s.heading) + s.v * Math.cos(s.heading), s.u * Math.cos(s.heading) - s.v * Math.sin(s.heading)], va = vel(a), vb = vel(b), rel = (va[0] - vb[0]) * nx + (va[1] - vb[1]) * nz;
  if (rel <= 0) return 0; const j = rel * 1.25;
  const hit = (s, x, z) => { s.u += x * Math.sin(s.heading) + z * Math.cos(s.heading); s.v += x * Math.cos(s.heading) - z * Math.sin(s.heading); };
  hit(a, -nx * j * w, -nz * j * w); hit(b, nx * j * (1 - w), nz * j * (1 - w)); return rel;
}
