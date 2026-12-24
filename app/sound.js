// The engine note is synthesised from the real firing order, so no two designs sound alike.
let ac, out, src, gain, filt, tyreG, base = 3000, on = true;
export function startAudio() {
  if (ac) { ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  out = ac.createGain(); out.gain.value = on ? .5 : 0; const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
  filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.Q.value = .8; gain = ac.createGain(); gain.gain.value = 0; filt.connect(gain); gain.connect(out);
  const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), c = n.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1;
  const t = ac.createBufferSource(); t.buffer = n; t.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 1.4; tyreG = ac.createGain(); tyreG.gain.value = 0; t.connect(bp); bp.connect(tyreG); tyreG.connect(out); t.start();
}
export function setSound(v) { on = v; if (out) out.gain.setTargetAtTime(v ? .5 : 0, ac.currentTime, .05); }
export function setEngine(spec) {
  if (!ac) return; const e = spec.eng, d = spec.design, cycles = 6, cyc = ac.sampleRate * 120 / base, len = Math.round(cyc * cycles), buf = ac.createBuffer(1, len, ac.sampleRate), a = buf.getChannelData(0);
  const ring = 343 / (4 * (e.exhLen + 200) / 1000), body = 60 + 9000 / Math.sqrt(e.cc / d.cylinders + 20), hiss = d.boost > 0 ? .1 : .05;
  if (e.kind === 'electric') for (let i = 0; i < len; i++) { const p = i / cyc * 6.283; a[i] = Math.sin(p * 14) * .6 + Math.sin(p * 28) * .22 + Math.sin(p * 21) * .18; } // a clean whine
  else for (let c = 0; c < cycles; c++) e.angles.forEach((ang, i) => {
    const at = Math.round((c + ang / 720) * cyc), amp = .8 + Math.random() * .3 + (i % 2 ? .1 : 0), dur = Math.min(len, ac.sampleRate * .03) | 0;
    for (let k = 0; k < dur; k++) { const t = k / ac.sampleRate, env = Math.exp(-t * (150 + ring * .4)); a[(at + k) % len] += amp * env * (Math.sin(6.283 * ring * t) * .7 + Math.sin(6.283 * body * t) * .55 + (Math.random() * 2 - 1) * hiss * 3); }
  });
  let pk = 0; for (const v of a) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < len; i++) a[i] = Math.tanh(a[i] / pk * 2.2) * .7;
  if (src) try { src.stop(); } catch { /* already stopped */ }
  src = ac.createBufferSource(); src.buffer = buf; src.loop = true; src.connect(filt); src.start();
}
export function engineSound(rpm, gas, slide, alive = true) {
  if (!ac || !src) return; const t = ac.currentTime;
  src.playbackRate.setTargetAtTime(rpm / base, t, .02); filt.frequency.setTargetAtTime(500 + gas * 3800 + rpm * .35, t, .04);
  gain.gain.setTargetAtTime(alive ? .16 + gas * .4 : 0, t, .04); tyreG.gain.setTargetAtTime(slide * .22, t, .05);
}
export function quiet() { if (ac && gain) { gain.gain.setTargetAtTime(0, ac.currentTime, .08); tyreG.gain.setTargetAtTime(0, ac.currentTime, .08); } }
export function blip(f = 660, dur = .12, type = 'square', vol = .12) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + dur); o.connect(g); g.connect(out); o.start(); o.stop(ac.currentTime + dur); }
export function thud(v) { blip(90, .18, 'triangle', Math.min(.6, v * .06)); }
