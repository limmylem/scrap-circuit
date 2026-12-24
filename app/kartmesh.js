// Builds the visible kart from its design, so what you see is what you engineered.
import * as T from './vendor/three.module.js';
import { engineSize } from './sim/engine.js';
const BOX = new T.BoxGeometry(1, 1, 1), CYL = new T.CylinderGeometry(.5, .5, 1, 18), CONE = new T.CylinderGeometry(.5, .28, 1, 14), BALL = new T.SphereGeometry(.5, 18, 12), TYRE = new T.CylinderGeometry(1, 1, 1, 26), RING = new T.TorusGeometry(.5, .09, 8, 20);
const mats = new Map();
const mat = (c, metal = 0, rough = .65) => { const k = c + metal + rough; if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough })); return mats.get(k); };
const add = (g, geo, m, p, s, r) => { const o = new T.Mesh(geo, m); o.position.set(...p); o.scale.set(...s); if (r) o.rotation.set(...r); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
const Y = new T.Vector3(0, 1, 0);
function pipe(g, a, b, d, m) { const A = new T.Vector3(...a), B = new T.Vector3(...b), v = B.clone().sub(A), o = add(g, CYL, m, A.clone().add(B).multiplyScalar(.5).toArray(), [d, v.length(), d]); o.quaternion.setFromUnitVectors(Y, v.normalize()); return o; }

export function buildEngine(d) {
  const g = new T.Group(), n = d.cylinders, b = d.bore / 1000, s = d.stroke / 1000, size = engineSize(d);
  const cast = mat(d.block2, .35, .55), steel = mat('#b9bcc0', .8, .35), dark = mat('#2c2d30', .4, .6), pipeM = mat('#a58d78', .75, .4), brass = mat('#c89a4a', .8, .35);
  const rad = s * .95 + .03, len = size.length, base = d.layout === 'radial' ? size.height / 2 : rad;
  add(g, CYL, cast, [0, base, 0], [rad * 2, len, rad * 2], [Math.PI / 2, 0, 0]);
  if (d.layout !== 'radial') add(g, BOX, cast, [0, base * .5, 0], [rad * 1.7, base, len * .92]);
  g.userData.spin = add(g, CYL, steel, [0, base, -len / 2 - .03], [.1 + d.flywheel * .015, .03, .1 + d.flywheel * .015], [Math.PI / 2, 0, 0]);
  add(g, BOX, dark, [0, base, -len / 2 - .05], [.03, .08, .02]);
  const hgt = s * 1.5 + b * .5, two = d.layout === 'v' || d.layout === 'flat', perRow = d.layout === 'radial' ? Math.min(7, n) : two && n > 1 ? Math.ceil(n / 2) : n, pitch = b * 1.22;
  for (let i = 0; i < n; i++) {
    let ang = 0, z;
    if (d.layout === 'radial') { const row = i / 7 | 0, inRow = Math.min(7, n - row * 7); ang = (i % 7) / inRow * Math.PI * 2 + row * .4; z = (row - (Math.ceil(n / 7) - 1) / 2) * b * 1.3; }
    else if (two && n > 1) { ang = (i % 2 ? 1 : -1) * (d.layout === 'flat' ? Math.PI / 2 : d.vAngle * Math.PI / 360); z = ((i >> 1) - (perRow - 1) / 2) * pitch * 1.02 + (i % 2 ? .012 : -.012); }
    else z = (i - (n - 1) / 2) * pitch;
    const cyl = new T.Group(); cyl.position.set(0, base, z); cyl.rotation.z = -ang; g.add(cyl);
    const y0 = rad * .75;
    add(cyl, CYL, cast, [0, y0 + hgt / 2, 0], [b * 1.02, hgt, b * 1.02]);
    for (let f = 0; f < 5; f++) add(cyl, CYL, steel, [0, y0 + hgt * (.25 + f * .15), 0], [b * 1.24, .007, b * 1.24]);
    add(cyl, BOX, steel, [0, y0 + hgt + b * .16, 0], [b * 1.12, b * .34, b * 1.08]);
    for (let v = 0; v < d.valves; v++) add(cyl, CYL, brass, [(v % 2 ? 1 : -1) * b * .24, y0 + hgt + b * .38, (v - (d.valves - 1) / 2) * b * .2], [.014, b * .16, .014]);
    // Intake trumpet one side, exhaust the other. Their real lengths and widths are used.
    const side = two && i % 2 ? 1 : -1, up = y0 + hgt + b * .1, run = Math.min(.24, d.runner / 1000 * .42), td = Math.max(.018, d.throttle / 1000 / Math.sqrt(Math.min(4, n)));
    add(cyl, CONE, brass, [side * -(b * .5 + run * .35), up + run * .45, 0], [td * 1.5, run, td * 1.5], [0, 0, side * .7]);
    if (n < 9 || i % 2) { const ed = d.exhDia / 1000, el = Math.min(.5, d.exhLen / 1000 * .32), x1 = side * (b * .55 + .05); pipe(cyl, [side * b * .45, up, 0], [x1, up - .03, -.01], ed, pipeM); pipe(cyl, [x1, up - .03, -.01], [x1 + side * .03, up - .06, -el], ed, pipeM); }
  }
  if (d.boost > 0) { const t = .09 + d.turbo * .15, x = Math.min(.45, size.width / 2 + .02); add(g, RING, steel, [x, base + t * .6, len / 2], [t * 1.5, t * 1.5, t * 2.4]); add(g, CYL, dark, [x, base + t * .6, len / 2], [t, t * .9, t], [Math.PI / 2, 0, 0]); add(g, CONE, brass, [x, base + t * .6, len / 2 + t * .7], [t * .9, t * .6, t * .9], [-Math.PI / 2, 0, 0]); }
  return g;
}

export function buildKart(spec, { driver = true } = {}) {
  const d = spec.design, g = new T.Group(), body = new T.Group(); g.add(body);
  const paint = mat(d.paint, .1, .45), trim = mat(d.trim, .05, .5), rim = mat(d.rims, .5, .4), rubber = mat('#232324', 0, .9), tube = mat(d.frame === 'carbon' ? '#26282b' : d.trim, .3, .5), steel = mat('#a8abb0', .8, .35), dark = mat('#2a2b2e', .1, .8);
  const zf = spec.a, zr = -spec.b, L = d.wheelbase, w = d.track, y = d.ride + d.tube / 2000 + .02, t = d.tube / 1000, hx = Math.max(.2, w / 2 - .25);
  for (const s of [-1, 1]) { pipe(body, [s * hx, y, zr - .12], [s * hx, y, zf - .15], t, tube); pipe(body, [s * hx, y, zf - .15], [s * hx * .55, y, zf + .28], t, tube); pipe(body, [s * hx, y + .16, zr + L * .2], [s * hx, y + .16, zf - .25], t * .8, tube); pipe(body, [s * hx, y, zr + L * .2], [s * hx, y + .16, zr + L * .2], t * .8, tube); }
  for (const z of [zr - .12, zr + L * .45, zf - .15]) pipe(body, [-hx, y, z], [hx, y, z], t, tube);
  pipe(body, [-hx * .55, y, zf + .28], [hx * .55, y, zf + .28], t * 1.2, tube);
  add(body, BOX, dark, [0, y - .01, (zf + zr) / 2 + .1], [hx * 1.9, .015, L * .75]);
  // Engine sits where the design puts it; the driver takes the other side of a mid line.
  const eng = buildEngine(d), size = spec.eng.size, ez = zr + L * (1 - (.12 + d.enginePos * .86)) + .02, seatZ = d.enginePos > .45 ? Math.min(zf - .62, ez + size.length / 2 + .42) : Math.max(zr + .3, ez - size.length / 2 - .75);
  eng.position.set(0, y + .02, ez); body.add(eng);
  const seat = new T.Group(); seat.position.set(0, y + .06, seatZ); body.add(seat);
  add(seat, BOX, trim, [0, .04, .06], [.4, .07, .42]); add(seat, BOX, trim, [0, .3, -.17], [.4, .5, .07], [-.25, 0, 0]);
  const wheel = add(seat, RING, dark, [0, .42, .42], [.3, .3, .3], [-.5, 0, 0]);
  pipe(seat, [0, .42, .42], [0, .02, Math.min(.85, zf - seatZ)], .028, steel); pipe(seat, [-.13, .42, .42], [.13, .42, .42], .02, steel);
  if (driver) {
    const suit = mat(d.paint, 0, .8), skin = mat('#2b2f3a', 0, .8);
    add(seat, BALL, suit, [0, .36, 0], [.4, .56, .3], [-.12, 0, 0]);
    add(seat, BALL, trim, [0, .8, .02], [.31, .33, .34]); add(seat, BOX, dark, [0, .81, .14], [.23, .1, .1]); add(seat, BOX, paint, [0, .9, .02], [.07, .17, .33]);
    for (const s of [-1, 1]) { pipe(seat, [s * .2, .5, .02], [s * .24, .36, .22], .1, suit); pipe(seat, [s * .24, .36, .22], [s * .13, .44, .4], .085, suit); pipe(seat, [s * .1, .12, .1], [s * .13, .28, .42], .14, suit); pipe(seat, [s * .13, .28, .42], [s * .12, .08, .66], .11, suit); add(seat, BOX, skin, [s * .12, .07, .7], [.09, .12, .2]); }
  }
  add(body, BOX, dark, [hx * .62, y + .16, zr + L * .3], [.22, .14 + d.radiator * .3, .04 + d.radiator * .04]);
  if (d.body === 'nose' || d.body === 'cage') { const n = add(body, BOX, paint, [0, y + .12, zf + .1], [hx * 1.3, .17, .55], [.16, 0, 0]); add(body, BOX, trim, [0, y + .2, zf + .06], [hx * .35, .06, .56], [.16, 0, 0]); n.name = 'nose'; for (const s of [-1, 1]) add(body, BOX, paint, [s * (hx + .05), y + .1, (zf + zr) / 2 + .05], [.13, .17, L * .42]); }
  if (d.body === 'tub') { add(body, BALL, paint, [0, y + .12, seatZ + .4], [hx * 2.1, .5, L * .95]); add(body, BOX, trim, [0, y + .16, zf + .3], [hx * 1.1, .05, .1]); add(body, RING, trim, [0, y + .3, seatZ + .1], [.8, 1.1, .5], [Math.PI / 2, 0, 0]); }
  if (d.body === 'cage') for (const s of [-1, 1]) { pipe(body, [s * hx, y, seatZ - .28], [s * hx * .8, y + 1.15, seatZ - .2], t, paint); pipe(body, [s * hx * .8, y + 1.15, seatZ - .2], [s * hx * .8, y + 1.05, seatZ + .4], t, paint); pipe(body, [s * hx * .8, y + 1.05, seatZ + .4], [s * hx, y + .1, zf - .1], t, paint); if (s > 0) { pipe(body, [-hx * .8, y + 1.15, seatZ - .2], [hx * .8, y + 1.15, seatZ - .2], t, paint); pipe(body, [-hx * .8, y + 1.05, seatZ + .4], [hx * .8, y + 1.05, seatZ + .4], t, paint); } }
  if (d.wingF) add(body, BOX, paint, [0, y + .02, zf + .42], [w * .95, .02, .12 + d.wingF * .2], [.12 + d.wingF * .2, 0, 0]);
  if (d.wingR) { const wy = y + .75 + d.wingR * .15; add(body, BOX, paint, [0, wy, zr - .25], [w * .9, .025, .16 + d.wingR * .24], [.15 + d.wingR * .25, 0, 0]); for (const s of [-1, 1]) { add(body, BOX, trim, [s * w * .45, wy, zr - .25], [.02, .18, .24 + d.wingR * .22]); pipe(body, [s * hx * .7, y, zr - .1], [s * hx * .7, wy, zr - .25], .025, steel); } }
  const wheels = [];
  for (const [z, r, tw, front] of [[zf, d.tyreRF, d.tyreWF, 1], [zr, d.tyreRR, d.tyreWR, 0]]) {
    pipe(g, [-w / 2, r, z], [w / 2, r, z], .03, steel);
    for (const s of [-1, 1]) {
      const steerG = new T.Group(), spin = new T.Group(), W = tw / 1000; steerG.position.set(s * w / 2, r, z); steerG.add(spin); g.add(steerG);
      add(spin, TYRE, rubber, [0, 0, 0], [r, W, r], [0, 0, Math.PI / 2]); add(spin, TYRE, rim, [0, 0, 0], [r * .62, W * 1.03, r * .62], [0, 0, Math.PI / 2]);
      add(spin, BOX, dark, [0, 0, 0], [W * 1.05, r * 1.1, .035]); add(spin, BOX, dark, [0, 0, 0], [W * 1.05, .035, r * 1.1]);
      const lugs = d.tyre === 'knobby' ? 14 : d.tyre === 'paddle' ? 9 : 0; for (let k = 0; k < lugs; k++) { const a = k / lugs * Math.PI * 2, h = d.tyre === 'paddle' ? .035 : .018; add(spin, BOX, rubber, [0, Math.cos(a) * (r + h / 2 - .004), Math.sin(a) * (r + h / 2 - .004)], [W * (d.tyre === 'paddle' ? .95 : .8), h, d.tyre === 'paddle' ? .015 : .035], [a, 0, 0]); }
      wheels.push({ steerG, spin, r, front });
    }
  }
  g.userData = { body, eng, wheels, wheel, exhaust: [size.width / 2 * .8, y + .3, ez - .3] };
  return g;
}
export function poseKart(m, s, spec, dt, t) { // move the mesh to match the physics state
  const k = m.userData; m.position.set(s.x, s.y, s.z);
  for (const w of k.wheels) { w.spin.rotation.x += s.u * (w.front ? 1 : 1 + s.slip) / w.r * dt; if (w.front) w.steerG.rotation.y = s.steer; }
  k.wheel.rotation.z = -s.steer * 2.5; const shake = spec.eng.vib * .006 * (s.health > 0 ? 1 : 0);
  k.eng.position.x = Math.sin(t * s.rpm / 9.5) * shake; k.eng.userData.spin.rotation.y += s.rpm / 60 * dt * 2;
  k.body.rotation.z += (Math.max(-.12, Math.min(.12, s.ay * .006 * (1.3 - spec.design.spring))) - k.body.rotation.z) * Math.min(1, dt * 8);
  k.body.rotation.x += (Math.max(-.1, Math.min(.1, -s.ax * .006 * (1.3 - spec.design.spring))) - k.body.rotation.x) * Math.min(1, dt * 8);
}
export function freeKart(m) { m.removeFromParent(); } // geometry and materials are shared, nothing to dispose
