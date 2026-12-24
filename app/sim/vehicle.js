// Driving physics: fixed 120 Hz step, two-axle tyre model with load transfer.
import { torqueAt } from './engine.js';
const G = 9.81, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const DT = 1 / 120;
const ROLL = { road: .014, dirt: .03, sand: .085, grass: .05 };
const ROUGH = { road: 0, dirt: .55, sand: .4, grass: .7 };

export function newState(x = 0, z = 0, heading = 0, y = 0) {
  return { x, y, z, heading, u: 0, v: 0, r: 0, vy: 0, air: false, rpm: 1200, gear: 0, shift: 0, spool: 0, steer: 0, temp: 70, health: 1, charge: 1, slip: 0, slide: 0, ax: 0, ay: 0, bump: 0, dist: 0 };
}
const pacejka = (a, stiff) => Math.sin(1.45 * Math.atan(stiff * a));

// input: { throttle, brake, steer, hand, up, down, manual }   world: { height(x,z), surface(x,z), ambient(x,z) }
export function step(s, input, spec, world, dt = DT) {
  const { eng, mass } = spec, sin = Math.sin(s.heading), cos = Math.cos(s.heading);
  const surf = world.surface(s.x, s.z), d = spec.design;
  // Ground slope along and across the kart.
  const h0 = world.height(s.x, s.z), e = .8;
  const gx = (world.height(s.x + e, s.z) - world.height(s.x - e, s.z)) / (2 * e), gz = (world.height(s.x, s.z + e) - world.height(s.x, s.z - e)) / (2 * e);
  const slopeF = gx * sin + gz * cos, slopeR = gx * cos - gz * sin;
  const speed = Math.hypot(s.u, s.v);

  // Steering narrows with speed so it stays controllable on a keyboard.
  const maxSteer = .58 / (1 + (Math.abs(s.u) / 13) ** 1.35) + .035;
  s.steer += clamp(clamp(input.steer, -1, 1) * maxSteer - s.steer, -2.6 * dt, 2.6 * dt);

  // Tyre grip for this ground, chassis and setup.
  const rough = ROUGH[surf], base = (.9 + .1 * spec.flex) * (1 - rough * d.spring * .16) * (rough ? 1 : .93 + .07 * d.spring) * (1 - rough * clamp(.16 - d.ride, 0, .12) * 1.6);
  const roll = 1 - clamp(spec.cgH / spec.track * Math.abs(s.ay) / G * .22 + Math.max(0, -spec.side * Math.sign(s.ay)) * .55 * Math.min(1, Math.abs(s.ay) / 4), 0, .4); // a kart heavier on one side corners worse the other way
  const muF = base * spec.tyreF[surf] * roll * (.9 + (d.tyreWF - 70) / 270 * .28), muR = base * spec.tyre[surf] * roll * (.9 + (d.tyreWR - 70) / 330 * .32);
  const q = .6 * s.u * s.u, tr = mass * s.ax * spec.cgH / spec.L;
  let Nf = Math.max(0, mass * G * (1 - spec.rear) - tr + q * spec.downF), Nr = Math.max(0, mass * G * spec.rear + tr + q * spec.downR);
  if (s.air) Nf = Nr = 0;

  // Gearbox.
  const wr = d.drive === 'fwd' ? d.tyreRF : d.tyreRR;
  s.shift = Math.max(0, s.shift - dt);
  const roadRpm = Math.abs(s.u) / wr * 30 / Math.PI, wheelRpm = roadRpm * (1 + s.slip);
  let ratio = spec.ratios[s.gear];
  if (input.manual) {
    if (input.up && s.gear < spec.ratios.length - 1) { s.gear++; s.shift = spec.shift * .7; }
    if (input.down && s.gear > 0) { s.gear--; s.shift = spec.shift * .6; }
  } else if (!s.shift && !s.air) {
    const at = g => torqueAt(eng, Math.min(roadRpm * spec.ratios[g], eng.redline), s.spool, s.charge) * spec.ratios[g] * (roadRpm * spec.ratios[g] > eng.redline ? .01 : 1);
    if (s.gear < spec.ratios.length - 1 && (roadRpm * ratio > eng.redline * .985 || at(s.gear + 1) > at(s.gear) * 1.05)) { s.gear++; s.shift = spec.shift; }
    else if (s.gear > 0 && roadRpm * spec.ratios[s.gear - 1] < eng.redline * .93 && at(s.gear - 1) > at(s.gear) * 1.12) { s.gear--; s.shift = spec.shift * .8; }
  }
  ratio = spec.ratios[s.gear];

  // Braking turns into reverse once stopped.
  const reversing = input.brake > 0 && s.u < 1 && !input.throttle;
  const gas = reversing ? input.brake * .5 : input.throttle;
  const clutch = Math.min(eng.redline * .6, Math.max(eng.idle, eng.peakTRpm * .8));
  const target = Math.max(wheelRpm * ratio, eng.idle + gas * (clutch - eng.idle));
  s.rpm += (Math.min(target, eng.redline * 1.03) - s.rpm) * Math.min(1, dt * (s.shift ? 14 : 30) / (1 + eng.inertia * 4));
  if (s.air) s.rpm += (eng.idle + gas * (eng.redline - eng.idle) - s.rpm) * dt * 4;
  const loadF = gas * s.rpm / eng.redline;
  s.spool += (clamp(gas * 1.1, 0, 1) - s.spool) * Math.min(1, dt / Math.max(.02, eng.lag));
  const hot = clamp((s.temp - 112) / 30, 0, 1), sick = s.health <= 0 ? 0 : s.health < .3 ? .55 + s.health * 1.5 : 1;
  const cut = roadRpm * ratio > eng.redline * 1.01 ? 0 : 1;
  let drive = torqueAt(eng, s.rpm, s.spool, s.charge) * gas * ratio * spec.eff / wr * cut * sick * (1 - hot * .55) * (s.shift ? .1 : 1);
  if (!s.gear || gas < .05) drive -= gas < .05 && s.u > 1 ? (8 + (eng.kind === 'electric' ? 12 : eng.cc * .02)) * ratio * s.rpm / eng.redline : 0;
  if (reversing) drive = -Math.min(Math.abs(drive), mass * 3) * (s.u > -6 ? 1 : 0);
  if (s.health <= 0 && gas) drive = (reversing ? -1 : 1) * mass * .8 * (Math.abs(s.u) < 4 ? 1 : 0); // limp home by hand

  // Share drive and brake between axles, inside each tyre's friction circle.
  const share = d.drive === 'rwd' ? 1 : d.drive === 'fwd' ? 0 : .6;
  const brake = !reversing && input.brake > 0 ? input.brake * spec.brakeMu * mass * G * Math.sign(s.u) * clamp(Math.abs(s.u), 0, 1) : 0;
  let Fxf = drive * (1 - share) - brake * .6, Fxr = drive * share - brake * .4;
  const hand = input.hand ? .85 * muR * Nr * Math.sign(s.u) * clamp(Math.abs(s.u) / 2, 0, 1) : 0;
  Fxr -= hand;
  const lock = .9 + d.diff * .1, capF = muF * Nf, capR = muR * Nr * lock;
  const over = Math.max(0, drive * share - capR, drive * (1 - share) - capF) / (mass * G);
  s.slip += (clamp(over * 1.6, 0, 1.2) - s.slip) * Math.min(1, dt * 12);
  Fxf = clamp(Fxf, -capF, capF); Fxr = clamp(Fxr, -capR, capR);

  const uu = Math.max(3, Math.abs(s.u)), dir = s.u < -.5 ? -1 : 1;
  const af = Math.atan2(s.v + spec.a * s.r, uu) - s.steer * dir, ar = Math.atan2(s.v - spec.b * s.r, uu);
  const left = (F, cap) => Math.sqrt(Math.max(.12, 1 - (cap ? F / cap : 0) ** 2 * .82));
  let Fyf = -muF * Nf * pacejka(af, 8.5) * left(Fxf, capF), Fyr = -muR * Nr * pacejka(ar, 11) * left(Fxr, capR) * (input.hand ? .6 : 1);
  s.slide = clamp(Math.max(Math.abs(ar) * 2.2 - .25, s.slip * .9, brake && Math.abs(brake) > capF + capR ? .5 : 0), 0, 1) * (speed > 2 && !s.air ? 1 : 0);

  const sink = surf === 'sand' ? clamp(1.5 - d.tyreRR * 1.6 - d.tyreWR * .0016, .45, 1.3) : 1;
  const drag = .6 * spec.cda * s.u * Math.abs(s.u) + (s.air ? 0 : ROLL[surf] * sink * mass * G * clamp(s.u, -1, 1));
  const sinF = slopeF / Math.hypot(1, slopeF), sinR = slopeR / Math.hypot(1, slopeR);
  const cs = Math.cos(s.steer), ss = Math.sin(s.steer), grav = s.air ? 0 : G;
  const ax = (Fxf * cs - Fyf * ss + Fxr - drag) / mass - grav * sinF, ay = (Fyf * cs + Fxf * ss + Fyr) / mass - grav * sinR * .6;
  s.ax += ((Fxf + Fxr) / mass - s.ax) * Math.min(1, dt * 9); s.ay += ((Fyf + Fyr) / mass - s.ay) * Math.min(1, dt * 9);
  const u0 = s.u;
  s.u += (ax + s.v * s.r) * dt; s.v += (ay - u0 * s.r) * dt;
  s.r += (spec.a * (Fyf * cs + Fxf * ss) - spec.b * Fyr + (Fxf + Fxr) * spec.cgx * .5) / spec.izz * dt; // off-centre weight pulls to its side
  if (!s.air) { s.r *= 1 - .9 * dt; if (speed < 1.2) { s.v *= 1 - 6 * dt; s.r *= 1 - 5 * dt; if (!gas && Math.abs(slopeF) < .1) s.u *= 1 - 3 * dt; } }
  s.heading += s.r * dt;
  const s2 = Math.sin(s.heading), c2 = Math.cos(s.heading);
  s.x += (s.u * s2 + s.v * c2) * dt; s.z += (s.u * c2 - s.v * s2) * dt; s.dist += speed * dt;

  // Vertical: hug the ground, leave it over crests, land hard.
  const g1 = world.height(s.x, s.z), climb = (g1 - h0) / dt;
  s.bump = 0;
  if (s.air) {
    s.vy -= G * dt; s.y += s.vy * dt;
    if (s.y <= g1) { const hit = climb - s.vy; s.y = g1; s.air = false; s.vy = climb; s.bump = hit; if (hit > 6 + d.ride * 14) s.health = Math.max(0, s.health - (hit - 6) * .006 / Math.max(.6, spec.strength)); }
  } else if (climb < s.vy - G * dt - (.25 + d.ride * 2) && speed > 6) { s.air = true; s.y += s.vy * dt; }
  else { s.vy = climb; s.y = g1; }

  // Heat and wear.
  const amb = world.ambient ? world.ambient(s.x, s.z) : 22;
  const w = s.rpm * Math.PI / 30 / 1000, fuelKw = torqueAt(eng, s.rpm, s.spool, 0) * gas * w * (eng.kind === 'electric' ? 0 : 1), kw = fuelKw * eng.heat + (eng.eTorque ? (torqueAt(eng, s.rpm, s.spool, s.charge) * gas * w - fuelKw) * .2 : 0) + 1.2 * gas;
  if (eng.eTorque) { // battery: spend it on the throttle, win some back when slowing down
    const spent = Math.max(0, torqueAt(eng, s.rpm, s.spool, s.charge) * gas * w - fuelKw) * 1000 * (cut ? 1 : .1), back = gas < .05 && s.u > 2 ? Math.min(eng.watts * .7, mass * s.u * (.8 + input.brake * 5)) * .65 : 0;
    s.charge = clamp(s.charge + (back - spent / .92) * dt / eng.capacity + (gas < .05 && speed < 1 ? .004 * dt : 0), 0, 1);
  }
  s.temp += (kw * .55 - spec.cool * (.35 * spec.fan + speed / 28) * (s.temp > 80 ? s.temp - amb : (s.temp - amb) * .15) / 9) * dt / (4 + spec.engineKg * .3);
  if (s.health > 0) s.health = Math.max(0, s.health - (eng.wear * loadF ** 2 + (s.temp > 118 ? (s.temp - 118) * .0004 : 0)) * dt);
  return s;
}

// Virtual test track, used for the numbers shown in the garage.
export function bench(spec) {
  const flat = { height: () => 0, surface: () => 'road' }, s = newState(); let t60 = null, t = 0, top = 0, still = 0;
  for (; t < 60; t += DT) {
    step(s, { throttle: 1, brake: 0, steer: 0 }, spec, flat); s.temp = 80; s.health = 1; s.charge = 1;
    if (t60 === null && s.u > 60 / 3.6) t60 = t;
    if (s.u > top + .0008) { top = s.u; still = 0; } else if ((still += DT) > 1.2) break;
  }
  const v = Math.min(20, top), mu = (spec.tyre.road + spec.tyreF.road) / 2 * (.9 + .1 * spec.flex) * (.93 + .07 * spec.design.spring) * (1 - Math.abs(spec.side) * .3);
  return { t60, top: top * 3.6, corner: mu * (1 - .5 * Math.max(0, Math.abs(spec.rear - .55) - .07)) * (1 + .6 * v * v * (spec.downF + spec.downR) / (spec.mass * G)) };
}
