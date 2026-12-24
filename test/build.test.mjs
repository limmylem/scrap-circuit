import test from 'node:test'; import assert from 'node:assert/strict';
import { STARTER, buildSpec, cleanDesign, encode, decode, bill, teardown, stripError, speedIn, missingTools, quote, uses, SLIDERS } from '../app/sim/kart.js';
import { FRAME_START, frameStats, cleanFrame, pipeStats, PIPE_START, CAM_START } from '../app/sim/shapes.js';
import { bench, newState, step, DT } from '../app/sim/vehicle.js'; import { EVENTS, rivals, makeRace, testEvent } from '../app/sim/race.js';
import { makeLog, analyse } from '../app/sim/telemetry.js'; import { makeTerrain } from '../app/sim/terrain.js';
const T = makeTerrain(), flat = { height: () => 0, surface: () => 'road' }, make = o => cleanDesign({ ...STARTER, ...o });
const space = { nodes: [...FRAME_START.nodes, [.9, .72, .35], [.9, .3, .35]], tubes: [...FRAME_START.tubes, [2, 4], [3, 5], [4, 5], [0, 4], [1, 5], [2, 5], [4, 4], [5, 5]] };
const CHASSIS = { tyreWF: 200, tyreWR: 260, radiator: .6, brakes: .7, tube: 38, gears: 5, wheelbase: 1.5, track: 1.35, flywheel: 1.6, internals: 'forged' };
const KINDS = {
  'two-stroke': { kind: 'two', cylinders: 2, bore: 62, stroke: 54, redline: 9600, compression: 9.5, cam: 268, throttle: 50, runner: 240, exhLen: 480, exhDia: 36, advance: 25 },
  rotary: { kind: 'rotary', cylinders: 2, rotorCc: 260, redline: 9200, compression: 9.5, cam: 268, throttle: 56, runner: 240, exhLen: 500, exhDia: 46, advance: 27 },
  electric: { kind: 'electric', motor: 50, battery: 4, redline: 13000, winding: .45, gears: 2, first: 1.6, radiator: .15 },
  hybrid: { cylinders: 2, bore: 64, stroke: 56, redline: 8200, compression: 10.5, cam: 252, throttle: 38, runner: 290, exhLen: 600, advance: 25, valves: 4, motor: 18, battery: 1.2 },
  'twin engine': { engines: 2, cylinders: 2, bore: 60, stroke: 54, redline: 8200, compression: 10.5, cam: 252, throttle: 36, runner: 290, exhLen: 600, advance: 25, valves: 4, wheelbase: 1.7 } };
function race(event, tier, o, log) {
  const ev = EVENTS.find(e => e.id === event), foes = rivals(event, tier), f = foes[1].design, d = make({ ...CHASSIS, tyre: f.tyre, tyreRR: f.tyreRR, ride: f.ride, spring: f.spring, top: .85, ...o });
  if (!o.final) d.final = Math.min(9, d.redline / 60 * 2 * Math.PI * d.tyreRR / 47 / d.top);
  const r = makeRace(T, ev, tier, [...foes, { name: 'me', spec: buildSpec(d), me: true, skill: .97, lane: 0 }]), me = r.racers[4], rec = log && makeLog(r);
  while (!(me.done && r.finished > 1) && r.time < 500) { r.update(DT); rec?.update(); if (r.countdown > 0) continue; for (const x of r.racers) { const c = r.drive(x, DT); if (x === me) { me.gas = c.throttle; me.brk = c.brake; } step(x.s, c, x.spec, T); } }
  return { r, me, place: r.order().indexOf(me) + 1, rec, spec: me.spec };
}
test('a drawn frame gets its weight and stiffness from its shape', () => {
  const a = frameStats(FRAME_START, 1.3, 1.15), b = frameStats(space, 1.3, 1.15), long = frameStats(space, 2.2, 1.15);
  assert.ok(Math.abs(a.stiff - 1) < 1e-9); assert.ok(b.stiff > 2.5, `space frame ${b.stiff}`); assert.ok(b.length > a.length * 1.5); assert.ok(long.length > b.length);
  const plain = buildSpec(make({})), same = buildSpec(make({ frameShape: FRAME_START })), rig = buildSpec(make({ frameShape: space, tube: 20 }));
  assert.ok(Math.abs(plain.mass - same.mass) < .01 && plain.strength === same.strength, 'the starting drawing equals the standard frame'); assert.ok(rig.strength > .9 && rig.frameKg < plain.frameKg * 1.3, `${rig.strength} ${rig.frameKg} vs ${plain.frameKg}`);
  assert.match(buildSpec(make({ frameShape: { ...FRAME_START, tubes: [[0, 2], [2, 3], [0, 0], [1, 1]] } })).problems.join(), /in pieces/);
  assert.match(buildSpec(make({ frameShape: { ...FRAME_START, tubes: [[0, 2], [2, 3], [3, 1]] } })).problems.join(), /in pieces/, 'two sides with no cross tube');
});
test('drawn cams and pipes change the engine the way they should', () => {
  const rev = { bore: 62, stroke: 40, redline: 13000, cam: 295, throttle: 42, internals: 'forged', valves: 4, runner: 170, exhLen: 340, advance: 34, exhDia: 36, compression: 11 }, base = buildSpec(make(rev)).eng;
  const same = buildSpec(make({ ...rev, camCurve: CAM_START })).eng, fat = buildSpec(make({ ...rev, camCurve: [.35, .8, 1, 1, 1, .8, .35] })).eng, thin = buildSpec(make({ ...rev, camCurve: [.05, .3, .6, .8, .6, .3, .05] })).eng;
  assert.ok(Math.abs(same.peakP / base.peakP - 1) < .002); assert.ok(fat.peakP > base.peakP * 1.02, 'more lift, more top end'); assert.ok(fat.torque[30] < base.torque[30], 'but softer low down'); assert.ok(thin.peakP < base.peakP); assert.ok(fat.stress['valve train'] > thin.stress['valve train']);
  const smooth = pipeStats(PIPE_START, 32), kinked = pipeStats([[.3, .3], [.1, -.2], [.4, .3], [.2, -.2]], 32); assert.ok(smooth.flow > 1 && kinked.flow < smooth.flow - .03, `${smooth.flow} ${kinked.flow}`); assert.ok(kinked.len > smooth.len);
});
for (const k in KINDS) test(`a ${k} kart can win a Pro race`, () => {
  assert.deepEqual(buildSpec(make({ ...CHASSIS, ...KINDS[k] })).problems, []); const res = EVENTS.map(e => race(e.id, 1, KINDS[k]).place); console.log(k, EVENTS.map((e, i) => `${e.id} P${res[i]}`).join(', ')); assert.ok(res.includes(1));
});
test('the gear chart matches a real run', () => {
  const sp = buildSpec(make({ gears: 4, ratios: [3, 2.1, 1.5, 1.1], final: 4 })); assert.deepEqual(sp.ratios, [12, 8.4, 6, 4.4]);
  const s = newState(), seen = new Set(); let n = 0; for (let i = 0; i < 120 * 40; i++) { step(s, { throttle: .45, brake: 0, steer: 0 }, sp, flat); s.health = 1; s.temp = 80; if (s.slip < .005 && !s.shift && s.rpm > sp.eng.peakTRpm * .85) { const v = speedIn(sp, s.gear, s.rpm); assert.ok(Math.abs(v - s.u) < .04 * s.u + .3, `gear ${s.gear + 1} at ${s.rpm.toFixed(0)}: chart ${v.toFixed(1)} real ${s.u.toFixed(1)}`); seen.add(s.gear); n++; } }
  assert.equal(seen.size, 4); assert.ok(n > 1000); assert.match(buildSpec(make({ gears: 3, ratios: [2, 2.5, 1] })).problems.join(), /smaller ratio/);
});
test('overdone workmanship costs more than it returns', () => {
  const at = t => { const d = make({ ...CHASSIS, ...KINDS.hybrid, tolerance: t }), s = buildSpec(d); return { hp: s.eng.peakP / 745.7, cash: bill(d).engine.cash, wear: s.eng.wear }; }, a = at(0), b = at(.3), c = at(.8), d = at(1);
  assert.ok(b.hp > a.hp && d.hp > c.hp && b.wear < a.wear); assert.ok((d.cash - c.cash) / (d.hp - c.hp) > 5 * (b.cash - a.cash) / (b.hp - a.hp)); console.log('per hp', ((b.cash - a.cash) / (b.hp - a.hp)).toFixed(0), 'then', ((d.cash - c.cash) / (d.hp - c.hp)).toFixed(0));
});
test('the race report finds the fault built into each kart', () => {
  const bad = { limit: ['ring', { ...KINDS.hybrid, final: 9, top: 1.2 }], flat: ['ring', { ...KINDS.electric, motor: 50, battery: 1.15 }], hot: ['desert', { ...KINDS.rotary, radiator: 0 }], grip: ['city', { ...KINDS.hybrid, tyre: 'knobby', tyreWF: 70, tyreWR: 400, tube: 22 }] };
  for (const k in bad) { const { r, rec } = race(bad[k][0], 1, bad[k][1], true), a = analyse(r, rec); console.log(k, '->', a.cause, `lost ${a.lost.toFixed(1)}s at ${(a.from * 100).toFixed(0)}%`); assert.ok(k === 'grip' ? ['grip', 'off'].includes(a.cause) : a.cause === k, a.cause); assert.ok(a.lost > .3); }
});
test('stripping an engine gives a blueprint that gets closer with practice', () => {
  const foe = rivals('city', 2)[1].design, mine = make({ paint: '#123456', wheelbase: 2 }); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const err = done => { let t = 0; for (let i = 0; i < 60; i++) { const { design: d } = teardown(foe, mine, done, rnd); t += Math.abs(d.rotorCc / foe.rotorCc - 1) + Math.abs(d.redline / foe.redline - 1); } return t; };
  assert.ok(err(0) > 2 * err(12)); assert.ok(stripError(0) > stripError(5)); const { design, scrap } = teardown(foe, mine, 0, rnd); assert.equal(design.kind, 'rotary'); assert.equal(design.cylinders, 3); assert.equal(design.paint, '#123456'); assert.equal(design.wheelbase, 2); assert.ok(Object.values(scrap)[0] > 0); assert.deepEqual(decode(encode(design)), design);
});
test('drawings and decals survive share codes, and junk does not get in', () => {
  const d = make({ ...KINDS.rotary, frameShape: space, exhPath: PIPE_START, camCurve: CAM_START, gears: 3, ratios: [3, 2, 1], decals: [{ s: 'text', v: 'left', x: .5, y: .5, z: .3, r: 10, c: '#ffffff', t: 'Zoë 7' }, { s: 'flame', v: 'top', x: .2, y: .8, z: .2, r: 0, c: '#ff8800' }] });
  assert.equal(d.decals.length, 2); assert.deepEqual(decode(encode(d)), d);
  const junk = make({ frameShape: { nodes: [[NaN, 1, 1], [1, 1, 1]], tubes: [] }, exhPath: 'x', camCurve: [1, 2], ratios: ['a'], decals: [{ s: 'constructor' }, 5, null], kind: '__proto__', engines: 99 }); assert.equal(junk.frameShape, null); assert.equal(junk.exhPath, null); assert.equal(junk.camCurve, null); assert.equal(junk.ratios, null); assert.deepEqual(junk.decals, []); assert.equal(junk.kind, 'four'); assert.equal(junk.engines, 3);
  assert.equal(cleanFrame({ nodes: Array(40).fill([1, .5, 0]), tubes: Array(500).fill([0, 1]) }).nodes.length, 12);
});
test('random drawings never break the physics', () => {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, r = (a, b) => a + rnd() * (b - a);
  for (let i = 0; i < 250; i++) { const n = 2 + (rnd() * 11 | 0), o = { frameShape: { nodes: Array.from({ length: n }, () => [r(0, 1.4), r(-.3, 1.4), r(0, 1.2)]), tubes: Array.from({ length: rnd() * 30 | 0 }, () => [rnd() * n | 0, rnd() * n | 0]) }, exhPath: Array.from({ length: 1 + rnd() * 6 | 0 }, () => [r(-1, 2), r(-1, 2)]), camCurve: Array.from({ length: 7 }, () => rnd()), kind: ['four', 'two', 'rotary', 'electric'][i % 4], motor: r(0, 250), battery: r(.3, 14), wheelbase: r(.9, 2.6) };
    const sp = buildSpec(make(o)), s = newState(); for (let j = 0; j < 200; j++) step(s, { throttle: j < 150 ? 1 : 0, brake: j > 150 ? 1 : 0, steer: 1 }, sp, flat); for (const v of [sp.mass, sp.strength, sp.flex, ...sp.eng.torque, ...(sp.eng.eTorque || []), s.u, s.x, s.charge, s.temp, s.health, bill(sp.design).engine.cash]) assert.ok(Number.isFinite(v), JSON.stringify(o)); }
});
test('the test track can be driven and nothing unneeded is asked for', () => {
  const r = makeRace(T, testEvent('test'), 0, [{ name: 'You', spec: buildSpec(STARTER), me: true, skill: .8, lane: 0 }]), me = r.racers[0]; while (me.lap < 3 && r.time < 300) { r.update(DT); if (r.countdown <= 0) step(me.s, r.drive(me, DT), me.spec, T); } assert.ok(me.lap === 3, `lap ${me.lap} at ${r.time}`);
  assert.deepEqual(missingTools(make({ kind: 'electric', motor: 20, cylinders: 12, valves: 5, boost: 2 }), []).map(t => t.id), ['volt']); assert.equal(quote(STARTER, make({ decals: [{ s: 'star', v: 'top', x: .5, y: .5, z: .2, r: 0, c: '#ffffff' }] }), {}).cash, 0);
  for (const [, k] of SLIDERS) assert.equal(typeof uses(make({}), k), 'boolean');
});
