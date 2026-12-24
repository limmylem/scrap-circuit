// Finishing pass: glow around bright lights, filmic colour and a soft vignette.
import * as T from './vendor/three.module.js';
export function studioLight(gl, calm) { // reflections for glossy paint and wet roads
  const s = new T.Scene(), b = (c, k, p, z) => { const m = new T.Mesh(new T.BoxGeometry(...z), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k) })); m.position.set(...p); s.add(m); }; s.background = new T.Color('#0b0d22');
  if (calm) { b('#3a3f7c', 1, [0, 12, 0], [40, .2, 40]); for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) b('#8f6bc4', 1.1, [x * 14, 2, z * 14], [z ? 28 : .2, 5, x ? 28 : .2]); } else {
  b('#ffffff', 8, [0, 9, 1], [7, .2, 3]); b('#ff4f8b', 6, [-9, 2.5, -2], [.2, 3, 9]); b('#46e6d0', 6, [9, 2, 1], [.2, 2.4, 9]); b('#ffd9a0', 5, [2, 2.5, 10], [6, .6, .2]); b('#6f7cff', 4, [0, 4, -10], [12, 2, .2]); b('#20223a', 1, [0, -3, 0], [30, .2, 30]); }
  const g = new T.PMREMGenerator(gl), t = g.fromScene(s, .03).texture; g.dispose(); return t;
}
export function makePost(gl) {
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; sc.add(quad);
  const pass = (fs, u) => new T.ShaderMaterial({ vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), depthTest: false, depthWrite: false, toneMapped: false });
  const bright = pass('uniform sampler2D t;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(10.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.85,1.7,l),1.);}', { t: null }), blur = pass('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0.);float w=0.;for(float i=-6.;i<=6.;i++){float k=exp(-i*i/14.);c+=texture2D(t,u+d*i).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}', { t: null, d: new T.Vector2() });
  const fin = pass('uniform sampler2D t,b;uniform float glow,ex;vec3 a(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec3 c=a(texture2D(t,u).rgb*ex);c=1.-(1.-c)*(1.-a(texture2D(b,u).rgb*glow));c=mix(vec3(dot(c,vec3(.3,.55,.15))),c,1.12);float v=length((u-.5)*vec2(1.1,1.));c*=1.-smoothstep(.45,.95,v)*.45;gl_FragColor=vec4(mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)),1.);}', { t: null, b: null, glow: .4, ex: .85 });
  let A, B, C, w = 0, h = 0; const draw = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(sc, cam); }, sz = new T.Vector2();
  return (scene, camera, look) => {
    gl.getDrawingBufferSize(sz); if (sz.x !== w || sz.y !== h) { w = sz.x; h = sz.y; for (const r of [A, B, C]) r?.dispose(); A = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 }); const o = { type: T.HalfFloatType, depthBuffer: false }; B = new T.WebGLRenderTarget(Math.max(1, w >> 2), Math.max(1, h >> 2), o); C = B.clone(); }
    gl.setRenderTarget(A); gl.render(scene, camera); const calls = { ...gl.info.render }; bright.uniforms.t.value = A.texture; draw(bright, B);
    for (const r of [1, 2.2, 4]) { blur.uniforms.t.value = B.texture; blur.uniforms.d.value.set(r / B.width, 0); draw(blur, C); blur.uniforms.t.value = C.texture; blur.uniforms.d.value.set(0, r / B.height); draw(blur, B); }
    fin.uniforms.t.value = A.texture; fin.uniforms.b.value = B.texture; fin.uniforms.glow.value = look.bloom; fin.uniforms.ex.value = look.exposure; draw(fin, null); return calls;
  };
}
