// One hero kart, built from smooth lofted shapes. Every mesh carries a `role`, so each art style can dress it differently.
import * as T from './vendor/three.module.js';
const V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;

// Skin a row of rounded cross-sections: [z, y, width, height, squareness, x]
export function loft(sec, q) {
  const seg = q > 1 ? 40 : q ? 16 : 8, sub = q > 1 ? 7 : q ? 2 : 1, S = [];
  for (let i = 0; i < sec.length - 1; i++) for (let k = 0; k < sub; k++) { const g = j => sec[Math.max(0, Math.min(sec.length - 1, j))], t = k / sub, c = n => { const [a, b, d, e] = [g(i - 1)[n] || 0, g(i)[n] || 0, g(i + 1)[n] || 0, g(i + 2)[n] || 0]; return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3); }; S.push([0, 1, 2, 3, 4, 5].map(c)); }
  S.push([...sec.at(-1), 0].slice(0, 6));
  const p = [], uv = [], ix = [], ring = (s, i) => { for (let j = 0; j < seg; j++) { const a = (j + .5) / seg * PI * 2, c = Math.cos(a), n = Math.sin(a), e = 2 / Math.max(2, s[4]); p.push((s[5] || 0) + Math.sign(c) * Math.abs(c) ** e * Math.max(.004, s[2]) / 2, s[1] + Math.sign(n) * Math.abs(n) ** e * Math.max(.004, s[3]) / 2, s[0]); uv.push(j / seg * 2, i / (S.length - 1)); } };
  S.forEach(ring); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + (j + 1) % seg; ix.push(a, b, a + seg, b, b + seg, a + seg); }
  for (const end of [0, 1]) { const o = p.length / 3; ring(end ? S.at(-1) : S[0], end); for (let j = 1; j < seg - 1; j++) end ? ix.push(o, o + j, o + j + 1) : ix.push(o, o + j + 1, o + j); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function buildKart(q = 2) { // q: 2 smooth, 1 medium, 0 chunky low-poly
  const root = new T.Group(), wheels = [], seg = q > 1 ? 48 : q ? 20 : 9;
  const put = (geo, role, par = root, pos, rot) => { const m = new T.Mesh(geo, null); m.userData.role = role; if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); par.add(m); return m; };
  const box = (w, h, d, r = .02) => { const b = Math.min(r, w / 2.01, h / 2.01, d / 2.01), k = .08 * d; return loft([[-d / 2, 0, w - b * 2, h - b * 2, 9], [-d / 2 + b * .3, 0, w - b * .5, h - b * .5, 8], [-d / 2 + b, 0, w, h, 8], [d / 2 - b, 0, w, h, 8], [d / 2 - b * .3, 0, w - b * .5, h - b * .5, 8], [d / 2, 0, w - b * 2, h - b * 2, 9]], Math.min(q, 1)); };
  const tube = (pts, r, role, par = root, closed = false) => put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p)), closed), q > 1 ? pts.length * 12 : q ? pts.length * 4 : pts.length * 2, r, q > 1 ? 14 : q ? 8 : 5, closed), role, par);
  const cyl = (r1, r2, h, role, par, pos, rot, open) => put(new T.CylinderGeometry(r1, r2, h, seg, 1, !!open), role, par, pos, rot);
  const lathe = (pts, role, par, pos, rot) => put(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), seg), role, par, pos, rot);
  const ball = (r, role, par, pos, s) => { const m = put(new T.SphereGeometry(r, seg, Math.max(6, seg >> 1)), role, par, pos); if (s) m.scale.set(...s); return m; };

  // Chassis
  put(box(.74, .035, 1.85), 'dark', root, [0, .115, .1]);
  for (const s of [-1, 1]) {
    tube([[s * .3, .13, -.85], [s * .4, .14, -.4], [s * .4, .14, .4], [s * .26, .14, .95]], .022, 'metal');
    put(loft([[-.42, .2, .1, .1, 3], [-.36, .22, .2, .19, 3.5], [-.1, .235, .25, .23, 4], [.2, .225, .25, .2, 4], [.42, .19, .19, .13, 3.5], [.5, .17, .08, .05, 3]], q), 'paint', root, [s * .49, 0, 0]);
    put(loft([[-.33, .245, .012, .035, 4], [-.1, .26, .012, .05, 4], [.2, .245, .012, .045, 4], [.4, .2, .012, .025, 4]], q), 'accent', root, [s * .616, 0, 0]);
    put(box(.02, .1, .16), 'dark', root, [s * .49, .24, -.4]);
    tube([[s * .64, .15, -.36], [s * .665, .17, 0], [s * .64, .15, .4]], .014, 'metal');
  }
  put(loft([[.4, .3, .4, .28, 3], [.52, .31, .47, .34, 3], [.72, .275, .45, .29, 3], [.95, .225, .4, .21, 3], [1.13, .175, .34, .13, 3], [1.24, .145, .24, .05, 2.6]], q), 'paint');
  put(loft([[.56, .478, .1, .014, 4], [.75, .42, .1, .014, 4], [.96, .33, .09, .014, 4], [1.13, .243, .07, .014, 4]], q), 'trim');
  put(loft([[1.02, .1, 1.0, .022, 5], [1.1, .1, 1.12, .03, 5], [1.25, .09, 1.06, .02, 5], [1.31, .085, .8, .012, 5]], q), 'accent');
  for (const s of [-1, 1]) put(box(.02, .13, .26), 'paint', root, [s * .56, .14, 1.15]);
  // Number panel ahead of the wheel
  const panel = new T.Group(); panel.position.set(0, .56, .55); panel.rotation.x = -.55; root.add(panel);
  put(loft([[-.012, 0, .24, .3, 4], [0, 0, .27, .33, 4], [.012, 0, .24, .3, 4]], q), 'paint', panel);
  put(new T.CircleGeometry(.1, seg), 'number', panel, [0, .015, .0165]);
  // Lamps
  for (const s of [-1, 1]) { cyl(.062, .05, .09, 'metal', root, [s * .185, .33, .9], [PI / 2, 0, 0]); cyl(.052, .052, .012, 'lightF', root, [s * .185, .33, .948], [PI / 2, 0, 0]); }
  put(box(.44, .035, .03, .01), 'lightR', root, [0, .31, -1.0]);

  // Seat
  put(loft([[-.24, 0, .4, .06, 5], [0, -.02, .42, .07, 5], [.2, .01, .38, .05, 5]], q), 'seat', root, [0, .2, -.02]);
  put(loft([[0, 0, .4, .07, 5], [.25, -.02, .44, .08, 5], [.45, 0, .36, .07, 4], [.56, .02, .22, .05, 3]], q), 'seat', root, [0, .2, -.22], [-PI / 2 - .3, 0, 0]);
  for (const s of [-1, 1]) put(loft([[0, 0, .05, .1, 3], [.2, .05, .06, .17, 3], [.42, .02, .04, .08, 3]], q), 'accent', root, [s * .215, .22, -.2], [-PI / 2 - .3, 0, 0]);
  tube([[-.27, .14, -.36], [-.27, .7, -.42], [-.18, .93, -.44], [.18, .93, -.44], [.27, .7, -.42], [.27, .14, -.36]], .02, 'metal');

  // Driver
  const man = new T.Group(); man.name = 'driver'; root.add(man);
  put(loft([[0, 0, .3, .2, 2.6], [.15, 0, .31, .21, 2.6], [.34, .01, .39, .23, 2.6], [.44, .01, .32, .18, 2.4], [.5, .01, .13, .13, 2]], q), 'suit', man, [0, .25, -.13], [-PI / 2 - .16, 0, 0]);
  put(loft([[.02, 0, .312, .212, 2.6], [.06, 0, .312, .212, 2.6]], q), 'accent', man, [0, .27, -.13], [-PI / 2 - .16, 0, 0]);
  for (const s of [-1, 1]) {
    tube([[s * .19, .64, -.19], [s * .285, .5, -.05], [s * .23, .47, .14], [s * .125, .555, .29]], .05, 'suit', man); ball(.055, 'dark', man, [s * .125, .56, .3], [1, .9, 1.1]);
    tube([[s * .1, .3, -.02], [s * .14, .39, .22], [s * .14, .34, .44], [s * .12, .26, .6]], .07, 'suit', man);
  }
  const head = new T.Group(); head.name = 'head'; head.position.set(0, .87, -.17); man.add(head);
  ball(.158, 'helmet', head, [0, 0, 0], [.94, 1, 1.1]); put(loft([[.0, -.085, .27, .12, 3], [.09, -.085, .25, .115, 3], [.15, -.08, .19, .095, 3], [.172, -.078, .13, .06, 3]], q), 'helmet', head);
  const vis = put(new T.SphereGeometry(.163, seg, Math.max(5, seg >> 1), PI / 2 - .95, 1.9, 1.17, .62), 'visor', head); vis.rotation.y = PI; vis.scale.set(-.95, 1, 1.11); vis.rotation.y = 0;
  put(new T.TorusGeometry(.161, .012, q > 1 ? 10 : 5, seg, PI), 'accent', head, [0, 0, 0], [0, PI / 2, 0]).scale.set(1.1, 1, 1);
  // Steering
  tube([[0, .54, .31], [0, .35, .62]], .014, 'metal'); const sw = new T.Group(); sw.position.set(0, .555, .3); sw.rotation.x = -.62; root.add(sw);
  put(new T.TorusGeometry(.125, .017, q > 1 ? 12 : 6, seg), 'dark', sw); put(box(.23, .03, .014, .006), 'metal', sw); put(box(.03, .12, .014, .006), 'metal', sw, [0, -.05, 0]);

  // V4 engine
  const e = new T.Group(); e.name = 'engine'; e.position.set(0, .2, -.66); root.add(e);
  put(loft([[-.19, .03, .18, .16, 4], [-.16, .03, .25, .22, 4], [.14, .03, .25, .22, 4], [.18, .03, .18, .16, 4]], q), 'engine', e); cyl(.095, .095, .03, 'metal', e, [0, .03, -.2], [PI / 2, 0, 0]); cyl(.05, .05, .05, 'gold', e, [0, .03, -.21], [PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) { const s = i % 2 ? 1 : -1, z = i < 2 ? .08 : -.08, c = new T.Group(); c.position.set(0, .05, z + s * .008); c.rotation.z = -s * .72; e.add(c);
    cyl(.05, .055, .2, 'engine', c, [0, .15, 0]); for (let f = 0; f < 6; f++) cyl(.071, .071, .009, 'metal', c, [0, .1 + f * .021, 0]);
    put(box(.13, .075, .135, .018), 'accent', c, [0, .265, 0]); for (const b of [-1, 1]) cyl(.009, .009, .012, 'metal', c, [b * .045, .307, .045]);
    lathe([[.024, 0], [.022, .05], [.026, .09], [.045, .125], [.05, .13], [.042, .126], [.02, .09]], 'gold', c, [-s * .06, .29, 0], [0, 0, s * .45]); }
  for (const s of [-1, 1]) { for (const z of [.08, -.08]) tube([[s * .2, .4, -.66 + z], [s * .3, .41, -.68 + z], [s * .345, .37, -.78], [s * .33, .37, -.9]], .022, 'pipe');
    put(loft([[-.17, 0, .05, .05, 2], [-.15, 0, .1, .1, 2], [.1, 0, .1, .1, 2], [.14, 0, .05, .05, 2]], q), 'metal', root, [s * .33, .37, -1.02]); cyl(.026, .026, .05, 'dark', root, [s * .33, .37, -1.2], [PI / 2, 0, 0]); }
  put(box(.055, .24, .26, .01), 'dark', root, [.37, .35, -.34]); for (let i = 0; i < 9; i++) put(box(.062, .006, .23, .002), 'metal', root, [.37, .255 + i * .024, -.34]);
  // Chain drive
  cyl(.12, .12, .012, 'gold', root, [-.27, .27, -.72], [0, 0, PI / 2]); tube([[-.27, .39, -.72], [-.27, .31, -.5], [-.27, .27, -.46], [-.27, .22, -.5], [-.27, .15, -.72], [-.27, .27, -.84]], .009, 'dark', root, true);

  // Rear wing
  put(loft([[-.17, .06, 1.12, .012, 6], [-.1, .035, 1.14, .024, 6], [.03, 0, 1.14, .04, 6], [.12, -.012, 1.14, .03, 6], [.15, -.014, 1.12, .012, 6]], q), 'paint', root, [0, .98, -1.02]);
  put(loft([[-.05, .02, 1.12, .01, 6], [0, 0, 1.13, .016, 6], [.05, -.006, 1.12, .008, 6]], q), 'accent', root, [0, 1.08, -1.19], [.25, 0, 0]);
  for (const s of [-1, 1]) { put(loft([[-.24, .03, .016, .16, 5], [0, 0, .018, .25, 5], [.2, -.02, .016, .17, 4]], q), 'accent', root, [s * .575, 1.0, -1.04]); tube([[s * .22, .14, -.84], [s * .24, .55, -.94], [s * .24, .97, -1.0]], .017, 'metal'); }

  // Wheels and suspension
  for (const [z, r, w, x, front] of [[.78, .215, .2, .63, 1], [-.72, .275, .29, .64, 0]]) {
    cyl(.018, .018, x * 2, 'metal', root, [0, r, z], [0, 0, PI / 2]);
    for (const s of [-1, 1]) {
      if (front) { tube([[s * .2, .17, z - .14], [s * .5, r - .05, z]], .012, 'metal'); tube([[s * .2, .17, z + .12], [s * .5, r - .05, z]], .012, 'metal'); if (q) { const h = []; for (let i = 0; i <= 40; i++) { const t = i / 40; h.push([s * (.27 + t * .2) + Math.cos(t * 37) * .022, .36 - t * .14, z - .02 + Math.sin(t * 37) * .022]); } tube(h, .006, 'accent'); } tube([[s * .27, .37, z - .02], [s * .48, .21, z - .02]], .009, 'metal'); }
      const g = new T.Group(); g.position.set(s * x, r, z); g.rotation.z = -s * PI / 2; root.add(g); const wh = new T.Group(); g.add(wh); wh.name = 'wheel'; wh.userData = { r, s }; wheels.push(wh);
      const b = w / 2, R = r, i = r * .6; // tyre profile with rounded shoulders and grooves; +y is outward
      lathe([[i, -b * .8], [i + .01, -b * .95], [R * .86, -b], [R * .97, -b * .8], [R, -b * .55], ...(q ? [[R, -b * .36], [R - .012, -b * .33], [R - .012, -b * .25], [R, -b * .22], [R, b * .22], [R - .012, b * .25], [R - .012, b * .33], [R, b * .36]] : []), [R, b * .55], [R * .97, b * .8], [R * .86, b], [i + .01, b * .95], [i, b * .8]], 'rubber', wh);
      lathe([[i * 1.02, -b * .85], [i * .93, -b * .7], [i * .93, b * .55], [i * 1.0, b * .85], [i * 1.06, b * .97], [i * 1.0, b * .99], [i * .9, b * .8]], 'rim', wh);
      for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2, sp = put(loft([[.02, 0, .045, .035, 4], [i * .5, .008, .034, .026, 4], [i * .95, .02, .05, .022, 4]], Math.min(q, 1)), 'rim', wh, [0, b * .55, 0]); sp.rotation.y = a; }
      if (q) for (let k = 0; k < 28; k++) { const a = k / 28 * PI * 2; for (const o of [-1, 1]) { const t = put(new T.BoxGeometry(.012, w * .2, .016), 'rubber', wh, [Math.cos(a) * (R - .002), o * b * .6, Math.sin(a) * (R - .002)]); t.rotation.y = -a; } }
      cyl(.032, .038, .05, 'gold', wh, [0, b * .62, 0]); cyl(i * .78, i * .78, .012, 'metal', wh, [0, b * .1, 0]); put(box(.05, .04, .09, .01), 'accent', g, [0, b * .12, i * .62]);
    }
  }
  root.userData = { wheels, engine: e, head, man };
  return root;
}
