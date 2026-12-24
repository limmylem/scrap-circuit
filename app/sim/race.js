// Race events, rival karts and the AI that drives them. Rivals obey the same physics as you.
import { kit, buildSpec } from './kart.js';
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
  { name: 'Pro',    pay: [1200, 750, 450, 250, 150], skill: .87 },
  { name: 'Legend', pay: [4000, 2400, 1400, 800, 500], skill: .93 },
];
const NAMES = ['Dot Pickering', 'Marlo Vance', 'Big Tuesday', 'Ines Okoro', 'Socket Joe', 'Priya Nand', 'Clutch Kowalski', 'The Vicar', 'Wren Halloran', 'Gus Bolt'];
const PAINTS = ['#2f7fb8', '#e9b13a', '#4b9b62', '#b84f8a', '#efe6d2', '#3d3f52', '#e2773a', '#7b5bb0'];

// Rivals drive karts made of the same parts you can own, so anything that beats you is something you can win.
const RIVAL = [
  [{ block: 'single', pistons: 'l', crank: 'long' }, { block: 'single', pistons: 'l+1', cam: 'torque' }, { block: 'single', pistons: 'xl', crank: 'mid', header: '36' }, { block: 'single', pistons: 'l', crank: 'long', bearings: 'set+1', shell: 'nose' }],
  [{ block: 'twin', pistons: 'l', cam: 'sport', head: 'v4', throttle: '44', header: '46' }, { block: 'four', pistons: 's', cam: 'sport', head: 'v4', throttle: '56', runners: 'short', rails: 'long' }, { block: 'two2', pistons: 'm', throttle: '56', pipe: 'chamL', reeds: 'mid', runners: 'mid' }, { housing: 'm', cells: '2' }],
  [{ block: 'v8', pistons: 'm', crank: 'short', cam: 'race', head: 'v4', throttle: '92', runners: 'short', pipe: 'short', header: '46', rails: 'long' }, { block: 'rot3', rotors: 'm', throttle: '92', header: '58', pipe: 'short', runners: 'short', ports: 'bridge' }, { housing: 'l', cells: '4', gbox: '4', rails: 'long' }, { block: 'four', pistons: 'm', cam: 'sport', head: 'v4', throttle: '70', fuel: 'ethanol', comp: 'm', gate: 'mid', icCore: 'm', header: '46', rails: 'long' }],
];
const GROUND = { city: ['street', 'street'], climb: ['street', 'street'], ring: ['street', 'street'], forest: ['knobby', 'rally'], desert: ['paddle', 'dune'] };
export function rivals(eventId, tier, seed = 1) {
  return [0, 1, 2, 3].map(i => {
    const [g, coil] = GROUND[eventId], soft = g !== 'street', tyre = tier === 2 && !soft ? 'slick' : g, grade = [0, 1, 3][tier], n = (i * 3 + seed) % 10;
    const common = tier === 0 ? { tyreR: g + '-n+1', tyreF: g + '-n', coils: soft ? coil + '+1' : 'street', rods: 'rod+1', springs: 'spring+1' }
      : tier === 1 ? { fuel: 'inject', gbox: '5', radCore: 'm', tyreR: g + '-m+2', tyreF: g + '-m', coils: soft ? coil : 'low', discs: 'm', shell: ['nose', 'tub', 'nose', 'cage'][i], springs: 'spring+2', rods: 'rod+2' }
      : { fuel: 'inject', gbox: '6', radCore: 'xl', tyreR: tyre + '-w', tyreF: tyre + '-m', coils: soft ? coil : 'low', discs: 'l', shell: ['nose', 'nose', 'tub', 'nose'][i], axles: 'wide', braces: 'heavy', wingF: 's', wingR: 's', rimF: 'm', chain: soft ? 'all' : 'rear' };
    if (soft) common.rimR = 'l'; const own = RIVAL[tier][i], all = { ...common, ...own }; if (!own.block) { delete all.fuel; delete all.springs; delete all.rods; } if (own.block?.startsWith('two') || own.block?.startsWith('rot')) delete all.springs; if (own.block?.startsWith('rot')) delete all.rods; if (eventId === 'climb') all.sprocket = 'short';
    const design = kit(grade, all, { name: NAMES[n], paint: PAINTS[(i * 3 + seed) % 8], trim: PAINTS[(i + seed + 4) % 8] });
    return { name: design.name, design, spec: buildSpec(design), skill: TIERS[tier].skill + (i - 1.5) * .025, lane: (i - 1.5) * 1.6 };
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
      const mu = Math.min(r.spec.tyre[path.surf], r.spec.tyreF[path.surf]) * .82 * r.skill, brk = Math.min(mu, r.spec.brakeMu) * G * .55;
      let v = 90; const far = Math.min(60, 6 + s.u * s.u / (2 * brk) / 4);
      for (let k = 0; k < far; k++) { const q = Math.max(.0015, curve[wrap(r.prog + k)]), vc2 = mu * G / q; v = Math.min(v, Math.sqrt(vc2 + 2 * brk * k * 4)); }
      if (r.done) v = 8;
      c.throttle = s.u < v ? clamp((v - s.u) * .6, 0, 1) * (Math.abs(e) > .7 ? .4 : 1) * (s.slip > .22 ? .35 : 1) : 0; c.brake = s.u > v + 1 ? clamp((s.u - v) * .3, 0, 1) : 0;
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
