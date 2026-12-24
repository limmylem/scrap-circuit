// Turns a design (what the player drew up) into a spec (what the physics drives).
import { simulateEngine, BLOCKS, INTERNALS, FUELS, LAYOUTS, KINDS } from './engine.js';
import { cleanFrame, frameStats, cleanCam, cleanPipe, cleanDecals } from './shapes.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export const TYRES = { // grip by surface
  street: { name: 'Street',  road: 1.02, dirt: .66, sand: .46, grass: .56, cost: 1 },
  slick:  { name: 'Slick',   road: 1.38, dirt: .48, sand: .34, grass: .4, cost: 3 },
  knobby: { name: 'Knobbly', road: .84,  dirt: .95, sand: .7,  grass: .82, cost: 1.8 },
  paddle: { name: 'Paddle',  road: .62,  dirt: .78, sand: 1.0, grass: .74, cost: 2.4 },
};
export const FRAMES = {
  steel:  { name: 'Steel tube', density: 1,   stiff: 1,   mat: 'steel' },
  alloy:  { name: 'Alloy tube', density: .45, stiff: .62, mat: 'alloy' },
  carbon: { name: 'Carbon',     density: .28, stiff: 1.15, mat: 'exotic' },
};
export const DRIVES = { rwd: 'Rear', fwd: 'Front', awd: 'All four' };
export const BODIES = { bare: 'Bare frame', nose: 'Nose cone', tub: 'Bathtub', cage: 'Roll cage' };
export const MATERIALS = { steel: { name: 'Steel', price: 4 }, alloy: { name: 'Alloy', price: 11 }, exotic: { name: 'Exotics', price: 48 } };

// Every adjustable part. [group, key, label, min, max, step, unit, help]
export const SLIDERS = [
  ['engine', 'engines', 'Number of engines', 1, 3, 1, '', 'Joined end to end. More power without a bigger crank, and they share the wear.'],
  ['engine', 'cylinders', 'Cylinders', 1, 12, 1, '', 'More cylinders rev smoother but add weight and length.'],
  ['engine', 'vAngle', 'V angle', 15, 170, 1, '°', 'Changes firing order spacing: smoothness, width and sound.'],
  ['engine', 'bore', 'Bore', 35, 110, .5, 'mm', 'Wide pistons fit bigger valves, so they breathe at high rpm.'],
  ['engine', 'stroke', 'Stroke', 30, 120, .5, 'mm', 'Long stroke adds torque but raises piston speed.'],
  ['engine', 'rotorCc', 'Chamber size', 80, 800, 5, 'cc', 'Per rotor. Bigger adds torque but the seals move faster.'],
  ['engine', 'motor', 'Electric motor', 0, 250, 1, 'kW', 'Alone it drives the kart. Next to a fuel engine it makes a hybrid.'],
  ['engine', 'winding', 'Motor winding', 0, 1, .01, '', '0 is wound for torque, 1 for high rpm. Torque winding runs hotter.'],
  ['engine', 'battery', 'Battery', .3, 14, .1, 'kWh', 'Feeds the motor. Too small limits power and runs flat; too big is heavy.'],
  ['engine', 'compression', 'Compression', 6, 17, .1, ':1', 'More squeeze means more power, until the fuel knocks.'],
  ['engine', 'redline', 'Redline', 3000, 18000, 100, 'rpm', 'Revving past what the internals can take wears the engine out.'],
  ['engine', 'flywheel', 'Flywheel', .5, 12, .1, 'kg', 'Light revs up quickly. Heavy pulls away cleanly.'],
  ['engine', 'tolerance', 'Workmanship', 0, 1, .01, '', 'Tighter fits: a little more power and much less wear. The last few percent cost a fortune.'],
  ['breathing', 'valves', 'Valves per cylinder', 2, 5, 1, '', 'More valve area lets the engine breathe at higher rpm.'],
  ['breathing', 'cam', 'Cam duration', 200, 320, 1, '°', 'Short makes low-end torque. Long moves power up the rev range.'],
  ['breathing', 'throttle', 'Throttle bore', 15, 140, 1, 'mm', 'Too small strangles the top end; too big goes soft down low.'],
  ['breathing', 'runner', 'Intake runner', 90, 700, 5, 'mm', 'Adds a torque bump at one rpm. Shorter moves the bump higher.'],
  ['breathing', 'exhLen', 'Exhaust length', 250, 1600, 10, 'mm', 'Tuned like an organ pipe: shorter helps at higher rpm.'],
  ['breathing', 'exhDia', 'Exhaust diameter', 18, 70, 1, 'mm', 'Narrow keeps gas moving at low rpm. Wide flows at high rpm.'],
  ['breathing', 'boost', 'Turbo boost', 0, 2.5, .05, 'bar', 'Zero means no turbo. Boost needs strong parts and lower compression.'],
  ['breathing', 'turbo', 'Turbo size', 0, 1, .01, '', 'Big turbos make more power but take longer to spin up.'],
  ['breathing', 'lambda', 'Fuel mixture', .7, 1.15, .01, 'λ', 'Around 0.88 makes best power. Lean mixtures knock sooner.'],
  ['breathing', 'advance', 'Spark timing', 0, 50, .5, '°', 'High rpm wants more advance. Boost wants less.'],
  ['drive', 'gears', 'Gears', 1, 8, 1, '', 'More gears keep the engine in its power band, but add weight.'],
  ['drive', 'first', 'First gear', 1, 5, .01, ':1', 'Taller number, harder launch.'],
  ['drive', 'top', 'Top gear', .4, 3, .01, ':1', 'Smaller number, higher top speed if you have the power.'],
  ['drive', 'final', 'Final drive', 1, 9, .05, ':1', 'Multiplies every gear.'],
  ['drive', 'diff', 'Differential lock', 0, 1, .01, '', 'Locked puts power down but pushes wide in corners.'],
  ['drive', 'radiator', 'Radiator size', 0, 1, .01, '', 'Cools the engine. Costs weight and drag.'],
  ['chassis', 'wheelbase', 'Wheelbase', .9, 2.6, .01, 'm', 'Short turns quickly. Long is stable and fits long engines.'],
  ['chassis', 'track', 'Track width', .8, 1.9, .01, 'm', 'Wide resists rolling, so tyres share the load better.'],
  ['chassis', 'tube', 'Frame tube', 18, 60, 1, 'mm', 'Thick tube is stiff and survives crashes, but is heavy.'],
  ['chassis', 'enginePos', 'Engine position', 0, 1, .01, '', '0 is front, 1 is rear. Weight over the driven wheels helps grip.'],
  ['chassis', 'ride', 'Ride height', .04, .4, .01, 'm', 'Low corners better on tarmac. High copes with dunes and dirt.'],
  ['chassis', 'spring', 'Spring stiffness', 0, 1, .01, '', 'Stiff for tarmac, soft for rough ground.'],
  ['chassis', 'brakes', 'Brake size', .1, 1, .01, '', 'Bigger stops harder and weighs more.'],
  ['chassis', 'wingF', 'Front wing', 0, 1, .01, '', 'Presses the front tyres down at speed, for drag.'],
  ['chassis', 'wingR', 'Rear wing', 0, 1, .01, '', 'Presses the rear tyres down at speed, for drag.'],
  ['tyres', 'tyreRF', 'Front radius', .11, .4, .005, 'm', 'Bigger rolls over rough ground more easily.'],
  ['tyres', 'tyreRR', 'Rear radius', .11, .45, .005, 'm', 'Bigger raises gearing: faster top end, softer launch.'],
  ['tyres', 'tyreWF', 'Front width', 70, 340, 5, 'mm', 'Wider grips more, with extra weight and drag.'],
  ['tyres', 'tyreWR', 'Rear width', 70, 400, 5, 'mm', 'Wider grips more, with extra weight and drag.'],
];
export const CHOICES = [
  ['engine', 'kind', 'Engine type', KINDS],
  ['engine', 'layout', 'Layout', LAYOUTS],
  ['engine', 'block', 'Block', BLOCKS], ['engine', 'internals', 'Rods and pistons', INTERNALS],
  ['breathing', 'fuel', 'Fuel', FUELS], ['drive', 'drive', 'Driven wheels', DRIVES],
  ['chassis', 'frame', 'Frame material', FRAMES], ['tyres', 'tyre', 'Compound', TYRES], ['body', 'body', 'Bodywork', BODIES],
];
// Which settings matter for this design. The garage hides the rest.
export function uses(d, k) {
  const el = d.kind === 'electric', piston = d.kind === 'four' || d.kind === 'two', volt = el || d.motor > 0;
  if (['winding', 'battery'].includes(k)) return volt; if (k === 'rotorCc') return d.kind === 'rotary'; if (k === 'motor' || k === 'engines' || k === 'tolerance' || k === 'redline') return true;
  if (['bore', 'stroke', 'layout'].includes(k)) return piston; if (k === 'vAngle') return piston && d.layout === 'v'; if (k === 'valves' || k === 'camCurve') return d.kind === 'four'; if (k === 'turbo') return !el && d.boost > 0;
  if (['cylinders', 'compression', 'flywheel', 'block', 'internals', 'cam', 'throttle', 'runner', 'exhLen', 'exhDia', 'exhPath', 'boost', 'lambda', 'advance', 'fuel'].includes(k)) return !el && !(k === 'exhLen' && d.exhPath);
  if (k === 'first' || k === 'top') return !d.ratios; return true;
}
export const COLOURS = [['body', 'paint', 'Paint'], ['body', 'trim', 'Trim'], ['body', 'rims', 'Wheels'], ['body', 'block2', 'Engine paint']];

export const STARTER = {
  name: 'Rusty Start', layout: 'inline', cylinders: 1, vAngle: 90, bore: 86, stroke: 68, compression: 8.4, redline: 4600, flywheel: 4,
  block: 'iron', internals: 'cast', valves: 2, cam: 226, throttle: 28, runner: 420, exhLen: 800, exhDia: 32, boost: 0, turbo: .3, lambda: .9, advance: 20,
  fuel: 'petrol', gears: 3, first: 2.6, top: 1, final: 3.6, diff: .5, radiator: .12, drive: 'rwd', frame: 'steel', wheelbase: 1.3, track: 1.15,
  tube: 32, enginePos: .75, ride: .13, spring: .5, brakes: .35, wingF: 0, wingR: 0, tyre: 'street', tyreRF: .16, tyreRR: .19, tyreWF: 130, tyreWR: 170,
  kind: 'four', engines: 1, rotorCc: 300, motor: 0, winding: .4, battery: 2, tolerance: 0, ratios: null, camCurve: null, exhPath: null, frameShape: null, decals: [],
  body: 'bare', paint: '#ff2f62', trim: '#3fe0c5', rims: '#eef1f8', block2: '#6d7488',
};

// Sold in the parts shop. `need` says when a design uses it.
const piston = d => d.kind === 'four' || d.kind === 'two', burns = d => d.kind !== 'electric';
export const SHOP = [
  { id: 'reeds',  name: 'Reed valve press',    price: 400,  info: 'Two-stroke engines', need: d => d.kind === 'two' },
  { id: 'couple', name: 'Engine coupler',      price: 900,  info: 'Two or three engines in one kart', need: d => d.engines > 1 },
  { id: 'gauge',  name: 'Precision grinder',   price: 1200, info: 'Workmanship above 0.3', need: d => d.tolerance > .3 },
  { id: 'rotor',  name: 'Rotor housing mill',  price: 2200, info: 'Rotary engines', need: d => d.kind === 'rotary' },
  { id: 'volt',   name: 'Motor winding bench', price: 2600, info: 'Electric motors and hybrids', need: d => d.kind === 'electric' || d.motor > 0 },
  { id: 'multi',  name: 'Multi-cylinder crank jig', price: 250,  info: 'Build 3 to 6 cylinders', need: d => d.cylinders > 2 && piston(d) },
  { id: 'layout', name: 'V, flat and radial casting', price: 450, info: 'Every engine layout', need: d => d.layout !== 'inline' && piston(d) },
  { id: 'knobby', name: 'Knobbly tyre moulds', price: 200,  info: 'Grip on dirt and grass', need: d => d.tyre === 'knobby' },
  { id: 'paddle', name: 'Paddle tyre moulds',  price: 350,  info: 'Grip on sand', need: d => d.tyre === 'paddle' },
  { id: 'forged', name: 'Drop forge',          price: 600,  info: 'Forged rods and pistons', need: d => d.internals === 'forged' && burns(d) },
  { id: 'alloy',  name: 'Alloy foundry',       price: 800,  info: 'Alloy blocks and frames', need: d => (d.block === 'alloy' && burns(d)) || d.frame === 'alloy' },
  { id: 'heads',  name: 'Multi-valve heads',   price: 700,  info: '3, 4 or 5 valves per cylinder', need: d => d.valves > 2 && d.kind === 'four' },
  { id: 'wings',  name: 'Wing kit',            price: 500,  info: 'Front and rear downforce', need: d => d.wingF > 0 || d.wingR > 0 },
  { id: 'gears',  name: 'Close-ratio gearbox', price: 650,  info: '5 to 8 gears', need: d => d.gears > 4 },
  { id: 'fuel',   name: 'Race fuel rig',       price: 900,  info: 'Ethanol and methanol', need: d => d.fuel !== 'petrol' && burns(d) },
  { id: 'slick',  name: 'Slick tyre moulds',   price: 1100, info: 'Maximum tarmac grip', need: d => d.tyre === 'slick' },
  { id: 'turbo',  name: 'Turbo workshop',      price: 1600, info: 'Any boost, any size', need: d => d.boost > 0 && burns(d) },
  { id: 'awd',    name: 'Transfer case',       price: 1800, info: 'Drive all four wheels', need: d => d.drive === 'awd' },
  { id: 'big',    name: 'Giant crank lathe',   price: 3000, info: '7 to 12 cylinders', need: d => d.cylinders > 6 && piston(d) },
  { id: 'exotic', name: 'Exotics lab',         price: 5000, info: 'Titanium, billet and carbon', need: d => (burns(d) && (d.internals === 'titanium' || d.block === 'billet')) || d.frame === 'carbon' },
];
export const missingTools = (d, owned) => SHOP.filter(t => t.need(d) && !owned.includes(t.id));

const LEGAL = { kind: KINDS, layout: LAYOUTS, block: BLOCKS, internals: INTERNALS, fuel: FUELS, drive: DRIVES, frame: FRAMES, tyre: TYRES, body: BODIES };
// Accept a design from anywhere (old save, share code, network) and make it safe to use.
export function cleanDesign(raw) {
  const d = { ...STARTER };
  if (!raw || typeof raw !== 'object') return d;
  for (const [, k, , lo, hi, step] of SLIDERS) { const v = Number(raw[k]); if (raw[k] != null && Number.isFinite(v)) d[k] = clamp(step === 1 ? Math.round(v) : v, lo, hi); }
  for (const k in LEGAL) if (Object.hasOwn(LEGAL[k], raw[k])) d[k] = raw[k];
  for (const [, k] of COLOURS) if (/^#[0-9a-f]{6}$/i.test(raw[k])) d[k] = raw[k];
  if (d.kind === 'electric' && d.motor < 5) d.motor = 15;
  d.ratios = Array.isArray(raw.ratios) && raw.ratios.length === d.gears && raw.ratios.every(v => typeof v === 'number' && v > 0 && v < 100) ? raw.ratios.map(v => Math.round(clamp(v, .3, 6) * 1000) / 1000) : null;
  d.camCurve = cleanCam(raw.camCurve); d.exhPath = cleanPipe(raw.exhPath); d.frameShape = cleanFrame(raw.frameShape); d.decals = cleanDecals(raw.decals);
  if (typeof raw.name === 'string' && raw.name.trim()) d.name = raw.name.trim().slice(0, 28);
  return d;
}

const G = 9.81, DRIVER = 72;
export function buildSpec(d) {
  const eng = simulateEngine(d), frame = FRAMES[d.frame];
  const drawn = d.frameShape ? frameStats(d.frameShape, d.wheelbase, d.track) : null;
  const frameKg = (d.wheelbase * 2 + d.track * 3 + 1.5) * (drawn ? drawn.length / drawn.standard : 1) * (d.tube / 30) ** 1.6 * 2.1 * frame.density;
  const wheelKg = 2 * (d.tyreRF * 9 + d.tyreWF * .012) * (.5 + d.tyreRF * 2.2) + 2 * (d.tyreRR * 9 + d.tyreWR * .012) * (.5 + d.tyreRR * 2.2);
  const driveKg = 3 + d.gears * 1.3 + eng.peakT * .02 + (d.drive === 'awd' ? 14 : 0);
  const extraKg = 1 + d.radiator * 20 + d.brakes * 9 + (d.wingF + d.wingR) * 3 + { bare: 0, nose: 3, tub: 9, cage: 12 }[d.body];
  const mass = DRIVER + frameKg + wheelKg + driveKg + extraKg + eng.mass;
  // Centre of gravity, 0 = front axle, 1 = rear axle.
  const ep = .12 + d.enginePos * .86;
  const rear = (DRIVER * .5 + (frameKg + extraKg) * .5 + wheelKg * .53 + driveKg * .8 + eng.mass * ep) / mass;
  const stiff = (d.tube / 32) ** 3 * frame.stiff * (drawn ? drawn.stiff : 1), flex = clamp(stiff / ((mass / 190) * (1 + eng.peakP / 9e4) * .7), .4, 1);
  const cgH = d.ride + .16 + eng.size.height * eng.mass / mass * .5;
  const ratios = d.ratios ? d.ratios.map(r => r * d.final) : Array.from({ length: d.gears }, (_, i) => (d.gears === 1 ? d.first : d.first * (d.top / d.first) ** (i / (d.gears - 1))) * d.final);
  const problems = [];
  if (eng.size.length > d.wheelbase * .8) problems.push(`Engine is ${eng.size.length.toFixed(2)} m long. This frame fits ${(d.wheelbase * .8).toFixed(2)} m.`);
  if (eng.size.width > d.track * .95) problems.push(`Engine is ${eng.size.width.toFixed(2)} m wide. This frame fits ${(d.track * .95).toFixed(2)} m.`);
  if (eng.peakP < 1500) problems.push('This engine barely runs. Check the mixture, spark timing and throttle size.');
  if (drawn && !drawn.joined) problems.push('The frame is in pieces. Join the front and rear axle joints, with a cross tube between the sides.');
  if (d.ratios?.some((r, i) => i && r >= d.ratios[i - 1])) problems.push('Each gear must have a smaller ratio than the one before.');
  if (!d.ratios && d.top > d.first) problems.push('Top gear is shorter than first gear.');
  return {
    design: d, eng, mass, problems, ratios, rear: clamp(rear, .2, .85), cgH, flex, L: d.wheelbase, track: d.track,
    a: d.wheelbase * clamp(rear, .2, .85), b: d.wheelbase * (1 - clamp(rear, .2, .85)),
    izz: mass * (d.wheelbase ** 2 + d.track ** 2) / 9,
    cda: .42 + d.track * .13 + d.radiator * .22 + (d.wingF + d.wingR) * .2 + (d.tyreWF + d.tyreWR) * .00035 - (d.body === 'nose' ? .12 : d.body === 'tub' ? .07 : 0),
    downF: d.wingF * 1.1, downR: d.wingR * 1.5,
    brakeMu: .35 + d.brakes * 1.2, strength: stiff, cool: .1 + 5 * d.radiator ** 1.5,
    frameKg, drawn, tyre: TYRES[d.tyre],
  };
}

// Cost of each assembly: raw material by the kilo plus workshop time.
export function bill(d) {
  const s = buildSpec(d), e = s.eng, out = {};
  const item = (cash, mats) => ({ cash: Math.round(cash), mats });
  const g = INTERNALS[d.internals].cost;
  const tol = 1 + .9 * d.tolerance + 7 * d.tolerance ** 5, n = d.kind === 'rotary' ? Math.min(4, d.cylinders) : d.cylinders, volts = d.kind === 'electric' || d.motor > 0 ? d.motor * 13 * (d.kind === 'electric' ? d.engines : 1) + d.battery * 130 : 0;
  const fuelled = d.kind === 'electric' ? 40 : d.engines * (40 + n * (d.kind === 'rotary' ? 90 : d.kind === 'two' ? 16 : 22) * g + e.cc / d.engines * .05 * g + (d.kind === 'four' ? d.valves * n * 4 : 0) + (d.boost > 0 ? 200 + d.turbo * 500 : 0)) + (d.camCurve ? 30 : 0) + (d.exhPath ? 15 : 0);
  out.engine = item(fuelled * tol + volts * (1 + (tol - 1) * .4), { [d.kind === 'electric' ? 'steel' : BLOCKS[d.block].mat]: e.blockKg });
  out.drive = item(30 + d.gears * 22 + d.radiator * 80 + (d.drive === 'awd' ? 300 : 0), { steel: 4 + d.gears });
  out.chassis = item(35 + d.brakes * 90 + (d.wingF + d.wingR) * 130 + (d.frameShape ? d.frameShape.tubes.length * 4 : 0), { [FRAMES[d.frame].mat]: s.frameKg });
  out.tyres = item((d.tyreWF * d.tyreRF + d.tyreWR * d.tyreRR) * .9 * TYRES[d.tyre].cost, {});
  return out;
}
const DRAWN = { engine: ['camCurve', 'exhPath'], drive: ['ratios'], chassis: ['frameShape'], tyres: [] };
const KEYS = { engine: ['engine', 'breathing'], drive: ['drive'], chassis: ['chassis'], tyres: ['tyres'] };
export function quote(from, to, stock) {
  const a = bill(from), b = bill(to), need = { steel: 0, alloy: 0, exotic: 0 }; let cash = 0; const changed = [];
  for (const part in KEYS) {
    const keys = [...SLIDERS, ...CHOICES].filter(r => KEYS[part].includes(r[0])).map(r => r[1]);
    if (keys.every(k => from[k] === to[k]) && DRAWN[part].every(k => JSON.stringify(from[k]) === JSON.stringify(to[k]))) continue;
    changed.push(part);
    const worth = p => p.cash + Object.entries(p.mats).reduce((t, [m, kg]) => t + kg * MATERIALS[m].price, 0);
    cash += b[part].cash - Math.min(b[part].cash * .7, worth(a[part]) * .45);   // old part traded in
    for (const m in b[part].mats) need[m] += b[part].mats[m];
  }
  const use = {}; let bought = 0;
  for (const m in need) { use[m] = Math.min(need[m], stock[m] || 0); bought += (need[m] - use[m]) * MATERIALS[m].price; }
  return { cash: Math.round(cash + bought), use, need, changed };
}

// Strip an engine down and measure it. Better hands measure closer; the rest of the kart stays yours.
const ENGINE_KEYS = ['kind', 'engines', 'layout', 'cylinders', 'vAngle', 'bore', 'stroke', 'rotorCc', 'motor', 'winding', 'battery', 'compression', 'redline', 'flywheel', 'block', 'internals', 'valves', 'cam', 'throttle', 'runner', 'exhLen', 'exhDia', 'boost', 'turbo', 'lambda', 'advance', 'fuel', 'tolerance', 'camCurve', 'exhPath'];
const EXACT = ['engines', 'cylinders', 'valves', 'motor'];
export const stripError = done => .02 + .1 * Math.exp(-done / 4);
export function teardown(engineOf, mine, done, rnd = Math.random) {
  const d = { ...mine, name: `${engineOf.name.split(' ')[0]}'s engine` }, err = stripError(done); let exact = 0, read = 0;
  for (const k of ENGINE_KEYS) { let v = engineOf[k]; const row = SLIDERS.find(r => r[1] === k); if (row && !EXACT.includes(k) && uses(engineOf, k)) { read++; if (rnd() < .25 + (1 - err / .12) * .4) exact++; else { const off = (rnd() + rnd() - 1) * err * v; v = clamp(Math.round((v + off) / row[5]) * row[5], row[3], row[4]); } } d[k] = v; }
  const e = simulateEngine(engineOf); return { design: cleanDesign(d), exact, read, scrap: { [engineOf.kind === 'electric' ? 'steel' : BLOCKS[engineOf.block].mat]: Math.max(1, Math.round(e.blockKg * .4)) } };
}
export const enginePrice = d => { const e = simulateEngine(d); return Math.round((90 + e.peakP / 745.7 * 9) / 10) * 10; };

// Road speed (m/s) at an rpm in a gear, with no wheelspin.
export const speedIn = (spec, gear, rpm) => rpm / spec.ratios[gear] * Math.PI / 30 * (spec.design.drive === 'fwd' ? spec.design.tyreRF : spec.design.tyreRR);

export const encode = d => btoa(unescape(encodeURIComponent(JSON.stringify(cleanDesign(d)))));
export function decode(code) { try { const o = JSON.parse(decodeURIComponent(escape(atob(code.trim())))); return o && typeof o === 'object' && 'bore' in o ? cleanDesign(o) : null; } catch { return null; } }
