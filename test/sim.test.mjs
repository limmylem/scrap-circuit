import test from 'node:test'; import assert from 'node:assert/strict';
import { STARTER, buildSpec, cleanDesign, encode, decode, SLIDERS, CHOICES, quote, missingTools } from '../app/sim/kart.js';
import { bench, newState, step } from '../app/sim/vehicle.js';
const flat = { height: () => 0, surface: () => 'road' };
export const V8 = { ...STARTER, layout: 'v', cylinders: 8, vAngle: 90, bore: 62, stroke: 50, compression: 11.5, redline: 11000, internals: 'forged', block: 'alloy', valves: 4, cam: 280, throttle: 70, runner: 220, exhLen: 500, exhDia: 34, advance: 30, gears: 6, first: 2.6, top: .9, final: 4.2, radiator: .6, wheelbase: 1.7, tyreWR: 280, tyreWF: 200, tyre: 'slick', tube: 42, brakes: .8, flywheel: 2 };
const show = (n, d) => { const s = buildSpec(cleanDesign(d)), b = bench(s); console.log(n, `${s.eng.cc.toFixed(0)}cc ${(s.eng.peakP / 745.7).toFixed(1)}hp@${s.eng.peakPRpm} ${s.eng.peakT.toFixed(0)}Nm@${s.eng.peakTRpm} load ${s.eng.load.toFixed(2)} ${s.eng.weakest} ${s.mass.toFixed(0)}kg rear ${s.rear.toFixed(2)} 0-60 ${b.t60?.toFixed(2)} top ${b.top.toFixed(0)}`, s.problems.join(' ')); return { s, b }; };
test('starter and V8 give believable numbers', () => {
  const a = show('starter', STARTER), v = show('v8', V8), t = show('v8 turbo', { ...V8, boost: 1, compression: 9, block: 'billet', advance: 24, fuel: 'ethanol' });
  assert.ok(a.s.eng.peakP / 745.7 > 6 && a.s.eng.peakP / 745.7 < 20); assert.ok(a.b.top > 80 && a.b.top < 140);
  assert.ok(v.s.eng.peakP > 4 * a.s.eng.peakP); assert.ok(v.b.top > a.b.top + 40); assert.ok(t.s.eng.peakP > v.s.eng.peakP * 1.3);
  assert.equal(a.s.problems.length, 0); assert.ok(a.s.eng.load < .95, 'starter is reliable');
});
test('positive steer (left on screen) turns the kart, and stays stable', () => {
  for (const d of [STARTER, V8]) { const s = newState(), sp = buildSpec(d); for (let i = 0; i < 600; i++) step(s, { throttle: .6, brake: 0, steer: i > 300 ? 1 : 0 }, sp, flat); assert.ok(s.heading > .2 && s.x > 0, `heading ${s.heading}`); assert.ok(Math.abs(s.r) < 4); }
});
test('it brakes to a stop and then reverses', () => {
  const s = newState(), sp = buildSpec(STARTER); for (let i = 0; i < 960; i++) step(s, { throttle: 1, brake: 0, steer: 0 }, sp, flat);
  let n = 0; while (s.u > .5 && n++ < 1200) step(s, { throttle: 0, brake: 1, steer: 0 }, sp, flat); assert.ok(n < 700, `${n}`);
  for (let i = 0; i < 360; i++) step(s, { throttle: 0, brake: 1, steer: 0 }, sp, flat); assert.ok(s.u < -1);
});
test('2000 random designs never produce NaN', () => {
  let ok = 0; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2000; i++) { const d = { ...STARTER }; for (const [, k, , a, b] of SLIDERS) d[k] = a + rnd() * (b - a); for (const [, k, , o] of CHOICES) { const q = Object.keys(o); d[k] = q[rnd() * q.length | 0]; }
    const sp = buildSpec(cleanDesign(d)); if (!sp.problems.length) ok++;
    const s = newState(); for (let j = 0; j < 240; j++) step(s, { throttle: 1, brake: j > 200 ? 1 : 0, steer: j > 60 ? 1 : -1 }, sp, { height: (x, z) => Math.sin(x / 9) * 2 + Math.cos(z / 7) * 2, surface: () => 'dirt' });
    for (const v of [...Object.values(sp.eng.torque), sp.mass, s.x, s.y, s.z, s.u, s.r, s.rpm, s.temp, s.health]) assert.ok(Number.isFinite(v), JSON.stringify(d)); }
  console.log('buildable random designs:', ok, '/ 2000');
});
test('share codes round-trip and bad ones are rejected', () => {
  assert.deepEqual(decode(encode(V8)), cleanDesign(V8)); assert.equal(decode('hello'), null); assert.equal(decode(btoa('{"a":1}')), null);
  assert.equal(cleanDesign({ bore: 1e9, layout: 'constructor' }).bore, 110); assert.equal(cleanDesign({ layout: 'constructor' }).layout, 'inline');
});
test('building costs money and needs tools', () => { const q = quote(STARTER, V8, { steel: 0, alloy: 0, exotic: 0 }); console.log('v8 quote', q.cash); assert.ok(q.cash > 500); assert.equal(quote(STARTER, STARTER, {}).cash, 0); assert.ok(missingTools(V8, []).length > 4); });
