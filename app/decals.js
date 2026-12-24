// Draws decals onto a sheet with three strips (left side, right side, top) that is projected onto the paintwork.
import * as T from './vendor/three.module.js';
export const ROWS = { left: 0, right: 1, top: 2 }, HIGH = 1.3;
export const decalBox = spec => ({ z0: -spec.b - .75, len: spec.L + 1.5, W: spec.track + .5 });
export const viewSize = (spec, v) => { const b = decalBox(spec); return [b.len, v === 'top' ? b.W : HIGH]; }; // metres
export function paintDecal(g, q) { // centred on 0,0 and measured in metres
  const r = q.z / 2; g.save(); g.rotate(q.r * Math.PI / 180); g.fillStyle = q.c; g.beginPath();
  if (q.s === 'circle') g.arc(0, 0, r, 0, 7); if (q.s === 'bar') g.rect(-r * 2, -r * .22, r * 4, r * .44);
  if (q.s === 'star') for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, k = i % 2 ? r * .42 : r; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); }
  if (q.s === 'bolt') for (const [x, y] of [[.25, -1], [-.55, .12], [-.05, .12], [-.25, 1], [.55, -.18], [.05, -.18]]) g.lineTo(x * r, y * r);
  if (q.s === 'flame') { g.moveTo(r, -.3 * r); g.bezierCurveTo(.2 * r, -.75 * r, -.3 * r, -.2 * r, -1.6 * r, -.62 * r); g.bezierCurveTo(-.9 * r, -.25 * r, -.9 * r, -.15 * r, -.5 * r, -.12 * r); g.bezierCurveTo(-1 * r, .05 * r, -1.4 * r, -.05 * r, -2 * r, .12 * r); g.bezierCurveTo(-1.3 * r, .2 * r, -1 * r, .3 * r, -.55 * r, .22 * r); g.bezierCurveTo(-.8 * r, .5 * r, -1 * r, .5 * r, -1.4 * r, .66 * r); g.bezierCurveTo(-.4 * r, .7 * r, .3 * r, .6 * r, r, .3 * r); }
  if (q.s === 'check') for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) g.rect((-1.5 + i * .5) * r, (-.75 + j * .5) * r, r * .5, r * .5);
  g.closePath(); g.fill(); if (q.s === 'text') { g.scale(q.z / 100, q.z / 100); g.font = '100px Bowlby, Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.t, 0, 6); } g.restore();
}
export function decalPaint(base, spec) { // a copy of a paint material with this kart's decals on it
  const c = document.createElement('canvas'); c.width = c.height = 1536; const g = c.getContext('2d'), box = decalBox(spec), rowH = 512;
  for (const q of spec.design.decals) { const [w, h] = viewSize(spec, q.v); g.save(); g.beginPath(); g.rect(0, ROWS[q.v] * rowH, 1536, rowH); g.clip(); g.translate(q.x * 1536, (ROWS[q.v] + q.y) * rowH); g.scale(1536 / w, rowH / h); paintDecal(g, q); g.restore(); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.anisotropy = 4;
  const m = base.clone(), rim = base.onBeforeCompile; m.customProgramCacheKey = () => 'decal'; m.onBeforeCompile = (s, r) => { rim(s, r); Object.assign(s.uniforms, { dSheet: { value: t }, dBox: { value: new T.Vector4(box.z0, box.len, box.W, HIGH) } });
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 dp, dn;\nvoid main() { dp = position; dn = normal;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying vec3 dp, dn; uniform sampler2D dSheet; uniform vec4 dBox;\nvoid main() {').replace('#include <color_fragment>', `#include <color_fragment>
{ float du = (dp.z - dBox.x) / dBox.y, sv = clamp(1. - dp.y / dBox.w, .002, .998); vec3 an = normalize(dn); vec2 d = an.y > .62 ? vec2(du, (2. + clamp(.5 - dp.x / dBox.z, .002, .998)) / 3.) : an.x > 0. ? vec2(1. - du, sv / 3.) : vec2(du, (1. + sv) / 3.);
  vec4 dc = texture2D(dSheet, d); if (an.y > -.5) diffuseColor.rgb = mix(diffuseColor.rgb, dc.rgb * vColor.r, dc.a); }`); };
  m.userData.sheet = t; return m;
}
