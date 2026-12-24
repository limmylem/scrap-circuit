// Engine model. Pure functions, no browser APIs: the game, the tests and a future
// race server all run this same file, so every player gets identical physics.
import { camStats, pipeStats } from './shapes.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const bell = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));

export const FUELS = {
  petrol:   { name: 'Petrol',   energy: 3.59e6, knock: 11.6, charge: 1.00 },
  ethanol:  { name: 'Ethanol',  energy: 3.57e6, knock: 14.2, charge: 1.04 },
  methanol: { name: 'Methanol', energy: 3.73e6, knock: 16.0, charge: 1.08 },
};
export const BLOCKS = {
  iron:   { name: 'Cast iron',    density: 1.0,  bar: 23, mat: 'steel' },
  alloy:  { name: 'Alloy',        density: 0.55, bar: 19, mat: 'alloy' },
  billet: { name: 'Billet',       density: 0.62, bar: 38, mat: 'exotic' },
};
export const INTERNALS = {
  cast:     { name: 'Cast',     speed: 16.5, cost: 1 },
  forged:   { name: 'Forged',   speed: 21,   cost: 2.4 },
  titanium: { name: 'Titanium', speed: 27,   cost: 6 },
};
export const KINDS = { four: 'Four-stroke', two: 'Two-stroke', rotary: 'Rotary', electric: 'Electric' };
export const cylindersOf = e => e.kind === 'electric' ? 1 : e.kind === 'rotary' ? Math.min(4, e.cylinders) : e.cylinders;
export const LAYOUTS = { inline: 'Inline', v: 'V', flat: 'Flat', radial: 'Radial' };

// Crank angles (0-720) at which each cylinder fires. Drives smoothness and the sound.
export function firingAngles(e) {
  if (e.kind === 'electric') return Array.from({ length: 12 }, (_, i) => i * 60);
  if (e.kind === 'two' || e.kind === 'rotary') { const n = cylindersOf(e), one = Array.from({ length: n }, (_, i) => i * 360 / n); return [...one, ...one.map(a => a + 360)]; } // fires every turn
  const n = e.cylinders, out = [];
  if (e.layout === 'v' && n > 1) {
    const a = Math.ceil(n / 2), step = 720 / a;
    for (let i = 0; i < n; i++) out.push(((i >> 1) * step + (i % 2 ? e.vAngle % step : 0)) % 720);
  } else {
    const wobble = e.layout === 'radial' && n % 2 === 0 ? 0.18 : 0;
    for (let i = 0; i < n; i++) out.push(((i + (i % 2 ? wobble : 0)) * 720) / n);
  }
  return out.sort((x, y) => x - y);
}

function vibration(e) {
  if (e.kind === 'electric') return .02; if (e.kind === 'rotary') return [0, .14, .06, .04, .03][cylindersOf(e)]; if (e.kind === 'two') return clamp(vibration({ ...e, kind: 'four', layout: e.layout === 'v' ? 'inline' : e.layout }) * .8, 0, 1);
  const n = e.cylinders, a = firingAngles(e), ideal = 720 / n;
  let dev = 0;
  a.forEach((x, i) => { dev += Math.abs(((i + 1 < n ? a[i + 1] : a[0] + 720) - x) - ideal) / ideal; });
  dev /= n;
  const inline = [0, 1, .8, .5, .35, .28, .07, .18, .06, .1, .06, .08, .03];
  const base = e.layout === 'inline' || n === 1 ? inline[n]
    : e.layout === 'flat' ? (n % 2 ? .4 : .08)
    : e.layout === 'radial' ? .16 : .1 + .25 / n;
  return clamp(base + dev * .45, 0, 1);
}

export function engineSize(e) { // metres, with every engine in the kart lined up nose to tail
  const one = oneSize(e), m = e.engines || 1; return { ...one, unit: one.length, length: one.length * m + .05 * (m - 1) };
}
function oneSize(e) {
  if (e.kind === 'electric') { const k = Math.cbrt(Math.max(5, e.motor) / 40); return { length: .1 + .16 * k, width: .1 + .2 * k, height: .1 + .2 * k }; }
  if (e.kind === 'rotary') { const k = Math.cbrt(e.rotorCc / 300); return { length: .14 + cylindersOf(e) * .1 * k, width: .1 + .28 * k, height: .08 + .28 * k }; }
  const b = e.bore / 1000, s = e.stroke / 1000, n = e.cylinders, tall = s * 2.6 + b * .7;
  if (e.layout === 'radial') { const rows = Math.ceil(n / 7); return { length: rows * (b * 1.3) + .08, width: 2 * tall, height: 2 * tall }; }
  if (e.layout === 'inline' || n === 1) return { length: n * b * 1.22 + .07, width: b * 1.6 + .08, height: tall + .06 };
  const len = Math.ceil(n / 2) * b * 1.25 + .08;
  if (e.layout === 'flat') return { length: len, width: 2 * tall, height: b * 1.6 + .08 };
  const h = e.vAngle * Math.PI / 360;
  return { length: len, width: 2 * tall * Math.sin(h) + b, height: tall * Math.cos(h) + b * .8 };
}

// The electric motor, on its own or helping a combustion engine: full torque up to a base speed, then full power.
function electric(e) {
  const m = e.kind === 'electric' ? e.engines : 1, kw = e.motor * m, base = e.redline * (.22 + .5 * e.winding), watts = Math.min(kw, e.battery * 55) * 1000, eTorque = [];
  for (let rpm = 0; rpm <= e.redline + 99; rpm += 100) eTorque.push(Math.min(watts / (base * Math.PI / 30), watts / (Math.max(rpm, 1) * Math.PI / 30)) * .93);
  return { eTorque, watts, capacity: e.battery * 3.6e6, kg: m * (4 + e.motor * .2) + 2 + e.battery * 6.5, stress: { 'motor heat': (.5 + .42 * (1 - e.winding)) * (1 + e.motor / 700), 'battery draw': kw / (e.battery * 45) } };
}

export function simulateEngine(e) {
  const fuel = FUELS[e.fuel], block = BLOCKS[e.block], guts = INTERNALS[e.internals], kind = e.kind || 'four', two = kind === 'two', rot = kind === 'rotary', per = two || rot ? 2 : 1, many = e.engines || 1, tol = e.tolerance || 0;
  const volt = kind === 'electric' || e.motor > 0 ? electric(e) : null;
  if (kind === 'electric') return electricOnly(e, volt);
  const cam = camStats(kind === 'four' ? e.camCurve : null), pipe = e.exhPath ? pipeStats(e.exhPath, e.exhDia) : { len: e.exhLen, flow: 1 };
  const b = rot ? .062 : e.bore / 1000, s = rot ? .055 * Math.cbrt(e.rotorCc / 300) : e.stroke / 1000, n = cylindersOf(e);
  const vd = rot ? e.rotorCc * 1e-6 * n : Math.PI / 4 * b * b * s * n;                       // m3
  const cc = vd * 1e6;
  const valveArea = (two ? .27 : rot ? .3 : [0, 0, .212, .25, .289, .305][e.valves]) * (.55 + .45 * cam.area);    // intake area / piston area
  const camPeak = (2300 + (e.cam - 200) / 120 * 8700) * (.7 + .3 * cam.area) * (1 - cam.lean * .4);
  const camWidth = 2200 + camPeak * .62;
  const ramRpm = 2.13e6 / e.runner, exhRpm = 5.3e6 / (pipe.len + 80);
  const thrArea = Math.PI / 4 * (e.throttle / 1000) ** 2;
  const exhArea = Math.PI / 4 * (e.exhDia / 1000) ** 2 * n;
  const vib = vibration(e);
  const lam = 1 - ((e.lambda - .88) / .42) ** 2;
  const rpms = [], torque = [], torqueNA = [], scale = many * (1 - .03 * (many - 1));
  let maxBar = 0, knockWorst = 0, peakP = 0, peakPRpm = 0, peakT = 0, peakTRpm = 0, chokedBy = two ? 'port timing' : 'cam timing';

  const run = (rpm, boostMax) => {
    const sp = 2 * s * rpm / 60;
    const z = sp / (valveArea * .35 * 340);
    let ve = two ? .5 + .2 * bell(rpm, camPeak, camWidth * .8) : .74 + .26 * bell(rpm, camPeak, camWidth); // a two-stroke loses charge out of the port
    ve *= rpm < camPeak ? 1 - clamp(.22 * clamp((e.cam - 235) / 85, 0, 1) * cam.ends + .05 * (cam.ends - 1), 0, .5) * (1 - rpm / camPeak) : 1 - .35 * clamp((rpm - camPeak) / camPeak, 0, 1);
    const valveF = 1 / (1 + (Math.max(0, z - .45) / .38) ** 2);
    const flow = vd * rpm / 120 * per * ve * valveF;                   // m3/s
    const vThr = flow * 4 / Math.min(4, n) / thrArea, vExh = flow * 7 / exhArea; // gas moves in pulses
    const thrF = 1 / (1 + (Math.max(0, vThr - 45) / 75) ** 2) * (1 - .12 * clamp(1 - vThr / 14, 0, 1));
    const exhF = 1 / (1 + (Math.max(0, vExh - 70) / 120) ** 2) * (1 - .1 * clamp(1 - vExh / 25, 0, 1));
    ve *= valveF * thrF * exhF * (1 + .1 * bell(rpm, ramRpm, ramRpm * .16 + 300)) * (1 + (two ? .34 : .08) * bell(rpm, exhRpm, exhRpm * .2 + 300)) * pipe.flow * (1 + .02 * tol);
    let boost = 0;
    if (boostMax > 0) {
      const g = flow * 1200, need = 6 + e.turbo * 130, cap = 45 + e.turbo * 520;
      boost = boostMax / (1 + Math.exp(-(g / need - 1) * 5)) / (1 + Math.max(0, g / cap - 1) * 1.6);
    }
    const map = 1 + boost * .86;                                 // intercooled
    const best = 14 + rpm / 1000 * 1.7 + (b * 1000 - 60) * .12 - boost * 7 - (e.compression - 9) * .8;
    const sparkErr = e.advance - best;
    const spark = 1 - Math.min(.5, (sparkErr / 38) ** 2);
    const eff = (1 - e.compression ** -.32) * .69 * (two ? .9 : rot ? .8 : 1);
    const knock = e.compression * map ** .55 * (1 + Math.max(0, sparkErr) * .012) * (1 + (b * 1000 - 70) * .0012) * (1 + (e.lambda - .88) * .25) / fuel.knock / (1 + .03 * tol) * (two ? .94 : rot ? .96 : 1);
    const imep = ve * map * fuel.energy * fuel.charge * eff * spark * lam * (knock > 1 ? 1 / (1 + (knock - 1) * 3) : 1) / 1e5;
    const fmep = (.55 + .1 * rpm / 1000 + .0034 * sp * sp + vib * .25) * (two ? .6 : rot ? .55 : 1) * (1 - .18 * tol);
    const bmep = imep - fmep;
    const f = { 'valve area': valveF, 'throttle size': thrF, 'exhaust size': exhF };
    return { bmep, imep, knock, t: bmep * 1e5 * vd * per / (4 * Math.PI) * scale, f };
  };

  for (let rpm = 0; rpm <= e.redline + 99; rpm += 100) {
    const r = Math.max(rpm, 500), hi = run(r, e.boost), na = e.boost > 0 ? run(r, 0) : hi;
    rpms.push(rpm); torque.push(Math.max(0, hi.t)); torqueNA.push(Math.max(0, na.t));
    if (rpm < 1000) continue;
    maxBar = Math.max(maxBar, hi.imep); knockWorst = Math.max(knockWorst, hi.knock);
    const tt = hi.t + (volt ? volt.eTorque[rpm / 100] : 0), p = tt * rpm * Math.PI / 30;
    if (tt > peakT) { peakT = tt; peakTRpm = rpm; }
    if (p > peakP) { peakP = p; peakPRpm = rpm; }
    const worst = Object.entries(hi.f).sort((x, y) => x[1] - y[1])[0];
    if (rpm >= e.redline - 100) chokedBy = worst[1] < .9 ? worst[0] : two ? 'port timing' : 'cam timing';
  }
  const speed = 2 * s * e.redline / 60;
  const stress = { [rot ? 'seal speed' : 'piston speed']: speed / guts.speed, 'cylinder pressure': maxBar / block.bar, knock: knockWorst / 1.0, vibration: .35 + vib * e.redline / 14000, ...(kind === 'four' && e.camCurve ? { 'valve train': cam.steep * e.redline / (guts.speed * 740) } : {}), ...(volt ? { 'battery draw': volt.stress['battery draw'] } : {}) };
  const [weakest, load] = Object.entries(stress).sort((x, y) => y[1] - x[1])[0];
  const size = engineSize(e);
  const blockKg = many * (rot ? 5 + cc * .026 + n * 2.2 : (5 + cc * .034 + n * 1.6) * (two ? .66 : 1) * (1 + (e.layout === 'inline' ? .06 * n / 4 : 0))) * block.density;
  const gutsKg = many * ((.8 + cc * .006) * (e.internals === 'titanium' ? .6 : 1) + e.flywheel);
  const turboKg = e.boost > 0 ? many * (3 + e.turbo * 9) : 0;
  const mass = blockKg + gutsKg + turboKg + (volt ? volt.kg : 0);
  return {
    kind, cc: cc * many, rpms, torque, torqueNA, peakP, peakPRpm, peakT, peakTRpm, redline: e.redline, stress, weakest, load,
    wear: .0011 * load ** 9 * (1 - .55 * tol) * (two ? 1.5 : 1) / many, vib, mass, blockKg, size, chokedBy, pistonSpeed: speed,
    idle: 900 + e.cam * 1.5, inertia: (.012 + e.flywheel * .012 + cc * 1.2e-5) * many, lag: e.boost > 0 ? .15 + e.turbo * 1.4 : 0,
    angles: firingAngles(e), heat: rot ? 1.3 : two ? 1.1 : 1, exhLen: pipe.len, bends: pipe.loss, ...(volt ? { eTorque: volt.eTorque, watts: volt.watts, capacity: volt.capacity } : {}),
  };
}
function electricOnly(e, v) {
  const rpms = v.eTorque.map((_, i) => i * 100), zero = rpms.map(() => 0), stress = { 'rotor speed': e.redline / 19000 * (1 + e.motor / 900), ...v.stress, vibration: .1 }, [weakest, load] = Object.entries(stress).sort((x, y) => y[1] - x[1])[0];
  let peakP = 0, peakPRpm = 0; v.eTorque.forEach((t, i) => { const p = t * i * 100 * Math.PI / 30; if (p > peakP * 1.0001) { peakP = p; peakPRpm = i * 100; } });
  return { kind: 'electric', cc: 0, rpms, torque: zero, torqueNA: zero, peakP, peakPRpm, peakT: v.eTorque[0], peakTRpm: 1000, redline: e.redline, stress, weakest, load, wear: .0008 * load ** 9 * (1 - .55 * e.tolerance) / e.engines, vib: .02, mass: v.kg, blockKg: e.engines * (4 + e.motor * .2), size: engineSize(e), chokedBy: e.motor > e.battery * 55 ? 'the battery' : 'motor power', pistonSpeed: 0, idle: 0, inertia: .02, lag: 0, angles: firingAngles(e), heat: 1, exhLen: 400, eTorque: v.eTorque, watts: v.watts, capacity: v.capacity };
}

export function torqueAt(sim, rpm, spool = 1, charge = 1) {
  const i = clamp(rpm / 100, 0, sim.torque.length - 1.001), k = i | 0, f = i - k;
  const g = a => a[k] + (a[k + 1] - a[k]) * f;
  return g(sim.torqueNA) + (g(sim.torque) - g(sim.torqueNA)) * spool + (sim.eTorque ? g(sim.eTorque) * Math.max(sim.kind === 'electric' ? .12 : 0, Math.min(1, charge / .03)) : 0);
}
