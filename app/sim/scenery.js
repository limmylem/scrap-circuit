// Where every building, tree, lamp and sign stands. The game draws these and the race server only bumps into them.
import { GARAGE, rng } from './terrain.js';
import { EVENTS } from './race.js';

export function makeScenery(ter) {
  const R = rng(4242), solids = new Map(), key = (x, z) => (x / 24 | 0) + ',' + (z / 24 | 0);
  const solid = o => { const r = o.r || Math.max(o.hw, o.hd), seen = new Set(); for (const dx of [-r, 0, r]) for (const dz of [-r, 0, r]) { const k = key(o.x + dx + 2400, o.z + dz + 2400); if (!seen.has(k)) { seen.add(k); if (!solids.has(k)) solids.set(k, []); solids.get(k).push(o); } } };
  const near = (x, z) => { const out = new Set(); for (const dx of [-3, 3]) for (const dz of [-3, 3]) for (const o of solids.get(key(x + dx + 2400, z + dz + 2400)) || []) out.add(o); return out; };

  const lots = []; for (let z = -270; z <= 270; z += 25) for (let x = -270; x <= 270; x += 25) { const px = x + (R() - .5) * 6, pz = z + (R() - .5) * 6, r = Math.hypot(px, pz); if (r > 275 || Math.hypot(px - GARAGE.x, pz - GARAGE.z) < 34 || R() < .1) continue; const hw = 6 + R() * 3.5, hd = 6 + R() * 3.5; if (ter.roadDist(px, pz) < Math.max(hw, hd) * 1.15 + 3.5) continue; const h = 6 + R() * 8 + (r < 170 ? R() ** 2 * 44 : 0); lots.push({ x: px, z: pz, hw, hd, h, y: ter.height(px, pz), c: R() * 6 | 0 }); }
  lots.forEach(solid);

  const plant = (n, test, name, scale, r) => { const spots = []; for (let k = 0; k < n * 14 && spots.length < n; k++) { const x = (R() - .5) * 2300, z = (R() - .5) * 2300, y = ter.height(x, z); if (y < 3 || !test(x, z, y) || ter.roadDist(x, z) < 5) continue; const s = scale * (.7 + R() * .7); spots.push([x, y, z, s, R() * 6.28, R()]); solid({ x, z, r: r * s }); } return { name, spots }; };
  const plants = [
    plant(1300, (x, z) => ter.region(x, z) === 'forest', 'pine', 1.5, .35),
    plant(380, (x, z) => ter.region(x, z) === 'plains', 'oak', 1.5, .35),
    plant(160, (x, z, y) => ter.region(x, z) === 'mountain' && y < 80, 'pine', 1.2, .35),
    plant(240, (x, z) => ter.region(x, z) === 'desert', 'cactus', 1.1, .4),
    plant(280, (x, z) => ['mountain', 'desert'].includes(ter.region(x, z)), 'rock', 1.5, 1),
  ];

  const lamps = []; for (const [name, gap] of [['city', 8], ['south', 9], ['north', 9], ['ring', 14], ['climb', 12]]) { const r = ter.roads[name], n = r.pts.length; for (let i = 4; i < n - 1; i += gap) { const p = r.pts[i], q = r.pts[i + 1], h = Math.atan2(q.x - p.x, q.z - p.z), s = (i / gap | 0) % 2 ? 1 : -1, o = r.width / 2 + 1.1, x = p.x + Math.cos(h) * o * s, z = p.z - Math.sin(h) * o * s; if (ter.roadDist(x, z) < .6 || [...near(x, z)].some(b => b.hw && Math.abs(x - b.x) < b.hw + 1 && Math.abs(z - b.z) < b.hd + 1)) continue; lamps.push({ x, z, h, s }); solid({ x, z, r: .2 }); } }

  const ring = ter.roads.ring, AD = 8, ads = Array.from({ length: AD }, (_, i) => { const k = Math.round((i + .5) / AD * ring.pts.length), p = ring.pts[k], q = ring.pts[(k + 1) % ring.pts.length], h = Math.atan2(q.x - p.x, q.z - p.z), s = i % 2 ? 1 : -1, x = p.x + Math.cos(h) * 13 * s, z = p.z - Math.sin(h) * 13 * s; solid({ x, z, r: 2.5 }); return { x, z, h, s, y: ter.height(x, z) }; });
  solid({ x: GARAGE.x + 10, z: GARAGE.z, hw: 7, hd: 9 });
  const gates = EVENTS.map(ev => { const r = ter.roads[ev.road], k = r.closed ? 0 : 8, p = r.pts[k], q = r.pts[k + 1], h = Math.atan2(q.x - p.x, q.z - p.z), hw = r.width / 2 + 1.2, posts = [-1, 1].map(s => { const x = p.x + Math.cos(h) * hw * s, z = p.z - Math.sin(h) * hw * s; solid({ x, z, r: .4 }); return [x, z]; }); return { ev, x: p.x, y: p.y, z: p.z, h, hw, posts }; });
  return { R, solids, near, lots, plants, lamps, ads, gates };
}

// Push a kart out of anything solid. Returns impact speed.
export function collide(s, w) {
  let hit = 0; const R = .65;
  for (const o of w.near(s.x, s.z)) { let nx, nz, pen;
    if (o.r) { const dx = s.x - o.x, dz = s.z - o.z, d = Math.hypot(dx, dz) || .01; pen = o.r + R - d; if (pen <= 0) continue; nx = dx / d; nz = dz / d; }
    else { const dx = s.x - o.x, dz = s.z - o.z, px = o.hw + R - Math.abs(dx), pz = o.hd + R - Math.abs(dz); if (px <= 0 || pz <= 0) continue; if (px < pz) { pen = px; nx = Math.sign(dx) || 1; nz = 0; } else { pen = pz; nx = 0; nz = Math.sign(dz) || 1; } }
    s.x += nx * pen; s.z += nz * pen; const sn = Math.sin(s.heading), cs = Math.cos(s.heading), vx = s.u * sn + s.v * cs, vz = s.u * cs - s.v * sn, vn = vx * nx + vz * nz;
    if (vn < 0) { const j = -vn * 1.3, ax = vx + nx * j, az = vz + nz * j; s.u = (ax * sn + az * cs) * .97; s.v = ax * cs - az * sn; s.r += (nx * cs - nz * sn) * vn * -.12; hit = Math.max(hit, -vn); } }
  return hit;
}
