# Scrap Circuit: plan from MVP to version 1

## The game in one paragraph

You are a kart builder on an island. You assemble an engine from separate parts, build a kart around it, decide where everything sits, and race. Winning pays cash and parts, and those let you build things you could not build before. In version 1 the island is shared online: the karts you race against, buy from and lose to were designed by other people.

## Rules every feature has to pass

1. **Building has a purpose.** Every part changes how the kart drives, and every track asks for something different.
2. **Builds are truly open-ended.** You never type in a number. Everything is made of small parts with grades, you join them up, and you choose where each assembly goes. The shop sells parts, never finished engines.
3. **No single best kart.** Each strength costs something: weight, heat, wear, money or grip elsewhere.
4. **You can see and hear your design.** The model, dyno and engine note all come from the same numbers as the physics.
5. **Failure is funny and cheap.** Engines blow up. You can always get going again for free.
6. **Same rules for everyone.** AI rivals and online players use the same physics you do.

## The loop

Design, build, race, earn, learn what held you back, design again. In the MVP a race takes one to four minutes, so that loop is short.

---

## Stage 0: the MVP (built, version 0.1)

| Area | What is in it |
| --- | --- |
| Engine design | 1 to 12 cylinders; inline, V, flat or radial; bore, stroke, compression, redline, flywheel, block and internals; valves, cam, throttle, intake, exhaust, turbo, mixture, spark timing; 3 fuels |
| Kart design | Gearbox, differential, driven wheels, radiator, frame, wheelbase, track, engine position, ride height, springs, brakes, wings, tyre size and 4 compounds, bodywork and colours |
| Feedback | Live dyno, performance figures against your installed kart, stress bars that name the weakest part |
| Driving | 120 steps a second, weight transfer, wheelspin, four ground types, jumps, heat, wear, crash damage |
| World | 2.5 km island: city, plains, forest, desert, mountain. Scrap to collect, traffic, road signs |
| Racing | 5 events in 3 classes against 4 AI rivals |
| Economy | Prize money, 15 workshop tools, 3 materials, trade-in on old parts, repairs |
| Sharing | Save blueprints; copy a share code and send it to a friend |
| Looks | 3 complete themes, switchable at any time |
| Platforms | Windows, Mac (Apple Silicon and Intel), and a browser version |

**Not in the MVP:** online play, player market, crews, engine teardown, weather. These are the stages below.

### What to test first

- Is the starter kart fun in the first five minutes, or too slow?
- After losing a race, do you know what to change?
- Do two very different engines feel and sound different?
- Is steering too twitchy or too heavy?

---

## Graphics rebuild (built, version 0.2)

Karts, engines, city and scenery remade from Blender parts, with reflections, glow and wet roads.

## Stage 1: make building deeper (versions 0.3 and 0.4)

Version 0.3 added two-stroke, rotary, electric and hybrid engines, a free test track, race reports and decals. It still built karts by changing numbers.

### 0.4: karts made of parts (built)

There are no sliders. You assemble everything from separate parts and choose where it goes.

| Feature | Detail |
| --- | --- |
| Assemblies | Engine, intake, exhaust, turbo, intercooler, radiator, electric motor, battery, gearbox, frame, suspension, wheels, brakes, seat, bodywork, ballast |
| Parts | 188 parts for 61 kinds of slot. A piston engine takes 10 parts, a rotary takes 8 others |
| Grades | Scrap, Stock, Sport, Race, Works. Better grades are stronger, lighter or flow better. Race results open them |
| How well it is made | Two parts of the same grade can differ a little, so finds and home-made parts are worth comparing |
| Layout | Place each assembly on the frame. Position sets the balance front to back and side to side, how easily it turns, how much air the coolers get, and turbo lag |
| Getting parts | Buy them, make them from metal, improve them a grade, or take one from the runner-up's kart when you win |
| Trying parts | Any part in an open grade can be fitted and test driven before paying |
| Rivals | Their karts use the same parts |

## Stage 2: online (versions 0.5 and 0.6)

This is the largest and riskiest stage, so it is split in two.

### 0.5: race with friends

The race server and the prediction code are written and tested (`server/`, `app/sim/netplay.js`). The lobby screens are not.

- Accounts (email or Steam), with cloud saves.
- Private lobbies by invite code, up to 8 players, any event and class.
- Class limits by power-to-weight, so new builders are not flattened.
- Rejoin after a dropped connection.

### 0.6: the shared island

- Up to 32 players on each copy of the island. Drive up to someone, challenge them, stake cash or a part.
- Ghosts: race a friend's best lap while they are offline.
- Leaderboards per event and class, with the winning design viewable if its owner allows it.
- Text chat with presets, mute, block and report.

### How it works

```
Game (Windows, Mac)  <-- WebSocket / UDP -->  Race server (Node, runs app/sim)
        |                                             |
        +------------ HTTPS ---------> Game API ------+
                                          |
                                       Postgres (accounts, garages, market, results)
```

- **The server decides.** Players send steering and pedals, never position or money. The server runs the same `app/sim` code, which is why it contains no browser code today.
- **Hiding delay.** Your kart moves instantly and is corrected by the server; others are drawn about 100 ms in the past.
- **Cheating.** Every design passes `cleanDesign` on the server and must match an owned build. Results come only from the server.
- **Money.** Every payment is a database transaction with a log, so nothing can be duplicated.
- **Hosting.** Game servers near players, started on demand. This has a running cost and needs an account in your name.

**Done when:** 8 players on three continents finish 20 races in a row with no desync, with 150 ms delay and 2% packet loss simulated.

## Stage 3: economy and community (version 0.7)

- **Player market:** list engines, parts and blueprints at a fixed price or auction. A maker's mark stays on everything you build.
- **Brands:** name, logo and a storefront showing races won with your engines.
- **Licences:** sell a blueprint per copy, or keep it secret and sell finished engines.
- **Crews:** shared garage and bank, builder, tuner and driver roles, crew-against-crew nights.
- **Keeping prices sane:** listing fees, repairs, entry fees and tool costs remove money; the server tracks how much enters and leaves each day.
- **No pay-to-win.** If anything is ever sold for real money, it is cosmetic.

## Stage 4: a bigger, livelier island (version 0.7)

- Real art pass on the chosen theme: shopfronts, props, street clutter, animated water, characters.
- Four new areas: harbour, quarry, frozen lake, abandoned speedway.
- Weather and day-night cycle that change grip and cooling, with a forecast so you can plan a build.
- More event types: drag, drift, endurance with pit stops, hauling, hill-climb time attack, scrap hunts and demolition.
- At least 25 events, plus a track editor for sharing player tracks.
- Discoveries: hidden scrapyards, rare engine blocks, jumps and landmarks.
- A story spine: ten rival builders, each with a signature engine idea you have to out-think.

## Stage 5: polish (version 0.9, open beta)

- Guided first build of about ten minutes, and an in-game engine handbook.
- Recorded and layered sound, plus music for each region.
- Full controller menus, key rebinding, steering wheels with force feedback.
- Accessibility: colour-blind palettes, text size, one-handed controls, steering help, reduced shake.
- Languages: English first, text separated so others can be added.
- Steady 60 frames a second at 1080p on a five-year-old laptop; 120 on a gaming PC.
- Crash reports, only with the player's permission.

## Stage 6: version 1.0

- Signed Windows installer, notarised Mac app, automatic updates.
- Store pages (Steam, itch.io), trailer, press kit.
- Load test at three times the expected launch crowd; tested backups; a rollback plan.
- Privacy policy, terms, and age rating, reviewed by someone qualified.

**Version 1 ships when:** no known crashes or lost saves; a new player wins a race within 30 minutes; at least six very different designs win Legend events in AI testing; online passes its Stage 2 test at launch scale.

---

## Technology

| Choice | Why | Trade-off |
| --- | --- | --- |
| JavaScript and Three.js | One codebase for Windows, Mac, browser and server; physics shared exactly | Less visual power than Unreal; fine for a stylised look |
| Electron for desktop | Dependable on both systems, with controller support | Downloads of 120 to 160 MB |
| Own kart physics | Every design number has a direct, testable effect | We maintain it ourselves |
| Node and Postgres online | Runs `app/sim` unchanged | Hot spots may need rewriting in Rust |

**Checkpoint after Stage 1:** if the art you want outgrows Three.js, that is the time to move the drawing to Godot. The simulation and its tests define the behaviour either way.

## How quality is kept

- Automated tests drive thousands of karts made of random parts and check for impossible numbers.
- AI races every event in every class on each change, which catches broken tracks and lopsided balance.
- A scripted player goes through the garage and a race in a real browser.
- **Balance search (Stage 1):** a program evolves designs to find the best kart per event. If one design wins everywhere, a rule needs fixing.
- Saves carry a version number, and old saves always load.

## Biggest risks

| Risk | Plan |
| --- | --- |
| Too many parts for newcomers | "Fill the gaps for me" and ready-made ideas now; a guided first build later |
| Players find one unbeatable design | Balance search, class limits, varied tracks |
| Online costs more than expected | Friend lobbies first; measure before opening the shared island |
| Cheating and duplicated money | Server decides everything, logged transactions |
| Too much scope | Each stage ends in a playable release, so the game is always shippable |
| Unsigned apps scare players | Get developer certificates before public testing |

## Decisions only you can make

1. **Theme and graphics: decided.** Midnight Run, in the Arcade gloss style: glossy paint, glowing lights and wet roads. New parts are modelled in Blender (see `art/`) to match. The other two themes stay as options.
2. **Tone of damage.** Comic breakdowns, or serious repair bills?
3. **Price.** Paid once, or free with cosmetics? This shapes the market.
4. **Accounts needed before release:** Apple Developer and Windows code signing (both paid), Steam, and server hosting.
