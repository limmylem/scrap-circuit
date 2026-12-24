// Loads the parts modelled in Blender (see art/) and joins them into karts and scenery.
import * as T from './vendor/three.module.js';
export const KITS = {};
async function load(name) {
  const buf = await (await fetch(new URL(`./models/${name}.glb`, import.meta.url))).arrayBuffer(), dv = new DataView(buf), jl = dv.getUint32(12, true), g = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), base = 28 + jl;
  const read = i => { const a = g.accessors[i], b = g.bufferViews[a.bufferView], C = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType], n = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]; return { a: new C(buf.slice(base + (b.byteOffset || 0) + (a.byteOffset || 0), base + (b.byteOffset || 0) + (a.byteOffset || 0) + a.count * n * C.BYTES_PER_ELEMENT)), n, max: C === Float32Array ? 1 : 2 ** (C.BYTES_PER_ELEMENT * 8) - 1 }; };
  const kit = {}; for (const node of g.nodes) if (node.mesh != null) kit[node.name] = g.meshes[node.mesh].primitives.map(p => { const c = p.attributes.COLOR_0 != null ? read(p.attributes.COLOR_0) : null, pos = read(p.attributes.POSITION).a, n = pos.length / 3, ao = new Float32Array(n).fill(1); if (c) for (let i = 0; i < n; i++) ao[i] = c.a[i * c.n] / c.max; return { role: g.materials[p.material].name.split('.')[0], pos, nrm: read(p.attributes.NORMAL).a, ao, idx: read(p.indices).a }; });
  KITS[name] = kit;
}
export const loadKits = () => Promise.all(['kart', 'kart_lite', 'world'].map(load));

// Collects placed parts and joins everything of one material into a single mesh.
export class Batch {
  constructor(kit) { this.kit = kit; this.by = {}; }
  part(name, m, remap = {}) { for (const p of this.kit[name]) (this.by[remap[p.role] || p.role] ||= []).push([p, m.clone()]); return this; }
  geo(g, role, m = new T.Matrix4()) { const n = g.attributes.position.count; (this.by[role] ||= []).push([{ pos: g.attributes.position.array, nrm: g.attributes.normal.array, ao: new Float32Array(n).fill(.9), idx: g.index.array }, m.clone()]); return this; }
  geometries() {
    const v = new T.Vector3(), N = new T.Matrix3(), out = {};
    for (const role in this.by) { let nv = 0, ni = 0; for (const [p] of this.by[role]) { nv += p.pos.length / 3; ni += p.idx.length; } const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), A = new Float32Array(nv * 3), I = new Uint32Array(ni); let o = 0, k = 0;
      for (const [p, m] of this.by[role]) { N.getNormalMatrix(m); const flip = m.determinant() < 0, n = p.pos.length / 3; for (let i = 0; i < n; i++) { v.fromArray(p.pos, i * 3).applyMatrix4(m).toArray(P, (o + i) * 3); v.fromArray(p.nrm, i * 3).applyMatrix3(N).normalize().toArray(Q, (o + i) * 3); A.fill(.25 + .75 * p.ao[i], (o + i) * 3, (o + i) * 3 + 3); } for (let i = 0; i < p.idx.length; i += 3) { I[k++] = o + p.idx[i]; I[k++] = o + p.idx[i + (flip ? 2 : 1)]; I[k++] = o + p.idx[i + (flip ? 1 : 2)]; } o += n; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Q, 3)); g.setAttribute('color', new T.BufferAttribute(A, 3)); g.setIndex(new T.BufferAttribute(I, 1)); out[role] = g; }
    return out;
  }
  build(matOf, group = new T.Group()) { for (const [role, g] of Object.entries(this.geometries())) { const m = new T.Mesh(g, matOf(role)); m.name = role; m.castShadow = m.receiveShadow = !role.startsWith('light'); group.add(m); } return group; }
}
// A coloured glow around silhouettes keeps karts readable at night.
export const rimLit = (m, c = '#6f7cff', k = .5) => { m.onBeforeCompile = s => { s.uniforms.rc = { value: new T.Color(c).multiplyScalar(k) }; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 rc;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight += rc * pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.) * (.35 + .65 * saturate(normal.y + .4));\n#include <opaque_fragment>'); }; return m; };
// Breaks up flat ground with patches, grain and (on wet roads) shiny puddles.
export const grained = m => { m.userData.wet = { value: 0 }; m.onBeforeCompile = s => { s.uniforms.wet = m.userData.wet; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 gp;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\ngp = (modelMatrix * vec4(transformed, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 gp; uniform float wet;
float gh(vec2 p){ p = fract(p * vec2(.1031, .1037)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float gn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + 1.), f.x), f.y); }
void main() { float gd = length(vViewPosition), g1 = gn(gp.xz * .09) * .6 + gn(gp.xz * .37 + 7.) * .4, g2 = mix(gn(gp.xz * 9.) * .5 + gn(gp.xz * 3.1) * .5, .5, smoothstep(12., 60., gd)), pud = wet * smoothstep(.56, .68, g1);`).replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= (.8 + .4 * g1) * (.84 + .32 * g2) * (1. - .45 * pud);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .12, pud);'); }; return m; };
export const mtx = (p, s = [1, 1, 1], r = [0, 0, 0]) => new T.Matrix4().compose(new T.Vector3(...p), new T.Quaternion().setFromEuler(new T.Euler(...r)), new T.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
