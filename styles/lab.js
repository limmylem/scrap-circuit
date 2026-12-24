// Renders the chosen style: scene, optional glow and blur, then a finishing pass.
import * as T from './vendor/three.module.js';
import { buildKart } from './kart.js';
import { LOOKS, palette, clayTime } from './looks.js';
const $ = id => document.getElementById(id), C = c => new T.Color(c);
const canvas = $('view'), gl = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
gl.shadowMap.enabled = true; gl.autoClear = true; gl.toneMapping = T.NoToneMapping;
const cam = new T.PerspectiveCamera(30, 1, .2, 200), LEN = 96;

// Reflections for glossy styles: a dark studio with pink, teal and white light strips.
const envMap = (() => { const s = new T.Scene(), b = (c, k, p, z) => { const m = new T.Mesh(new T.BoxGeometry(...z), new T.MeshBasicMaterial({ color: C(c).multiplyScalar(k) })); m.position.set(...p); s.add(m); }; s.background = C('#0b0d22'); b('#ffffff', 9, [0, 9, 1], [7, .2, 3]); b('#ff4f8b', 8, [-9, 2.5, -2], [.2, 3, 9]); b('#46e6d0', 7, [9, 2, 1], [.2, 2.4, 9]); b('#ffd9a0', 6, [2, 2.5, 10], [6, .6, .2]); b('#6f7cff', 4, [0, 4, -10], [12, 2, .2]); b('#20223a', 1, [0, -3, 0], [30, .2, 30]); const g = new T.PMREMGenerator(gl), t = g.fromScene(s, .02).texture; return t; })();

function voxelise(src, size) { // turn meshes into cubes by sampling their surfaces
  const out = new T.Group(), wheels = [], cube = new T.BoxGeometry(size * .97, size * .97, size * .97); src.updateMatrixWorld(true);
  const make = (root, meshes) => { const inv = root.matrixWorld.clone().invert(), cells = new Map(), a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), p = new T.Vector3(), M = new T.Matrix4();
    for (const m of meshes) { M.multiplyMatrices(inv, m.matrixWorld); const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count, pr = { accent: 2, lightF: 9, lightR: 9, gold: 3, visor: 6, trim: 5, number: 7, rubber: 0, paint: 1 }[m.userData.role] ?? 1;
      for (let t = 0; t < n; t += 3) { const g = (v, k) => v.fromBufferAttribute(P, I ? I.getX(t + k) : t + k).applyMatrix4(M); g(a, 0); g(b, 1); g(c, 2); const k = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / size * 1.6)) || 1;
        for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k; p.set(0, 0, 0).addScaledVector(a, 1 - u - v).addScaledVector(b, u).addScaledVector(c, v); const x = Math.floor(p.x / size), y = Math.floor(p.y / size), z = Math.floor(p.z / size), key = x + ',' + y + ',' + z, o = cells.get(key); if (!o || o[3] < pr) cells.set(key, [x, y, z, pr, m.userData.role]); } } }
    const L = [...cells.values()], g = new T.Group(); for (const lit of [0, 1]) { const S = L.filter(c => (c[4] === 'lightF' || c[4] === 'lightR') == lit); if (!S.length) continue; const im = new T.InstancedMesh(cube, lit ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({ roughness: .8 }), S.length); S.forEach((c, i) => { im.setMatrixAt(i, M.makeTranslation((c[0] + .5) * size, (c[1] + .5) * size, (c[2] + .5) * size)); im.setColorAt(i, C(c[4] === 'number' ? '#fff6ea' : palette[c[4]]).multiplyScalar(lit ? 3 : .88 + ((c[0] * 7 + c[1] * 13 + c[2] * 5) & 7) * .025)); }); im.castShadow = im.receiveShadow = !lit; im.frustumCulled = false; g.add(im); } return g; };
  const body = [], per = new Map(src.userData.wheels.map(w => [w, []])); src.traverse(m => { if (!m.isMesh) return; let p = m; while (p && !per.has(p)) p = p.parent; (p ? per.get(p) : body).push(m); });
  out.add(make(src, body)); for (const [w, ms] of per) { const h = new T.Group(); h.applyMatrix4(w.parent.matrixWorld); const v = make(w, ms); v.userData = w.userData; h.add(v); out.add(h); wheels.push(v); }
  out.userData = { wheels }; return out;
}

// Glowing tubes along every edge: browsers cannot draw thick lines on their own.
const rodG = new T.BoxGeometry(1, 1, 1); function rods(edges, w, color) { const p = edges.attributes.position, n = p.count / 2, im = new T.InstancedMesh(rodG, new T.MeshBasicMaterial({ color }), n), a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), M = new T.Matrix4(), z = new T.Vector3(0, 0, 1); for (let i = 0; i < n; i++) { a.fromBufferAttribute(p, i * 2); b.fromBufferAttribute(p, i * 2 + 1); const l = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(.5); q.setFromUnitVectors(z, b.sub(a).normalize()); im.setMatrixAt(i, M.compose(mid, q, new T.Vector3(w, w, l + w))); } im.frustumCulled = false; return im; }
const cache = new Map();
function build(L) { // one ready-made scene per style
  const s = new T.Scene(), spin = [], shake = [], scroll = [], solid = new T.Group(); s.add(solid);
  let kart = buildKart(L.q); const mats = {}, get = r => mats[r] ||= L.mat(r);
  if (L.big) { for (const w of kart.userData.wheels) w.parent.scale.set(L.big, 1, L.big); for (const w of kart.userData.wheels) w.parent.position.y *= L.big; const h = kart.userData.head; h.scale.setScalar(1 + (L.big - 1) * 2); h.position.y += (L.big - 1) * .35; }
  if (L.voxel) kart = voxelise(kart, L.voxel); else kart.traverse(m => { if (m.isMesh) { m.material = get(m.userData.role); m.castShadow = m.receiveShadow = !L.neon; } });
  if (L.neon) { const add = []; kart.traverse(m => { if (m.isMesh) add.push(m); }); const col = { paint: '#ff2f7a', accent: '#2ff5d2', metal: '#6f8cff', rim: '#ffffff', rubber: '#ff2f7a', gold: '#ffc23d', engine: '#ffc23d', pipe: '#ff8a3d', suit: '#7a6bff', helmet: '#ffffff', seat: '#4a4fd0', dark: '#3a4fd8', trim: '#ffffff', visor: '#2ff5d2', number: '#ffffff' }; for (const m of add) if (col[m.userData.role] && !(m.userData.role === 'rubber' && m.geometry.type === 'BoxGeometry')) m.add(rods(new T.EdgesGeometry(m.geometry, 22), .0075 / m.scale.x, C(col[m.userData.role]).multiplyScalar(1.7))); }
  solid.add(kart);
  // The street: kerbs, lamp posts and buildings that scroll past.
  const strip = new T.Group(); solid.add(strip); scroll.push(strip); const wallG = new T.BoxGeometry(1, 1, 1), kerbA = L.neon ? new T.MeshBasicMaterial({ color: C('#ff2f7a').multiplyScalar(.55) }) : L.flat ? new T.MeshLambertMaterial({ color: '#ff2f62' }) : new T.MeshStandardMaterial({ color: '#ff2f62', roughness: .7 }), kerbB = kerbA.clone(); kerbB.color.set(L.neon ? '#0a0b1e' : '#f4f1ff'); const post = kerbA.clone(); post.color.set(L.neon ? '#2a2f80' : '#4d5276'); const bulb = new T.MeshBasicMaterial({ color: C('#ffd79a').multiplyScalar(L.flat ? 1.1 : 3) });
  let r = 7; const R = () => (r = r * 16807 % 2147483647) / 2147483647, walls = [0, 1, 2].map(L.wall);
  for (const rep of [0, 1]) { r = 7; for (const side of [-1, 1]) { let z = 0, i = side > 0 ? 1 : 0; while (z < LEN - 4) { const w = Math.min(6 + R() * 5, LEN - z), h = 7 + R() * 17, m = new T.Mesh(wallG.clone(), walls[i++ % 3]); const uv = m.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) { const top = k >= 8 && k < 16; uv.setXY(k, top ? .02 : uv.getX(k) * Math.round(w / 4.5), top ? .02 : uv.getY(k) * Math.round(h / 8) + .0); } m.scale.set(6, h, w - .5); m.position.set(side * 10.5, h / 2, z + w / 2 - rep * LEN); strip.add(m); if (L.neon) { const e = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: C(['#4c5cff', '#b43cff', '#20c8c0'][i % 3]).multiplyScalar(.8) })); m.add(e); for (let y = 2; y < h; y += 2) { const g = new T.BufferGeometry().setFromPoints([new T.Vector3(-side * .502, y / h - .5, -.42), new T.Vector3(-side * .502, y / h - .5, .42)]); m.add(new T.Line(g, new T.LineBasicMaterial({ color: '#2a2f7a' }))); } } z += w; }
      for (let k = 0; k < LEN; k += 2) { const m = new T.Mesh(wallG, (k / 2) % 2 ? kerbA : kerbB); m.scale.set(.35, .12, 1.96); m.position.set(side * 4.2, .06, k + 1 - rep * LEN); m.receiveShadow = true; strip.add(m); }
      for (let k = 6; k < LEN; k += 24) { const p = new T.Mesh(wallG, post); p.scale.set(.12, 5, .12); p.position.set(side * 5, 2.5, k - rep * LEN); const a = new T.Mesh(wallG, post); a.scale.set(1.3, .1, .12); a.position.set(side * 4.45, 5, k - rep * LEN); const b = new T.Mesh(wallG, bulb); b.scale.set(.6, .07, .2); b.position.set(side * 4.1, 4.93, k - rep * LEN); strip.add(p, a, b); } } }
  const road = new T.Mesh(new T.PlaneGeometry(60, 260).rotateX(-Math.PI / 2), L.road()); road.receiveShadow = true; s.add(road); if (L.neon) { const g = []; for (let x = -30; x <= 30; x++) g.push(x, .004, -130, x, .004, 130); const a = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(g, 3)), new T.LineBasicMaterial({ color: '#3a2f9a' })); const h = []; for (let z = -LEN; z <= LEN; z++) h.push(-30, .004, z, 30, .004, z); const b = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(h, 3)), a.material); s.add(a, b); scroll.push(b); }
  const dash = new T.Group(), dm = new T.MeshBasicMaterial({ color: C('#d8dcf5').multiplyScalar(L.neon ? .9 : L.id === 'photoreal' ? .28 : .62) }); for (let z = -LEN; z < LEN; z += 6) for (const x of [-1.75, 1.75]) { const m = new T.Mesh(wallG, dm); m.scale.set(.14, .01, 3); m.position.set(x, .006, z); dash.add(m); } s.add(dash); scroll.push(dash);
  if (L.mirror) { const m = solid.clone(true); m.scale.y = -1; m.traverse(o => { o.castShadow = o.receiveShadow = false; }); s.add(m); const ws = []; m.traverse(o => { if (o.userData.r && o.userData.s) ws.push(o); }); spin.push(...ws); scroll.push(m.children[1]); }
  spin.push(...kart.userData.wheels); shake.push(kart);
  // Sky, light and fog.
  const sky = new T.Mesh(new T.SphereGeometry(150, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: C(L.sky[0]) }, b: { value: C(L.sky[1]) } }, vertexShader: 'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float h;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.02,.4,h)),1.);}' })); sky.userData.sky = 1; s.add(sky); s.fog = new T.Fog(L.sky[1], 14, 62);
  if (L.key) { const k = new T.DirectionalLight('#ffe2c4', L.key); k.position.set(3.2, 6, 4); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); Object.assign(k.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: 1, far: 14 }); k.shadow.radius = 5; k.shadow.bias = -.0004; k.shadow.normalBias = .012; s.add(k, new T.HemisphereLight('#98a4ff', '#5a3a68', L.fill * 1.6)); const a = new T.DirectionalLight('#ff5fa2', L.key * (L.side || .45)); a.position.set(-5, 2.4, -3); const b = new T.DirectionalLight('#4fe8d8', L.key * (L.side || .45) * .7); b.position.set(4, 1.5, -5); s.add(a, b); }
  if (L.glow) { for (const x of [-.45, .45]) { const p = new T.PointLight('#35ffd9', L.glow * .5, 3.2, 1.6); p.position.set(x, .07, 0); s.add(p); } }
  if (L.env) { s.environment = envMap; s.environmentIntensity = L.env; }
  return { s, spin, shake, scroll, kart };
}

// ---- Finishing pass ----
const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (fs, un) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false });
const bright = pass('varying vec2 u;uniform sampler2D t;void main(){vec3 c=min(texture2D(t,u).rgb,vec3(12.));float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,1.5,l),1.);}', { t: null });
const blur = pass('varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=vec3(0.);float w=0.;for(float i=-6.;i<=6.;i++){float k=exp(-i*i/14.);c+=texture2D(t,u+d*i).rgb*k;w+=k;}gl_FragColor=vec4(c/w,1.);}', { t: null, d: new T.Vector2() });
const fin = pass(`varying vec2 u;uniform sampler2D t,n,z,b;uniform vec2 px;uniform float glow,dof,time,seed;uniform int mode;uniform bool flat_;
float dep(vec2 p){float d=texture2D(z,p).r;return .2*200./(200.-d*199.8);}
vec3 aces(vec3 x){x*=.82;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
float hsh(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 look(vec2 p){vec3 c=texture2D(t,p).rgb;return flat_?clamp(c,0.,1.):aces(c);}
float edge(vec2 p,float w){vec2 o=px*w;vec3 a=texture2D(n,p).rgb;float d=dep(p),e=0.,f=0.;for(int i=0;i<4;i++){vec2 q=p+(i==0?vec2(o.x,0.):i==1?vec2(-o.x,0.):i==2?vec2(0.,o.y):vec2(0.,-o.y));e=max(e,length(texture2D(n,q).rgb-a));f=max(f,(dep(q)-d)/d);}return max(smoothstep(.45,.75,e)*step(d,16.),smoothstep(.03,.06,f));}
float bay(vec2 p){ivec2 i=ivec2(mod(p,4.));int k=i.x+i.y*4;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[k])+.5)/16.-.5;}
void main(){vec3 c=look(u);vec2 s=u/px;
 if(dof>0.){float f=smoothstep(6.5,20.,dep(u))*dof;if(f>.01){vec3 a=vec3(0.);float w=0.;for(int i=0;i<28;i++){float r=sqrt((float(i)+.5)/28.),g=float(i)*2.4;vec2 q=u+vec2(cos(g),sin(g))*r*f*.012*vec2(px.x/px.y,1.);float k=smoothstep(5.,8.,dep(q))+.001;vec3 h=min(texture2D(t,q).rgb,vec3(5.));a+=h*k;w+=k;}c=aces(a/w);}}
 if(mode==1){float l=dot(c,vec3(.3,.55,.15));vec2 q=mat2(.707,-.707,.707,.707)*s/(7./900./px.y);float d=length(fract(q)-.5);float k=smoothstep(.24,.02,l)*.62;c=mix(c,c*.35,smoothstep(k+.08,k-.02,d)*step(.02,k));c=mix(c,vec3(.03,.02,.07),edge(u,1.6/900./px.y));}
 if(mode==4){float R=5.;vec3 best=c;float mv=1e9;float a=(hsh(floor(s/60.))-.5)*.5;mat2 rt=mat2(cos(a),-sin(a),sin(a),cos(a));vec2 k0=1.9/900./px.y*px;for(int q=0;q<4;q++){vec3 m=vec3(0.),v=vec3(0.);vec2 g=vec2(q==0||q==2?-1.:1.,q<2?-1.:1.);for(float i=0.;i<=R;i++)for(float j=0.;j<=R;j++){vec3 h=look(u+rt*(vec2(i,j)*g)*k0);m+=h;v+=h*h;}m/=36.;v=abs(v/36.-m*m);float w=v.r+v.g+v.b;if(w<mv){mv=w;best=m;}}c=best;float w=sin(s.x*.9+sin(s.y*.35)*2.)*sin(s.y*.9);c*=1.+w*.035;c=mix(vec3(dot(c,vec3(.33))),c,1.22);}
 if(!flat_)c=1.-(1.-c)*(1.-aces(texture2D(b,u).rgb*glow));else c+=texture2D(b,u).rgb*glow;
 vec3 o=enc(c);
 if(mode==2){float e=edge(u,1.);o=floor(o*vec3(6.,6.,5.)+.5+bay(s)*.55)/vec3(6.,6.,5.);o=mix(o,vec3(.06,.05,.16),e);}
 if(mode==3){o=floor(o*31.+.5+bay(s)*1.6)/31.;}
 if(mode==0||mode==4){float v=length((u-.5)*vec2(1.1,1.));o*=1.-smoothstep(.45,.95,v)*.55;}
 if(mode==0)o+=(hsh(s+time)-.5)*.016;
 gl_FragColor=vec4(o,1.);}`, { t: null, n: null, z: null, b: null, px: new T.Vector2(), glow: 0, dof: 0, time: 0, seed: 0, mode: 0, flat_: false });
const nm = new T.MeshNormalMaterial(); let A, NR, B1, B2, W = 0, H = 0, key = '';
function targets(L) { const dpr = Math.min(devicePixelRatio || 1, 2), h = L.lines || Math.round(canvas.clientHeight * dpr), w = Math.round(h * canvas.clientWidth / canvas.clientHeight), k = `${w}x${h}${!!L.lines}`; if (k === key) return; key = k; W = w; H = h; for (const r of [A, NR, B1, B2]) r?.dispose();
  A = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: L.lines ? 0 : 4, depthTexture: new T.DepthTexture(w, h) }); if (L.lines) A.texture.magFilter = A.texture.minFilter = T.NearestFilter; NR = new T.WebGLRenderTarget(w, h, L.lines ? { magFilter: T.NearestFilter, minFilter: T.NearestFilter } : {}); const q = { type: T.HalfFloatType, depthBuffer: false }; B1 = new T.WebGLRenderTarget(w >> 2, h >> 2, q); B2 = B1.clone(); gl.setPixelRatio(1); gl.setSize(w, h, false); canvas.style.imageRendering = L.lines ? 'pixelated' : 'auto'; }
const draw = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(qs, qc); };
let cur = 0, az = .62, el = .2, dist = 5.1, drag = null, travel = 0, clock = 0, tick = -1, idle = 9, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
function render(dt) {
  const L = LOOKS[cur]; if (!cache.has(L.id)) cache.set(L.id, build(L)); const S = cache.get(L.id); targets(L); if (!still) { travel += dt * 7; clock += dt; } idle += dt;
  let t = clock, tr = travel; if (L.fps) { const f = Math.floor(clock * L.fps); t = f / L.fps; tr = t * 7; clayTime.value = f % 5; }
  for (const w of S.spin) w.rotation.y = -w.userData.s * tr / w.userData.r; for (const g of S.scroll) g.position.z = -(tr % (g.children.length && g === S.scroll[1] && L.neon ? 1 : g.type === 'Group' && g.children.length < 40 ? 6 : LEN)) ;
  for (const k of S.shake) { k.position.y = Math.sin(t * 23) * .0025 + Math.sin(t * 3.1) * .004; k.rotation.z = Math.sin(t * 2.3) * .006; }
  const sway = !still && idle > 2 ? Math.sin(clock * .25) * .35 : 0, a = az + sway * Math.min(1, (idle - 2) / 3), d = dist * Math.max(1, 1.5 / (canvas.clientWidth / canvas.clientHeight)); cam.aspect = W / H; cam.position.set(Math.sin(a) * Math.cos(el) * d, .5 + Math.sin(el) * d, Math.cos(a) * Math.cos(el) * d); cam.lookAt(0, .5, 0); cam.updateProjectionMatrix();
  gl.setRenderTarget(A); gl.render(S.s, cam);
  if (L.normals) { S.s.overrideMaterial = nm; const sky = S.s.children.find(o => o.userData.sky); sky.visible = false; gl.setRenderTarget(NR); gl.render(S.s, cam); sky.visible = true; S.s.overrideMaterial = null; }
  if (L.bloom) { bright.uniforms.t.value = A.texture; draw(bright, B1); for (const r of [1, 2.2, 4]) { blur.uniforms.t.value = B1.texture; blur.uniforms.d.value.set(r / (W >> 2), 0); draw(blur, B2); blur.uniforms.t.value = B2.texture; blur.uniforms.d.value.set(0, r / (H >> 2)); draw(blur, B1); } }
  const U = fin.uniforms; U.t.value = A.texture; U.n.value = NR.texture; U.z.value = A.depthTexture; U.b.value = B1.texture; U.px.value.set(1 / W, 1 / H); U.glow.value = L.bloom || 0; U.dof.value = L.dof || 0; U.time.value = still ? 0 : clock % 10; U.mode.value = L.mode || 0; U.flat_.value = !!L.flat; draw(fin, null);
}

// ---- Page ----
const cards = [...document.querySelectorAll('#all a')];
function pick(i, move) { cur = (i + LOOKS.length) % LOOKS.length; const L = LOOKS[cur]; $('name').textContent = `${cur + 1}. ${L.name}`; $('say').textContent = L.say; $('like').textContent = L.like; $('good').textContent = L.good; $('cost').textContent = L.cost; cards.forEach((c, k) => c.setAttribute('aria-current', k === cur)); if (move) { history.replaceState(null, '', '#' + L.id); scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); } }
cards.forEach((c, i) => c.addEventListener('click', e => { e.preventDefault(); pick(i, 1); })); $('prev').onclick = () => pick(cur - 1); $('next').onclick = () => pick(cur + 1);
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') pick(cur - 1); if (e.key === 'ArrowRight') pick(cur + 1); });
const fromHash = () => { const i = LOOKS.findIndex(l => '#' + l.id === location.hash); if (i >= 0) pick(i); }; addEventListener('hashchange', fromHash); pick(1); fromHash();
canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); az += !still && idle > 2 ? Math.sin(clock * .25) * .35 * Math.min(1, (idle - 2) / 3) : 0; idle = 0; });
canvas.addEventListener('pointermove', e => { if (!drag) return; az -= (e.clientX - drag[0]) * .008; el = Math.min(1.1, Math.max(.02, el + (e.clientY - drag[1]) * .005)); drag = [e.clientX, e.clientY]; idle = 0; }); canvas.addEventListener('pointerup', () => { drag = null; }); canvas.addEventListener('pointercancel', () => { drag = null; });
let last = performance.now(), auto = true, seen = true; new IntersectionObserver(e => { seen = e[0].isIntersecting; }).observe(canvas);
(function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (auto && seen && !document.hidden) render(dt); })(last);
if (location.hash === '#shoot') window.lab = { n: LOOKS.length, id: i => LOOKS[i].id, shoot(i, a = .62) { auto = false; still = false; cur = i; az = a; idle = 0; clock = 1.3; travel = 4; render(0); gl.getContext().finish(); return canvas.toDataURL('image/png'); } };
