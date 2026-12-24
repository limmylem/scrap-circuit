// Packages the game for Windows and Mac. Usage: npm run build [-- win32-x64 darwin-arm64 darwin-x64]
import { packager } from '@electron/packager'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['win32-x64', 'darwin-arm64', 'darwin-x64'], pkg = JSON.parse(fs.readFileSync('package.json')), names = { 'win32-x64': 'Windows', 'darwin-arm64': 'Mac-AppleSilicon', 'darwin-x64': 'Mac-Intel' };
fs.mkdirSync('dist', { recursive: true });
for (const t of targets) {
  const [platform, arch] = t.split('-');
  const [dir] = await packager({ dir: '.', out: 'dist', overwrite: true, platform, arch, name: 'Scrap Circuit', executableName: 'Scrap Circuit', asar: true, prune: true, appBundleId: 'game.scrapcircuit.app', appVersion: pkg.version, icon: platform === 'win32' ? 'desktop/icon.ico' : 'desktop/icon.icns', ignore: [/^\/(dist|art|test|scripts|shots|styles|\.git|\.gitignore|PLAN\.md|README\.md)($|\/)/] });
  // Unsigned Apple Silicon apps are refused outright, so give the bundle an ad-hoc signature.
  if (platform === 'darwin') { const app = path.join(dir, 'Scrap Circuit.app'); if (process.platform === 'darwin') execFileSync('codesign', ['--force', '--deep', '--sign', '-', app]); else if (process.env.RCODESIGN) execFileSync(process.env.RCODESIGN, ['sign', app], { stdio: 'ignore' }); else console.warn('Set RCODESIGN to sign Mac builds from Linux.'); }
  const zip = path.resolve('dist', `ScrapCircuit-${pkg.version}-${names[t] || t}.zip`); fs.rmSync(zip, { force: true });
  if (process.platform === 'win32') execFileSync('tar', ['-a', '-cf', zip, '-C', 'dist', path.basename(dir)]); else execFileSync('zip', ['-qry6', zip, platform === 'darwin' ? 'Scrap Circuit.app' : path.basename(dir)], { cwd: platform === 'darwin' ? dir : 'dist' });
  console.log(zip, (fs.statSync(zip).size / 1e6).toFixed(0) + ' MB');
}
