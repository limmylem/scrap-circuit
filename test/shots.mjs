// Plays the real game in a browser and takes pictures. Run: node test/shots.mjs <folder> [play|looks] (no second word runs both halves)
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
let chromium; try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = createRequire('/')('playwright')); }
const root = path.resolve('app'), out = process.argv[2] || 'shots', half = process.argv[3]; fs.mkdirSync(out, { recursive: true });
const mime = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const srv = http.createServer((q, r) => { const f = path.join(root, q.url.split('?')[0]); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': mime[path.extname(f)] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0);
const url = `http://localhost:${srv.address().port}/index.html#debug`, b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 1280, height: 760 } }), errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); });
const BUDGET = 1.5e6, shot = async n => { const d = await p.evaluate(() => window.lastDraw && [lastDraw.calls, lastDraw.triangles]); if (d) { console.log(`${n}: ${d[0]} draw calls, ${(d[1] / 1e3).toFixed(0)}k triangles`); if (d[1] > BUDGET) { console.log('OVER BUDGET'); process.exitCode = 1; } } return p.screenshot({ path: `${out}/${n}.png`, timeout: 90000 }); }, sleep = t => p.waitForTimeout(t);
await p.goto(url); for (let i = 0; !(await p.evaluate(() => !!window.game)); i++) { if (errs.some(e => !e.includes('GPU stall')) || i > 300) { console.log('did not load:', errs); process.exit(1); } await sleep(300); } if (half !== 'looks') {
await sleep(2500); await shot('1-title');
await p.click('#play'); await sleep(800); await shot('2-welcome'); await p.click('[data-a=close]'); await sleep(1200); await shot('3-garage');
await p.click('[data-tab=breathing]'); await p.fill('#n-throttle', '34'); await p.press('#n-throttle', 'Tab'); await sleep(700); console.log('quote:', await p.innerText('#quote')); await p.click('#build'); await sleep(500); console.log('after build:', await p.innerText('#quote'), await p.evaluate(() => [game.save.cash, game.save.built.throttle]));
await p.click('[data-tab=prints]'); await p.click('[data-idea="3"]'); await sleep(1500); await shot('4-v8'); await p.click('#revert');
await p.click('#leave'); await sleep(1500); await p.keyboard.down('KeyW'); await sleep(5000); await shot('5-drive'); console.log('speed', await p.evaluate(() => game.me.u.toFixed(1))); await p.keyboard.up('KeyW');
await p.keyboard.press('KeyM'); await sleep(500); await shot('6-races'); await p.click('[data-race=city][data-t="0"]'); await sleep(1500); await shot('7-grid');
// Finish a race fast: let the AI drive the player's kart outside of real time.
const auto = ev => p.evaluate(e => { game.startRace(e, 0); const r = game.race; let n = 0; while (!r.me.done && n++ < 60000) { game.tick(r.countdown > 0 ? { throttle: 0, brake: 0, steer: 0 } : { ...r.drive(r.me, 1 / 120) }); } return [r.me.place, r.time.toFixed(1), r.me.s.health.toFixed(2)]; }, ev);
const before = await p.evaluate(() => game.save.cash); console.log('race result', await auto('city')); await p.waitForFunction(c => game.save.cash > c, before, { timeout: 60000 }); await sleep(1500); await shot('8-result'); console.log('cash', before, '->', await p.evaluate(() => game.save.cash));
}
if (half !== 'play') { if (half) await p.click('#play'), await p.click('[data-a=close]').catch(() => {});
for (const [look, ev, n] of [['midnight', 'city', 300], ['toybox', 'desert', 300], ['scrapyard', 'climb', 240], ['scrapyard', 'forest', 200], ['midnight', 'ring', 400]]) { await p.evaluate(([l, e, c]) => { game.setLook(l); game.startRace(e, 0); const r = game.race; r.me.skill = .8; for (let i = 0; i < 420 + c * 4; i++) game.tick(r.countdown > 0 ? { throttle: 0, brake: 0, steer: 0 } : { ...r.drive(r.me, 1 / 120) }); game.snapCam(); }, [look, ev, n]); await sleep(1500); await shot(`9-${look}-${ev}`); }
}
await p.setViewportSize({ width: 390, height: 780 }); await p.evaluate(() => game.enterGarage()); await sleep(1200); await shot('10-phone');
console.log('draw calls', await p.evaluate(() => [lastDraw.calls, lastDraw.triangles])); console.log('errors:', [...new Set(errs)]); await b.close(); srv.close();
