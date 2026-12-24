# Scrap Circuit

Open-world kart racing where you engineer every part. [PLAN.md](PLAN.md) has the full road to version 1.

## Run it

```bash
npm install
```

```bash
npm start
```

## Test and package

`npm test` checks the physics and races every track with AI drivers. `node test/shots.mjs shots` plays the game in a browser and saves pictures (needs Playwright). `npm run build` writes Windows and Mac zips to `dist/`; on Linux, set `RCODESIGN` to the path of [rcodesign](https://github.com/indygreg/apple-platform-rs) so the Mac apps are signed.

## Where things are

| Folder | What it holds |
| --- | --- |
| `app/sim/` | Engine, kart, driving, terrain and race rules. No browser code, so a server can run it too |
| `app/` | Drawing, sound, menus and the main loop |
| `desktop/` | The Windows and Mac app window |
| `test/` | Automated checks |
