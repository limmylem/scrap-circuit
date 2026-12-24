import test from 'node:test'; import assert from 'node:assert/strict';
import { makeTerrain } from '../app/sim/terrain.js'; import { EVENTS, TIERS, rivals, makeRace } from '../app/sim/race.js';
import { STARTER, buildSpec } from '../app/sim/kart.js'; import { step, DT } from '../app/sim/vehicle.js';
const T = makeTerrain();
test('roads are drivable', () => { for (const r of Object.values(T.roads)) { let g = 0, low = 99; r.pts.forEach((p, i) => { const q = r.pts[i + 1]; if (q) g = Math.max(g, Math.abs(q.y - p.y) / Math.hypot(q.x - p.x, q.z - p.z)); low = Math.min(low, p.y); assert.ok(T.roadDist(p.x, p.z) < 0); }); console.log(r.name, r.len + 'm', 'max grade', g.toFixed(2), 'lowest', low.toFixed(1)); assert.ok(g < .42 && low > 1); } });
for (const tier of [0, 1, 2]) test('AI finishes every ' + TIERS[tier].name + ' race', () => {
  for (const ev of EVENTS) {
    const race = makeRace(T, ev, tier, [{ name: 'starter', spec: buildSpec(STARTER), skill: .85, lane: 0 }, ...rivals(ev.id, tier)]); let resets = 0; const rs = race.reset; race.reset = r => { resets++; rs(r); };
    let top = 0; while (race.finished < 5 && race.time < 500) { race.update(DT); if (race.countdown > 0) continue; for (const r of race.racers) { step(r.s, race.drive(r, DT), r.spec, T); top = Math.max(top, r.s.u); } }
    console.log(ev.id, race.order().map(r => `${r.name.split(' ')[0]} ${r.done.toFixed(0)}s h${r.s.health.toFixed(2)} ${r.s.temp.toFixed(0)}C`).join(' | '), 'resets', resets, 'top', (top * 3.6).toFixed(0));
    assert.equal(race.finished, 5);
  } });
