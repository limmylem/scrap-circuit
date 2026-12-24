// Assembles a kart from the Blender parts kit, stretched to the exact dimensions of its design.
import * as T from './vendor/three.module.js';
import { KITS, Batch, rimLit, mtx } from './kit.js';
import { engineSize, cylindersOf } from './sim/engine.js';
import { halfWidth } from './sim/shapes.js';
import { has } from './sim/parts.js';
import { decalPaint } from './decals.js';
export const FIX = { dark: '#20222f', metal: '#c9ceda', gold: '#e8a83f', pipe: '#b58f78', rubber: '#1a1b21', seat: '#2a2c48', helmet: '#fff6ea', visor: '#0f1126', trim: '#fff3e2' };
const FEEL = { metal: [.75, .28], rim: [.35, .3], gold: [.75, .28], pipe: [.7, .35], block: [.45, .42], visor: [.5, .06], paint: [.05, .28], accent: [.05, .3], helmet: [0, .25], rubber: [0, .85], suit: [0, .8], seat: [0, .7], dark: [.1, .5], trim: [0, .45] };
const mats = new Map();
export function material(role, colour) { const k = role + colour; if (!mats.has(k)) { let m; if (role === 'lightF' || role === 'lightR') m = new T.MeshBasicMaterial({ color: new T.Color(role === 'lightF' ? '#fff0c4' : '#ff1f3c').multiplyScalar(3.2) }); else { const [metalness, roughness] = FEEL[role] || [0, .6], gloss = role === 'paint' || role === 'accent' || role === 'helmet'; m = rimLit(new (gloss ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ color: colour, metalness, roughness, vertexColors: true, ...(gloss ? { clearcoat: .8, clearcoatRoughness: .08 } : {}) })); } mats.set(k, m); } return mats.get(k); }
export const colours = d => r => material(r, { paint: d.paint, accent: d.trim, suit: shade(d.paint, d.trim), rim: d.rims, block: d.block2 }[r] || FIX[r] || '#ffffff');
const shade = (a, b) => { const h = {}; new T.Color(b).getHSL(h); return '#' + new T.Color().setHSL((h.h + .13) % 1, Math.min(.5, h.s), .3).getHexString(); };
const tube = (b, pts, r, role, seg = 8) => b.geo(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), pts.length > 2 ? pts.length * seg : 1, r, 10), role);

const line = (b, p, q, r, role) => b.geo(new T.TubeGeometry(new T.LineCurve3(new T.Vector3(...p), new T.Vector3(...q)), 1, r, 10), role);
// `bare` leaves off the head, pipes and flywheel, to show an engine block on its own.
export function buildEngine(d, lite, colour, bare) { const kit = KITS[lite ? 'kart_lite' : 'kart']; return (d.kind === 'rotary' ? buildRotary : buildPiston)(d, lite, colour, kit, engineSize(d).length, bare); }
function finish(B, g, d, colour, kit, base, len, part, scale) { B.build(colour, g); const spin = new T.Group(); spin.position.set(0, base, -len / 2 - .02); new Batch(kit).part(part, mtx([0, 0, 0], scale)).build(colour, spin); g.add(spin); g.userData = { spin, base }; return g; }
// Pipes from the engine to one exhaust on each side.
function exhaust(B, d, lite, ends, len, x, y) {
  for (const k of [-1, 1]) { if (!ends[k].length) continue; const n = ends[k].length, r = Math.min(.05, d.exhDia / 2000 * 1.25 + n * .002), X = k * x;
    const two = d.chamber, zb = two ? -.02 : -len / 2 - .04, ml = two ? Math.min(.75, .18 + d.exhLen / 2200) : .14 + Math.min(.2, d.exhLen / 6000);
    ends[k].forEach(([o, pr], i) => { const Y = two ? y + (i % 2) * .11 : y, XX = two ? X + k * (i >> 1) * .1 : X; tube(B, [...o, [XX, Y, Math.min(o.at(-1)[2] - .07, two ? .04 : -len / 2 + .05)], [XX, Y, zb]], pr, 'pipe', lite ? 3 : 6); if (two && i < 4) B.part('chamber', mtx([XX, Y, zb], [.05 + d.exhDia / 420, .05 + d.exhDia / 420, ml])); });
    if (!two) { if (d.muffler) B.part('muffler', mtx([X, y, zb - ml * .45], [r * 2.6, r * 2.6, ml])); else tube(B, [[X, y, zb + .02], [X, y, zb - ml * .6]], r, 'pipe', 2); } }
}
function buildRotary(d, lite, colour, kit, len, bare) {
  const B = new Batch(kit), n = cylindersOf(d), k = Math.cbrt(d.rotorCc / 300), w = .08 + .26 * k, base = w * .46 + .02, deep = (len - .1) / n, ends = { '-1': [], 1: [] };
  for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * deep, td = Math.max(.018, d.throttle / 1000 / Math.sqrt(n)), run = Math.min(.22, .05 + d.runner / 1000 * .3); B.part('rotor_housing', mtx([0, base, z], [w, w, deep])); if (!bare) B.part('trumpet', mtx([-w * .22, base + w * .4, z], [td * 1.15, run, td * 1.15], [0, 0, .4])); const r = d.exhDia / 2000; ends[1].push([[[w * .42, base + .02, z], [w * .5 + .05, base + .02, z - .01], [w * .5 + .07, base, z - .05]], r]); }
  if (!bare) exhaust(B, d, lite, ends, len, w * .5 + .1, base); return finish(B, new T.Group(), d, colour, kit, base, len, 'rotor_face', [w * .95, w * .95, .5]);
}
function buildPiston(d, lite, colour, kit, len, bare) {
  const g = new T.Group(), B = new Batch(kit), n = d.cylinders, b = d.bore / 1000, s = d.stroke / 1000, size = engineSize(d), rad = s * .95 + .03, radial = d.layout === 'radial', base = radial ? size.height / 2 : rad, two = (d.layout === 'v' || d.layout === 'flat') && n > 1;
  B.part('crankcase', mtx([0, base, 0], [rad * 2.05, rad * 2.05, len]));
  const hgt = s * 1.5 + b * .5, pitch = b * 1.22, per = two ? Math.ceil(n / 2) : n, up = rad * .75, ends = { '-1': [], 1: [] };
  for (let i = 0; i < n; i++) {
    let a = 0, z, side = -1;
    if (radial) { const row = i / 7 | 0, k = Math.min(7, n - row * 7); a = (i % 7) / k * Math.PI * 2 + row * .4; z = (row - (Math.ceil(n / 7) - 1) / 2) * b * 1.3; } else if (two) { side = i % 2 ? 1 : -1; a = side * (d.layout === 'flat' ? Math.PI / 2 : d.vAngle * Math.PI / 360); z = ((i >> 1) - (per - 1) / 2) * pitch * 1.02 + side * .012; } else z = (i - (n - 1) / 2) * pitch;
    const C = mtx([0, base, z], 1, [0, 0, -a]), put = (name, m) => B.part(name, C.clone().multiply(m)), top = up + hgt, run = Math.min(.24, .05 + d.runner / 1000 * .32), td = Math.max(.016, d.throttle / 1000 / Math.sqrt(Math.min(4, n)));
    put('barrel', mtx([0, up, 0], [b * .94, hgt, b * .94])); if (bare) continue; put(d.kind === 'two' ? 'head_two' : 'head', mtx([0, top, 0], [b * .95, b * .95, b * .95]));
    put('trumpet', mtx([-side * b * .45, top + b * .12, 0], [td * 1.15, run, td * 1.15], [0, 0, side * .85]));
    const r = Math.max(.008, d.exhDia / 2000), out = [[side * b * .5, top + b * .14, 0], [side * (b * .62 + .05), top + b * .08, -.01], [side * (b * .62 + .06), top - .04, -.05]].map(p => new T.Vector3(...p).applyMatrix4(C).toArray()); if (radial) tube(B, out, r, 'pipe', 4); else ends[side].push([out, r]);
  }
  if (!radial && !bare) exhaust(B, d, lite, ends, len, Math.min(size.width / 2 + .02, .42), base + rad * .4 + .06);
  const f = bare ? .001 : .13 + d.flywheel * .012; return finish(B, g, d, colour, kit, base, len, 'flywheel', [f, f, f * .7]);
}

export function buildKart(spec, { driver = true, lite = false } = {}) {
  const d = spec.design, g = new T.Group(), body = new T.Group(), plain = colours(d), own = {}, col = r => d.decals.length && (r === 'paint' || r === 'accent') ? own[r] ||= decalPaint(plain(r), spec) : plain(r), kit = KITS[lite ? 'kart_lite' : 'kart'], B = new Batch(kit); g.add(body);
  const zf = spec.a, zr = -spec.b, L = d.wheelbase, w = d.track, dy = d.ride - .1, y = d.ride + .03, wx = Math.min(1.45, Math.max(.75, w / 1.26)), lz = Math.max(.75, L / 1.5), t = Math.max(.012, d.tube / 2000), hx = halfWidth(w), size = spec.eng.size, up = y => y + dy;
  const frame = d.frame === 'carbon' ? 'dark' : 'paint';
  B.geo(new T.BoxGeometry(hx * 1.75, .025, L * 1.08), 'dark', mtx([0, y - .005, (zf + zr) / 2 + .02]));
  for (const s of [-1, 1]) tube(B, [[s * hx * .8, y, zr - .16], [s * hx, y, zr + L * .2], [s * hx, y, zf - .3], [s * hx * .62, y, zf + .24]], t, frame);
  for (const z of [zr - .14, zr + L * .42, zf + .2]) tube(B, [[-hx * .8, y, z], [hx * .8, y, z]], t, frame);
  const b = spec.build, on = m => has(b, m), at = m => [b.pos[m][0], zr + b.pos[m][1] * L], [seatX, seatZ] = at('seat'), [ex, ez] = at('engine'); // everything sits where the player put it
  const shell = d.body !== 'bare', wide = d.body === 'tub' ? 1.28 : 1;
  if (shell) { B.part('nose', mtx([0, dy, zf], [wx * wide, d.body === 'tub' ? 1.12 : 1, lz])); for (const s of [-1, 1]) B.part('sidepod', mtx([s * (hx + .1 * wide), up(.21), (zf + zr) / 2 + .06], [s * wide * 1.1, d.body === 'tub' ? 1.35 : 1, L * .62])); }
  else { tube(B, [[-hx * .62, y, zf + .24], [-hx * .5, y + .1, zf + .36], [hx * .5, y + .1, zf + .36], [hx * .62, y, zf + .24]], t, frame); for (const s of [-1, 1]) { tube(B, [[s * hx * .5, y, zf + .1], [s * hx * .3, up(.4), zf - .12]], t * .7, frame); tube(B, [[s * hx, y, zr + L * .25], [s * (hx + .12), y + .08, zr + L * .3], [s * (hx + .12), y + .08, zf - .36], [s * hx, y, zf - .3]], t * .8, frame); } }
  B.part('panel', mtx([seatX * .6, up(shell ? .57 : .5), Math.max(seatZ + .5, zf - .2)], .95, [-.5, 0, 0]));
  if (d.wingF) B.part('wing_front', mtx([0, up(.1), zf + .42 * lz], [w * .92, 1, .7 + d.wingF * .8], [.05 + d.wingF * .12, 0, 0]));
  if (on('seat')) B.part('seat', mtx([seatX, y, seatZ])); if (driver) { B.part('driver', mtx([seatX, y, seatZ])); B.part('helmet', mtx([seatX, y + .72, seatZ - .13], 1.16)); }
  if (d.body === 'cage') { for (const s of [-1, 1]) tube(B, [[s * hx, y, seatZ - .34], [s * hx * .92, up(.7), seatZ - .34], [s * hx * .72, up(1.12), seatZ - .26], [s * hx * .72, up(1.08), seatZ + .3], [s * hx * .85, up(.6), zf - .22], [s * hx * .9, y + .05, zf - .02]], t, 'accent', lite ? 3 : 7); for (const z of [-.26, .3]) tube(B, [[-hx * .72, up(z < 0 ? 1.12 : 1.08), seatZ + z], [hx * .72, up(z < 0 ? 1.12 : 1.08), seatZ + z]], t, 'accent'); } else if (on('seat')) tube(B, [[-.27, y, -.33], [-.27, up(.6), -.36], [-.17, up(.84), -.37], [.17, up(.84), -.37], [.27, up(.6), -.36], [.27, y, -.33]].map(p => [p[0] + seatX, p[1], p[2] + seatZ]), .016, 'metal', lite ? 3 : 8);
  // Coolers, turbo, motor, battery and gearbox, joined up with pipes and a chain.
  const floorY = y + .01, hose = (p, q, r, role) => tube(B, [p, [p[0], p[1] + .05, (p[2] * 2 + q[2]) / 3], [q[0], q[1] + .05, (p[2] + q[2] * 2) / 3], q], r, role, lite ? 2 : 5);
  if (on('radiator')) { const [x, z] = at('radiator'), h = .15 + d.radiator * .26; B.part('radiator', mtx([x, floorY, z], [d.radW, h, .09])); if (on('engine')) for (const s of [-1, 1]) hose([x + s * d.radW * .3, floorY + h * (s > 0 ? .8 : .2), z - .04], [ex + s * .06, floorY + (s > 0 ? .2 : .1), ez], .012, 'rubber'); }
  if (on('turbo')) { const [x, z] = at('turbo'), t = .13 + d.turbo * .17, ty = floorY + t * .6, engAt = [ex, floorY + .16, ez]; B.part('turbo', mtx([x, ty, z], t)); hose([x, ty, z], engAt, .02, 'pipe');
    if (on('cooler')) { const [cx, cz] = at('cooler'), w = d.icW / 2 - .03; hose([x, ty, z], [cx + (x > cx ? w : -w), floorY + .16, cz], .02, 'accent'); hose([cx + (x > cx ? -w : w), floorY + .16, cz], engAt, .02, 'accent'); } }
  if (on('cooler')) { const [x, z] = at('cooler'); B.part('intercooler', mtx([x, floorY, z], [d.icW, .2, .1])); }
  if (on('battery')) { const [x, z] = at('battery'), k = Math.cbrt(d.battery * 2.6e-3); B.part('battery', mtx([x, y, z], [k * .85, k * .8, k * 1.1])); }
  if (on('ballast')) { const [x, z] = at('ballast'), k = .1 + d.ballast * .004; B.part('ballast', mtx([x, y, z], [k, k * .9, .16])); }
  if (on('gearbox')) { const [x, z] = at('gearbox'), gl = .17 + d.gears * .012; B.part('gearbox', mtx([x, floorY, z], [.17, .19, gl])); for (const [q, r] of d.drive === 'rwd' ? [[zr, d.tyreRR]] : d.drive === 'fwd' ? [[zf, d.tyreRF]] : [[zr, d.tyreRR], [zf, d.tyreRF]]) for (const o of [-.03, .03]) tube(B, [[x - .085, floorY + .08 + o, z], [x - .085, r + o, q]], .008, 'gold'); if (on('engine') || on('motor')) { const [mx, mz] = on('engine') ? [ex, ez] : at('motor'); tube(B, [[x, floorY + .09, z], [mx, floorY + .09, mz]], .022, 'metal'); } }
  if (d.wingR) { const wy = up(.98 + d.wingR * .1), ww = w * .9, ch = .22 + d.wingR * .2, z = zr - .3; B.part('wing_rear', mtx([0, wy, z], [ww, .3, ch], [.12 + d.wingR * .22, 0, 0])); for (const s of [-1, 1]) { B.part('wing_plate', mtx([s * ww / 2, wy, z], [.02, .34, ch])); tube(B, [[s * hx * .55, y, zr - .12], [s * hx * .6, up(.5), z + .04], [s * hx * .6, wy, z]], .016, 'metal', 4); } } else B.geo(new T.BoxGeometry(hx * 1.1, .035, .03), 'lightR', mtx([0, y + .05, zr - .19]));
  tube(B, [[seatX, y + .42, seatZ + .42], [0, y + .06, Math.min(zf, seatZ + .8)]], .013, 'metal');
  for (const s of [-1, 1]) { for (const z of [-.13, .13]) tube(B, [[s * hx * .6, y + .03, zf + z], [s * (w / 2 - d.tyreWF / 2200), d.tyreRF, zf]], .012, 'metal'); tube(B, [[s * hx * .75, y + .03, zr + .12], [s * (w / 2 - d.tyreWR / 2200), d.tyreRR, zr]], .013, 'metal'); if (!lite) { const h = []; for (let i = 0; i <= 44; i++) { const q = i / 44; h.push([s * (hx * .62 + q * (w / 2 - hx * .62) * .6) + Math.cos(q * 40) * .021, y + .2 - q * .13, zf + Math.sin(q * 40) * .021]); } tube(B, h, .0055, 'accent', 2); } }
  B.build(col, body);
  const eng = new T.Group(); eng.userData.spin = new T.Group(); if (d.kind !== 'electric' && b.parts.block) { const e = buildEngine(d, lite, plain); eng.add(e); eng.userData.spin = e.userData.spin; } eng.position.set(ex, floorY, ez); body.add(eng);
  if (on('motor')) { const [x, z] = at('motor'), k = Math.cbrt(Math.max(5, d.motor) / 40), w = .1 + .2 * k; new Batch(kit).part('motor', mtx([x, floorY + w / 2, z], [w, w, .1 + .16 * k])).build(plain, body); }
  const wheel = new T.Group(), wg = new T.Group(); wg.position.set(seatX, y + .42, seatZ + .42); wg.rotation.x = -.55; wg.add(wheel); body.add(wg); new Batch(kit).part('steering', mtx([0, 0, 0])).build(plain, wheel);
  const wheels = [], ax = new Batch(kit); for (const [z, r] of [[zf, d.tyreRF], [zr, d.tyreRR]]) tube(ax, [[-w / 2, r, z], [w / 2, r, z]], .016, 'metal'); ax.build(plain, g);
  for (const [z, r, tw, front] of [[zf, d.tyreRF, d.tyreWF / 1000, 1], [zr, d.tyreRR, d.tyreWR / 1000, 0]]) { const m = mtx([0, 0, 0], [r, tw, r]), geos = new Batch(kit).part('tyre_' + (front ? d.tyre2 : d.tyre), m).part('rim', m).geometries(); const disc = !lite && new Batch(kit).part('p_disc', mtx([0, -tw * .5, 0], [r * (.7 + d.brakes * .4), .3, r * (.7 + d.brakes * .4)], [Math.PI / 2, 0, 0])).geometries();
    for (const s of [-1, 1]) { const steerG = new T.Group(), spin = new T.Group(), face = new T.Group(); steerG.position.set(s * w / 2, r, z); steerG.add(spin); spin.add(face); face.rotation.z = -s * Math.PI / 2; g.add(steerG); for (const k in geos) { const o = new T.Mesh(geos[k], plain(k)); o.castShadow = o.receiveShadow = true; face.add(o); } if (disc) for (const k in disc) face.add(new T.Mesh(disc[k], plain(k))); wheels.push({ steerG, spin, r, front }); } }
  g.userData = { body, eng, ex, wheels, wheel, own: Object.values(own) }; return g;
}
export function poseKart(m, s, spec, dt, t) { // move the mesh to match the physics state
  const k = m.userData; m.position.set(s.x, s.y, s.z);
  for (const w of k.wheels) { w.spin.rotation.x += s.u * (w.front ? 1 : 1 + s.slip) / w.r * dt; if (w.front) w.steerG.rotation.y = s.steer; }
  k.wheel.rotation.z = -s.steer * 2.5; const shake = spec.eng.vib * .006 * (s.health > 0 ? 1 : 0);
  k.eng.position.x = k.ex + Math.sin(t * s.rpm / 9.5) * shake; k.eng.userData.spin.rotation.z += s.rpm / 60 * dt * 2;
  k.body.rotation.z += (Math.max(-.12, Math.min(.12, s.ay * .006 * (1.3 - spec.design.spring))) - k.body.rotation.z) * Math.min(1, dt * 8);
  k.body.rotation.x += (Math.max(-.1, Math.min(.1, -s.ax * .006 * (1.3 - spec.design.spring))) - k.body.rotation.x) * Math.min(1, dt * 8);
}
export function freeKart(m) { m.removeFromParent(); for (const q of m.userData.own || []) { q.userData.sheet.dispose(); q.dispose(); } const seen = new Set(); m.traverse(o => { if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); } }); }
