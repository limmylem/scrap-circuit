// Turns a build (parts, and where they sit) into a spec (what the physics drives).
import { simulateEngine, engineSize } from './engine.js';
import { PARTS, SLOTS, MODULES, LIGHT, GRADES, lerp, typeOf, slotsIn, allSlots, has, missing, kindOf, cleanPart, priceOf, slotName } from './parts.js';
import { cleanDecals, halfWidth } from './shapes.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), G = 9.81, DRIVER = 72;
export const TYRES = { // grip by surface
  street: { name: 'Street',  road: 1.02, dirt: .66, sand: .46, grass: .56 }, slick:  { name: 'Slick',   road: 1.38, dirt: .48, sand: .34, grass: .4 },
  knobby: { name: 'Knobbly', road: .84,  dirt: .95, sand: .7,  grass: .82 }, paddle: { name: 'Paddle',  road: .62,  dirt: .78, sand: 1.0, grass: .74 },
};
export const MATERIALS = { steel: { name: 'Steel', price: 4 }, alloy: { name: 'Alloy', price: 11 }, exotic: { name: 'Exotics', price: 48 } };
export const COLOURS = [['paint', 'Paint'], ['trim', 'Trim'], ['rims', 'Wheels'], ['block2', 'Engine paint']];
export const PLACED = Object.keys(MODULES).filter(m => MODULES[m].place);
const HOME = { engine: [0, .2], turbo: [.3, .12], cooler: [-.32, .42], radiator: [.36, .62], motor: [0, .2], battery: [-.34, .55], gearbox: [-.24, .12], seat: [0, .58], ballast: [0, .95] };

// Shorthand for ready-made karts: a grade, then parts by slot.
export function make(grade, parts, extra = {}) {
  const b = { name: 'Kart', paint: '#ff2f62', trim: '#3fe0c5', rims: '#eef1f8', block2: '#6d7488', decals: [], pos: {}, parts: {}, ...extra };
  for (const k in parts) if (parts[k]) { const [id, t] = parts[k].split('+'); b.parts[k] = { id: `${typeOf(k)}.${id}`, t: t ? +t : grade, q: .5 }; } return cleanDesign(arrange(b));
}
const BASE = { crank: 'mid', pistons: 'm', rods: 'rod', head: 'v2', cam: 'street', springs: 'spring', flywheel: 'mid', bearings: 'set', ecu: 'street', filter: 'panel', throttle: '34', runners: 'mid', fuel: 'carb', header: '36', pipe: 'mid', muffler: 'can', gbox: '3', gears: 'road', clutch: 'plate', sprocket: 'mid', diff: 'slip', chain: 'rear', rails: 'mid', braces: 'mid', floor: 'pan', axles: 'mid', coils: 'street', dampers: 'set', rimF: 's', tyreF: 'street-n', rimR: 'm', tyreR: 'street-n', discs: 's', pads: 'pad', seat: 'seat' };
export const kit = (grade, parts, extra) => { const all = { ...BASE, ...parts }, k = all.block ? PARTS['block.' + all.block.split('+')[0]].give.kind : 'electric', drop = k === 'electric' ? ['crank', 'pistons', 'rods', 'head', 'cam', 'springs', 'flywheel', 'bearings', 'ecu', 'filter', 'throttle', 'runners', 'fuel', 'header', 'pipe', 'muffler'] : k === 'two' ? ['head', 'cam', 'springs'] : k === 'rotary' ? ['crank', 'pistons', 'rods', 'head', 'cam', 'springs'] : [];
  for (const d of drop) if (!(d in parts)) delete all[d]; if (k === 'two') { all.head2 ||= 'high'; all.reeds ||= 'mid'; } if (k === 'rotary') { all.rotors ||= 'm'; all.shaft ||= 'shaft'; all.seals ||= 'seal'; all.ports ||= 'bridge'; } if (all.housing) { all.winding ||= 'even'; all.magnets ||= 'mag'; all.mbear ||= 'bear'; all.inverter ||= 'inv'; all.cells ||= '2'; all.bus ||= 'bar'; } if (all.comp) { all.turbine ||= 'scroll'; all.cartridge ||= 'core'; all.gate ||= 'mid'; } if (all.icCore) { all.icTanks ||= 'tank'; all.icHoses ||= 'hose'; } if (all.radCore) { all.radFan ||= 'fan'; all.radPump ||= 'pump'; } return make(grade, all, extra); };

const USUAL = { ...BASE, block: 'single', head2: 'high', reeds: 'mid', rotors: 'm', shaft: 'shaft', seals: 'seal', ports: 'bridge', comp: 's', turbine: 'scroll', cartridge: 'core', gate: 'low', icCore: 's', icTanks: 'tank', icHoses: 'hose', radCore: 's', radFan: 'fan', radPump: 'pump', housing: 's', winding: 'even', magnets: 'mag', mbear: 'bear', inverter: 'inv', cells: '1', bus: 'bar', shell: 'nose', wingF: 's', wingR: 's', ballast: '10' };
export const usual = slot => ({ id: `${typeOf(slot)}.${USUAL[slot]}`, t: 1, q: .5 }); // a sensible choice for an empty slot
const num = (v, a, b, d) => Number.isFinite(v) ? Math.round(clamp(v, a, b) * 1000) / 1000 : d;
// Accept a build from anywhere (old save, share code, network) and make it safe to use.
export function cleanDesign(raw) {
  if (!raw || typeof raw !== 'object') return cleanDesign(STARTER);
  if (!raw.parts || typeof raw.parts !== 'object') raw = { ...STARTER, name: raw.name, paint: raw.paint, trim: raw.trim, rims: raw.rims, block2: raw.block2, decals: raw.decals }; // from before karts were made of parts
  const b = { name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 28) : 'Unnamed', parts: {}, pos: {}, decals: cleanDecals(raw.decals) };
  for (const [k] of COLOURS) b[k] = /^#[0-9a-f]{6}$/i.test(raw[k]) ? raw[k] : { paint: '#ff2f62', trim: '#3fe0c5', rims: '#eef1f8', block2: '#6d7488' }[k];
  const take = k => { const p = Object.hasOwn(raw.parts, k) ? cleanPart(raw.parts[k]) : null; if (p && PARTS[p.id].slot === typeOf(k)) b.parts[k] = p; };
  take('block'); take('housing'); take('cells'); for (const k of allSlots(b)) if (!b.parts[k]) take(k); // the core part decides which slots exist
  for (const m of PLACED) { const p = raw.pos && Object.hasOwn(raw.pos, m) ? raw.pos[m] : null; b.pos[m] = Array.isArray(p) ? [num(p[0], -1, 1, HOME[m][0]), num(p[1], -.3, 1.3, HOME[m][1])] : [...HOME[m]]; } return b;
}

// Read the parts as the numbers the engine and driving models work with.
export function numbers(b) {
  const P = b.parts, g = (k, f, d) => P[k] ? PARTS[P[k].id].give[f] ?? d : d, S = (k, d) => P[k] ? lerp(P[k], SLOTS[typeOf(k)][3]) : d, kind = kindOf(b) || 'four', bk = P.block ? PARTS[P.block.id].give : { kind, layout: 'inline', n: 1 }, el = kind === 'electric', two = kind === 'two', rot = kind === 'rotary';
  const mat = P.block?.t ?? 1, d = {
    name: b.name, paint: b.paint, trim: b.trim, rims: b.rims, block2: b.block2, decals: b.decals, kind, layout: bk.layout, cylinders: bk.n, vAngle: bk.v || 90, bore: g('pistons', 'bore', 62), stroke: g('crank', 'stroke', 56), rotorCc: g('rotors', 'cc', 290),
    compression: rot ? g('rotors', 'comp', 9.2) : g('pistons', 'comp', 9) * (two ? g('head2', 'comp', 9) / 9.6 : 1), flywheel: g('flywheel', 'fly', 3) * (1 - S('flywheel', 0)), valves: g('head', 'valves', 2), cam: g(two ? 'reeds' : rot ? 'ports' : 'cam', 'cam', 238),
    throttle: g('throttle', 'thr', 34), runner: g('runners', 'run', 310), exhLen: g('pipe', 'len', 640), chamber: g('pipe', 'chamber', 0), exhDia: g('header', 'dia', 36), boost: has(b, 'turbo') && !missing(b, 'turbo').length ? g('gate', 'boost', 0) * S('gate', 1) : 0, turbo: g('comp', 'turbo', .28), loud: !P.muffler || P.muffler.id === 'muffler.tip',
    fuel: g('fuel', 'fuel', 'petrol'), lambda: .88 + g('fuel', 'mix', 0) * (1.3 - S('fuel', 1)) + (1 - S('fuel', 1)) * .16, motor: P.housing ? g('housing', 'kw', 0) * Math.min(S('magnets', 1), S('inverter', 1)) * S('winding', 1) : 0, winding: g('winding', 'wind', .42), battery: g('cells', 'kwh', .3),
    gears: g('gbox', 'gears', 3), diff: g('diff', 'diff', .5), drive: g('chain', 'drive', 'rwd'), radiator: g('radCore', 'rad', 0), wheelbase: g('rails', 'L', 1.36), track: g('axles', 'track', 1.2), tube: g('braces', 'tube', 33), frame: (P.rails?.t ?? 1) > 3 ? 'carbon' : 'steel', ride: g('coils', 'ride', .13), spring: g('coils', 'stiff', .5), brakes: g('discs', 'brk', .32),
    wingF: g('wingF', 'wing', 0), wingR: g('wingR', 'wing', 0), tyre: g('tyreR', 'tyre', 'street'), tyre2: g('tyreF', 'tyre', 'street'), tyreRF: g('rimF', 'r', .15), tyreRR: g('rimR', 'r', .185), tyreWF: g('tyreF', 'w', 140), tyreWR: g('tyreR', 'w', 140), body: g('shell', 'body', 'bare'), ic: g('icCore', 'ic', 0), icW: g('icCore', 'w', .3), radW: g('radCore', 'w', .24), ballast: g('ballast', 'kg', 0), grades: { block: mat },
  };
  const slick = S(rot ? 'rotors' : 'pistons', 0);
  d.muffler = P.muffler ? 1 : 0; d.stat = { tol: S('bearings', S('mbear', 0) ? .3 : 0), bar: S('block', 24), density: [1.12, 1, .74, .62, .54][mat], light: [1.1, 1, .88, .78, .66][P[rot ? 'shaft' : 'crank']?.t ?? 1], speed: S(rot ? 'seals' : 'rods', 17.5), head: S(two ? 'head2' : rot ? 'ports' : 'head', 1), lift: S('cam', 1), balance: S(rot ? 'shaft' : 'crank', 1), reed: S('reeds', 1), springs: S('springs', 7000), slick, map: S('ecu', .4), comp: S('comp', 1), lag: S('turbine', 1) * S('cartridge', 1),
    air: S('filter', .97) * (1 + g('filter', 'air', 0)) * S('throttle', 1) * S('runners', 1) * S('header', 1) * S('pipe', 1) * (P.muffler ? S('muffler', 1) + g('muffler', 'flow', 0) : 1.015), ic: 0, crate: S('cells', 32) * S('bus', 1), shed: S('housing', 1), bear: S('mbear', 10000) };
  // The computer sets the rev limit from the weakest thing that spins.
  const limitBy = el ? 'mbear' : rot ? 'seals' : kind === 'four' && d.stat.springs < d.stat.speed * 30000 / d.stroke ? 'springs' : 'rods', stroke = rot ? 55 * Math.cbrt(d.rotorCc / 300) : d.stroke, limits = el ? [S('mbear', 10000)] : [d.stat.speed * 30000 / stroke, ...(kind === 'four' ? [d.stat.springs] : [])]; d.redline = Math.round(clamp(Math.min(...limits) * (el ? .92 : g('ecu', 'limit', .93)), 3000, 18000) / 100) * 100;
  d.limitBy = limitBy; d.advance = 14 + d.redline * .72 / 1000 * 1.7 + ((rot ? 62 : d.bore) - 60) * .12 - d.boost * 7 - (d.compression - 9) * .8; return d;
}

// How much room each assembly takes on the kart: [across, along], in metres.
export function footprint(m, d) {
  const e = m === 'engine' && engineSize(d), k = Math.cbrt(Math.max(5, d.motor) / 40), c = Math.cbrt(d.battery * 2.6e-3), t = .12 + d.turbo * .15;
  return { engine: () => [Math.max(.16, e.width * .92), e.length], turbo: () => [t, t], cooler: () => [d.icW, .1], radiator: () => [d.radW, .09], motor: () => [.1 + .2 * k, .1 + .16 * k], battery: () => [c * .9, c * 1.15], gearbox: () => [.17, .17 + d.gears * .012], seat: () => [.42, .46], ballast: () => [.1 + d.ballast * .004, .16] }[m]();
}
const boxesOf = (b, d) => PLACED.filter(m => has(b, m)).map(m => { const [w, l] = footprint(m, d); return { m, x: b.pos[m][0], z: b.pos[m][1] * d.wheelbase, w, l }; });
const over = (a, b, gap = -.012) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.z - b.z) < (a.l + b.l) / 2 + gap;
export const deck = d => ({ x: halfWidth(d.track) + .2, z0: -.2, z1: d.wheelbase + .22 }); // the area parts may sit on
const outside = (q, k) => Math.abs(q.x) + q.w / 2 > k.x + .012 || q.z - q.l / 2 < k.z0 - .012 || q.z + q.l / 2 > k.z1 + .012;
// Move an assembly to the nearest free space. Without a name, it only moves what does not fit.
export function arrange(b, only) {
  const d = numbers(b), k = deck(d), out = { ...b, pos: { ...b.pos } }; for (const m of PLACED) out.pos[m] ||= [...HOME[m]];
  const list = boxesOf(out, d), order = ['seat', 'engine', 'motor', 'gearbox', 'battery', 'radiator', 'turbo', 'cooler', 'ballast'], placed = []; list.sort((p, q) => (p.m === only) - (q.m === only) || order.indexOf(p.m) - order.indexOf(q.m));
  for (const q of list) { let best = null, bd = 1e9; const bad = (x, z) => { const t = { ...q, x, z }; return outside(t, k) || placed.some(o => over(t, o, .01)); };
    if (bad(q.x, q.z)) { for (let z = k.z0; z <= k.z1; z += .03) for (let x = -k.x; x <= k.x; x += .03) { const e = Math.hypot(x - q.x, (z - q.z) * .8); if (e < bd && !bad(x, z)) { bd = e; best = [x, z]; } } if (best) { [q.x, q.z] = best; out.pos[q.m] = [Math.round(q.x * 1000) / 1000, Math.round(q.z / d.wheelbase * 1000) / 1000]; } } placed.push(q); }
  return out;
}

export function buildSpec(raw) {
  const b = raw.parts ? raw : cleanDesign(raw), d = numbers(b), P = b.parts, S = (k, v) => P[k] ? lerp(P[k], SLOTS[typeOf(k)][3]) : v, boxes = boxesOf(b, d), at = Object.fromEntries(boxes.map(q => [q.m, q])), kg = m => slotsIn(b, m).reduce((t, s) => t + (P[s] ? PARTS[P[s].id].kg * LIGHT[P[s].t] : 0), 0);
  // Air reaches a cooler from the front. Anything big in front of it blocks some of that.
  const air = q => clamp(1 - boxes.filter(o => o !== q && o.z > q.z && o.w * o.l > .02).reduce((t, o) => { const lap = Math.min(q.x + q.w / 2, o.x + o.w / 2) - Math.max(q.x - q.w / 2, o.x - o.w / 2); return t + Math.max(0, lap) / q.w * .65; }, 0), .35, 1), far = (p, q) => p && q ? Math.max(0, Math.hypot(p.x - q.x, p.z - q.z) - (p.l + q.l) / 2) : 0;
  const airR = at.radiator ? air(at.radiator) : 1, airC = at.cooler ? air(at.cooler) : 1, cooled = at.cooler && !missing(b, 'cooler').length; d.stat.ic = cooled ? Math.min(1.1, d.ic * S('icCore', 1) * S('icTanks', 1) * airC) : 0;
  const pipes = at.turbo ? cooled ? far(at.turbo, at.cooler) + far(at.cooler, at.engine) : far(at.turbo, at.engine) : 0; d.stat.lag *= 1 + pipes * .7 * (cooled ? S('icHoses', 1) : 1);
  const eng = simulateEngine(d), frameG = P.rails?.t ?? 1;
  const stiffK = S('rails', 1) * S('braces', 1), frameKg = (d.wheelbase * 2 + d.track * 3 + 1.5) * (d.tube / 30) ** 1.6 * 1.7 * [1.12, 1, .74, .55, .34][frameG] + kg('frame'), wheelKg = 2 * (d.tyreRF * 9 + d.tyreWF * .012) * (.5 + d.tyreRF * 2.2) * .7 + 2 * (d.tyreRR * 9 + d.tyreWR * .012) * (.5 + d.tyreRR * 2.2) * .7 + kg('wheels') * .7;
  const base = frameKg + wheelKg + kg('susp') + kg('brakes') + kg('body') * .8, own = { engine: eng.mass + kg('engine') + kg('intake') + kg('exhaust'), seat: DRIVER + kg('seat'), gearbox: kg('gearbox') + eng.peakT * .015 };
  const load = boxes.map(q => ({ ...q, kg: own[q.m] ?? kg(q.m) })), mass = base + load.reduce((t, q) => t + q.kg, 0), sum = f => load.reduce((t, q) => t + q.kg * f(q), 0), L = d.wheelbase;
  // Centre of gravity from where everything sits: along the kart (0 = front axle, 1 = rear axle) and across it.
  const cgz = (base * L * .48 + sum(q => q.z)) / mass, cgx = sum(q => q.x) / mass, rearRaw = 1 - cgz / L, rear = clamp(rearRaw, .1, .92), side = cgx / (d.track / 2);
  const stiff = (d.tube / 32) ** 3 * stiffK * [1, 1, .95, 1, 1.1][frameG], flex = clamp(stiff / ((mass / 190) * (1 + eng.peakP / 9e4) * .7) * (1.35 / L) ** .5, .4, 1);
  const cgH = d.ride + .15 + eng.size.height * .5 * own.engine / mass + (at.motor ? .02 : 0), tyreOf = (t, k) => Object.fromEntries(['road', 'dirt', 'sand', 'grass'].map(s => [s, TYRES[t][s] * S(k, 1) * S('diff', 1) ** .5 * S('coils', 1) * (s === 'road' ? S('dampers', 1) ** .4 : S('dampers', 1))]));
  const cda = .42 + d.track * .13 + d.radiator * .2 + d.icW * (at.cooler ? .06 : 0) + (d.wingF + d.wingR) * .2 + (d.tyreWF + d.tyreWR) * .00035 + (P.shell ? PARTS[P.shell.id].give.cda : 0) - S('floor', 0) - (P.wingR ? 0 : 0), eff = S('gears', .88) * S('sprocket', 1);
  // The final drive is cut to suit the speed this kart can reach.
  let vmax = 5; while (vmax < 85 && eng.peakP * eff * .97 > (.6 * cda * vmax ** 3 + .016 * mass * G * vmax)) vmax += .25;
  const wr = d.drive === 'fwd' ? d.tyreRF : d.tyreRR, topR = (eng.kind === 'electric' ? eng.redline * .95 : Math.min(eng.redline, eng.peakPRpm * 1.06)) * Math.PI / 30 * wr / (vmax * (P.sprocket ? PARTS[P.sprocket.id].give.tall : 1)), spread = P.gears ? PARTS[P.gears.id].give.spread ** ((d.gears - 1) / (eng.kind === 'electric' ? 8 : 3.2)) : 2, ratios = Array.from({ length: d.gears }, (_, i) => d.gears === 1 ? topR : topR * spread ** (1 - i / (d.gears - 1)));
  const problems = [], say = (text, tab) => problems.push({ text, tab });
  if (!P.block && !P.housing) say('Your kart needs an engine or an electric motor. Start with an engine block.', 'engine');
  else for (const m in MODULES) { const gap = missing(b, m); if (gap.length) say(`${MODULES[m].name} needs: ${gap.slice(0, 3).map(s => slotName(s).toLowerCase()).join(', ')}${gap.length > 3 ? ` and ${gap.length - 3} more` : ''}.`, m); }
  if (!problems.length) { const k = deck(d); for (const q of boxes) { if (outside(q, k)) say(`${MODULES[q.m].name} hangs off the frame. Move it, or fit a bigger frame.`, 'layout'); for (const o of boxes) if (o.m > q.m && over(q, o)) say(`${MODULES[q.m].name} and ${MODULES[o.m].name.toLowerCase()} are in the same place.`, 'layout'); } if (eng.peakP < 1500) say('This engine barely runs. Its parts do not suit each other.', 'engine'); if (rearRaw < .1 || rearRaw > .92) say('Nearly all the weight is on one axle, so it would tip over.', 'layout'); }
  const wide = 1.1 * (P.wingF ? S('wingF', 1) : 0), wideR = 1.5 * (P.wingR ? S('wingR', 1) : 0);
  return {
    build: b, design: d, eng, mass, problems, ratios, rear, side: clamp(side, -.6, .6), cgx, cgz, cgH, flex, L, track: d.track, a: L * rear, b: L * (1 - rear), load, airR, airC, pipes,
    izz: .55 * mass * (L ** 2 + d.track ** 2) / 9 + load.reduce((t, q) => t + q.kg * ((q.z - cgz) ** 2 + (q.x - cgx) ** 2), 0), cda, downF: d.wingF * wide, downR: d.wingR * wideR,
    brakeMu: (.35 + d.brakes * 1.2) * S('pads', 1), strength: stiff * (P.shell ? PARTS[P.shell.id].give.tough || 1.1 : 1), cool: .1 + (missing(b, 'radiator').length || !P.radCore ? 0 : 5 * d.radiator ** 1.5 * S('radCore', 1) * S('radPump', 1) * airR), fan: P.radFan ? S('radFan', 1) : 1, shift: d.gears === 1 ? 0 : S('clutch', .22), eff,
    frameKg, engineKg: own.engine + (at.motor ? kg('motor') : 0), tyre: tyreOf(d.tyre, 'tyreR'), tyreF: tyreOf(d.tyre2, 'tyreF'),
  };
}
export const STARTER = { ...kit(0, { block: 'single', crank: 'long', pistons: 'l', cam: 'torque', throttle: '34', runners: 'long', header: '36', pipe: 'long', flywheel: 'mid', tyreF: 'street-n', tyreR: 'street-n' }), name: 'Rusty Start' };
export const partsOf = b => Object.values(b.parts), valueOf = b => partsOf(b).reduce((t, p) => t + priceOf(p), 0);

// Road speed (m/s) at an rpm in a gear, with no wheelspin.
export const speedIn = (spec, gear, rpm) => rpm / spec.ratios[gear] * Math.PI / 30 * (spec.design.drive === 'fwd' ? spec.design.tyreRF : spec.design.tyreRR);
const bare = b => ({ ...cleanDesign(b), parts: Object.fromEntries(Object.entries(cleanDesign(b).parts).map(([k, { u, ...p }]) => [k, p])) });
export const encode = b => btoa(unescape(encodeURIComponent(JSON.stringify(bare(b)))));
export function decode(code) { try { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); return o && typeof o === 'object' && o.parts && typeof o.parts === 'object' ? bare(o) : null; } catch { return null; } }
