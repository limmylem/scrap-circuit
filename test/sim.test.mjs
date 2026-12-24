import test from 'node:test'; import assert from 'node:assert/strict';
import { STARTER, kit, buildSpec, cleanDesign, arrange, encode, decode, valueOf, numbers, PLACED } from '../app/sim/kart.js';
import { PARTS, SLOTS, MODULES, GRADES, allSlots, typeOf, facts, lerp, priceOf, improveCost, meltGain, craftCost, missing } from '../app/sim/parts.js';
import { bench, newState, step } from '../app/sim/vehicle.js'; import { rng } from '../app/sim/terrain.js';
const flat = { height: () => 0, surface: () => 'road' }, hp = s => s.eng.peakP / 745.7, put = (b, k, id, t) => cleanDesign({ ...b, parts: { ...b.parts, [k]: id && { id: `${typeOf(k)}.${id}`, t: t ?? b.parts[k]?.t ?? 1, q: .5 } } }), move = (b, m, x, z) => ({ ...b, pos: { ...b.pos, [m]: [x, z] } });
const four = (g = 1, x = {}) => kit(g, { block: 'four', pistons: 'm', head: 'v4', cam: 'sport', throttle: '56', header: '46', fuel: 'inject', radCore: 'l', rails: 'long', axles: 'wide', ...x });

test('every part has a slot, a price and something to say', () => { for (const id in PARTS) { const p = PARTS[id]; assert.ok(SLOTS[p.slot] && p.price > 0 && id.startsWith(p.slot + '.'), id); for (const t of [0, 4]) { const f = facts({ id, t, q: .5 }); assert.ok(f.length && f.every(([a, b]) => a && !/NaN|undefined/.test(b)), id + JSON.stringify(f)); } } });
test('the starter runs, and is slow, legal and reliable', () => { const s = buildSpec(STARTER), b = bench(s); assert.deepEqual(s.problems, []); assert.ok(hp(s) > 8 && hp(s) < 18 && b.top > 75 && b.top < 115 && s.eng.load < 1, `${hp(s)} ${b.top}`); });
test('a better grade of any part never makes that part worse', () => {
  const karts = [four(1, { comp: 'm', icCore: 'm', wingF: 's', wingR: 's' }), kit(1, { block: 'two2', pipe: 'chamS' }), kit(1, { block: 'rot2', header: '58', throttle: '70' }), kit(1, { housing: 'm', cells: '2' })];
  for (const b of karts) for (const k in b.parts) for (let t = 0; t < 4; t++) { const lo = buildSpec(put(b, k, b.parts[k].id.split('.')[1], t)), hi = buildSpec(put(b, k, b.parts[k].id.split('.')[1], t + 1)); assert.deepEqual(hi.problems, [], k);
    const good = s => hp(s) / s.mass, better = [good(hi) / good(lo), lo.eng.wear / hi.eng.wear, lo.eng.lag / (hi.eng.lag || 1), hi.cool / lo.cool, hi.fan / lo.fan, hi.brakeMu / lo.brakeMu, hi.tyre.road / lo.tyre.road, hi.tyreF.dirt / lo.tyreF.dirt, hi.tyre.dirt / lo.tyre.dirt, hi.flex / lo.flex, lo.mass / hi.mass, lo.cda / hi.cda, hi.downF / (lo.downF || 1), hi.downR / (lo.downR || 1), (lo.shift || 1) / (hi.shift || 1), hi.eng.redline / lo.eng.redline, hi.strength / lo.strength, hi.eff / lo.eff];
    assert.ok(Math.max(...better) > 1.0005, `${k} grade ${t + 1} changes nothing`); assert.ok(good(hi) > good(lo) * .985, `${k} grade ${t + 1} loses power: ${good(lo)} ${good(hi)}`); } });
test('part choices do what their names say', () => {
  const at = o => buildSpec(four(1, { springs: 'spring+4', rods: 'rod+4', ...o })).eng; assert.ok(at({ cam: 'torque' }).peakPRpm < at({ cam: 'race', throttle: '70' }).peakPRpm); assert.ok(at({ crank: 'giant' }).peakT > at({ crank: 'short' }).peakT * 1.4); assert.ok(at({ pistons: 'l' }).cc > at({ pistons: 's' }).cc);
  const two = p => hp(buildSpec(kit(2, { block: 'two2', throttle: '56', pipe: p }))); assert.ok(two('chamS') > two('short') * 1.08, 'a two-stroke wants its chamber');
  const wild = at({ ecu: 'wild', rods: 'rod+1' }), safe = at({ ecu: 'safe', rods: 'rod+1' }); assert.ok(wild.wear > safe.wear * 3 && wild.redline > safe.redline);
});
test('a turbo needs an intercooler to be at its best, and hates long pipes', () => {
  const T = { comp: 'm', gate: 'high', fuel: 'ethanol' }, no = buildSpec(four(2, T)), ic = buildSpec(four(2, { ...T, icCore: 'l' })), na = buildSpec(four(2)); console.log('hp plain, turbo, turbo and intercooler', [na, no, ic].map(s => hp(s).toFixed(0)).join(' ')); assert.ok(hp(no) > hp(na) * 1.15 && hp(ic) > hp(no) * 1.04);
  const b = four(2, T), near = buildSpec(b), farOff = buildSpec(move(b, 'turbo', .3, 1.05)); assert.ok(farOff.eng.lag > near.eng.lag * 1.2, `${near.eng.lag} ${farOff.eng.lag}`);
});
test('where you put things changes how it drives', () => {
  const b = { ...kit(1, { block: 'v6', pistons: 'l', crank: 'long', rails: 'xl', axles: 'xl', tyreR: 'slick-w', tyreF: 'street-m', radCore: 's' }) }, back = buildSpec(move(move(b, 'engine', 0, -.0), 'seat', 0, .33)), mid = buildSpec(move(move(b, 'engine', 0, .3), 'seat', 0, .66)); console.log('rear share', mid.rear.toFixed(2), back.rear.toFixed(2)); assert.ok(back.rear > mid.rear + .08);
  const turn = sp => { const s = newState(); for (let i = 0; i < 480; i++) step(s, { throttle: .9, brake: 0, steer: i > 120 ? 1 : 0 }, sp, flat); return s.heading; }; const m = turn(mid), k = turn(back); console.log('turned', m.toFixed(2), 'balanced', k.toFixed(2), 'tail-heavy'); assert.ok(k < m * .93, 'a light front end runs wide');
  const side = buildSpec(move(b, 'engine', .3, .25)); const s = newState(); for (let i = 0; i < 360; i++) step(s, { throttle: 1, brake: 0, steer: 0 }, side, flat); console.log('side', side.side.toFixed(2), 'drift', s.heading.toFixed(3)); assert.ok(Math.abs(s.heading) > .02, 'lopsided karts pull to one side');
  const e = buildSpec(kit(1, { block: 'twin', radCore: 'm' })), r = kit(1, { block: 'twin', radCore: 'm' }), open = buildSpec(move(r, 'radiator', 0, 1.05)), hidden = buildSpec(move(r, 'radiator', 0, .02)); assert.ok(open.cool > hidden.cool * 1.2, `air ${open.airR} ${hidden.airR}`); assert.deepEqual(e.problems, []);
});
test('parts cannot share a space or hang off the frame, and tidying up fixes it', () => {
  const b = move(four(), 'seat', 0, .2); assert.match(buildSpec(b).problems[0].text, /same place/); assert.deepEqual(buildSpec(arrange(b)).problems, []); assert.match(buildSpec(move(four(), 'radiator', .9, .6)).problems[0].text, /hangs off/);
});
test('a half-built engine says what it needs', () => { const s = buildSpec(put(STARTER, 'pistons', null)); assert.match(s.problems[0].text, /Engine needs: pistons/); assert.equal(s.problems[0].tab, 'engine'); assert.match(buildSpec(cleanDesign({ parts: {} })).problems[0].text, /engine or an electric motor/); });
test('3000 random piles of parts never break the maths', () => {
  const R = rng(99), pick = a => a[R() * a.length | 0], by = {}; for (const id in PARTS) (by[PARTS[id].slot] ||= []).push(id); let ok = 0;
  for (let i = 0; i < 3000; i++) { const raw = { parts: {}, pos: {} }; const all = ['block', 'housing', 'cells', ...new Set(Object.values(MODULES).flatMap(m => m.slots({ parts: {} }))), 'crank', 'pistons', 'rods', 'head', 'cam', 'springs', 'flywheel', 'bearings', 'ecu', 'head2', 'reeds', 'rotors', 'shaft', 'seals', 'ports']; for (const k of all) if (R() < .998 && !(k === 'housing' && R() < .6)) raw.parts[k] = { id: pick(by[typeOf(k)]), t: R() * 5 | 0, q: R() }; for (const m of PLACED) raw.pos[m] = [R() * 2 - 1, R() * 1.6 - .3];
    const s = buildSpec(i % 2 ? arrange(cleanDesign(raw)) : cleanDesign(raw)); if (!s.problems.length) ok++; const st = newState(); for (let j = 0; j < 120; j++) step(st, { throttle: 1, brake: j > 100 ? 1 : 0, steer: j > 40 ? 1 : -1 }, s, { height: (x, z) => Math.sin(x / 9) * 2 + Math.cos(z / 7) * 2, surface: () => pick(['dirt', 'road', 'sand']) });
    for (const v of [...s.eng.torque, ...s.ratios, s.mass, s.izz, s.rear, s.cool, st.x, st.y, st.u, st.r, st.rpm, st.temp, st.health]) assert.ok(Number.isFinite(v), JSON.stringify(raw)); } console.log('runnable random karts', ok); assert.ok(ok > 100);
});
test('steering, brakes and reverse', () => {
  for (const d of [STARTER, four(3)]) { const s = newState(), sp = buildSpec(d); for (let i = 0; i < 600; i++) step(s, { throttle: .6, brake: 0, steer: i > 300 ? 1 : 0 }, sp, flat); assert.ok(s.heading > .2 && Math.abs(s.r) < 4, `${s.heading}`); }
  const s = newState(), sp = buildSpec(STARTER); for (let i = 0; i < 960; i++) step(s, { throttle: 1, brake: 0, steer: 0 }, sp, flat); let n = 0; while (s.u > .5 && n++ < 1200) step(s, { throttle: 0, brake: 1, steer: 0 }, sp, flat); assert.ok(n < 700, `${n}`); for (let i = 0; i < 360; i++) step(s, { throttle: 0, brake: 1, steer: 0 }, sp, flat); assert.ok(s.u < -1);
});
test('share codes, old saves and junk', () => {
  const b = four(3, { comp: 'm' }); assert.deepEqual(decode(encode({ ...b, parts: { ...b.parts, cam: { ...b.parts.cam, u: 'abc' } } })), b); for (const x of ['hello', btoa('{"a":1}'), btoa('null')]) assert.equal(decode(x), null);
  const old = cleanDesign({ bore: 86, cylinders: 1, name: 'Old one', paint: '#123456' }); assert.equal(old.name, 'Old one'); assert.deepEqual(buildSpec(old).problems, []);
  const j = cleanDesign({ parts: { block: { id: 'constructor' }, crank: { id: 'pistons.m' }, cam: 7, seat: { id: 'seat.seat', t: 99, q: -5, u: '<b>' } }, pos: { seat: [1e9, NaN], __proto__: 1 }, name: 5 }); assert.deepEqual(Object.keys(j.parts), ['seat']); assert.deepEqual(j.parts.seat, { id: 'seat.seat', t: 4, q: 0 }); assert.equal(j.pos.seat[0], 1);
});
test('melting and making parts never makes something from nothing', () => { const worth = { steel: 4, alloy: 11, exotic: 48 }; for (const id in PARTS) { const c = craftCost(id), m = meltGain({ id, t: 1, q: .5 }); assert.ok(m.kg < c.kg, id); for (let t = 0; t < 4; t++) { const p = { id, t, q: .5 }, i = improveCost(p), a = meltGain(p), b = meltGain({ ...p, t: t + 1 }); assert.ok(b.kg * worth[b.mat] < a.kg * worth[a.mat] + i.kg * worth[i.mat], `${id} ${t}`); } } });
test('there are a great many karts', () => { let n = 0; const by = {}; for (const id in PARTS) by[PARTS[id].slot] = (by[PARTS[id].slot] || 0) + 1; for (const k of allSlots(four(1, { comp: 'm', icCore: 'm' }))) n += Math.log10(by[typeOf(k)] * GRADES.length); console.log(`one four-cylinder turbo layout alone: about 10^${n.toFixed(0)} combinations, before placement`); assert.ok(n > 30); });
