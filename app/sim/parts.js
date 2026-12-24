// Every part you can own. A part is { id, t, q }: what it is, its grade (0-4) and how well this one was made (0-1).
// Nothing here is a setting. All a player can do is choose parts, join them up and decide where they go.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const GRADES = [{ name: 'Scrap', colour: '#b0744a' }, { name: 'Stock', colour: '#aeb8cc' }, { name: 'Sport', colour: '#35b6ff' }, { name: 'Race', colour: '#ffb02e' }, { name: 'Works', colour: '#c77bff' }];
export const COST = [.3, 1, 2.6, 6.5, 16], LIGHT = [1.18, 1, .86, .74, .62];
export const gradeOf = p => clamp(p.t + (p.q - .5) * .9, 0, 4.4);
export const lerp = (p, a) => { const g = clamp(gradeOf(p), 0, 4), i = Math.min(3, g | 0); return a[i] + (a[i + 1] - a[i]) * (g - i); }; // read a five-grade table

// slot: [name, what it does, which number its grade improves, that number for each grade, unit]
export const SLOTS = {
  block: ['Engine block', 'The heart of the engine. Decides how many cylinders it has and what kind it is.', 'Pressure it can hold', [16, 24, 30, 37, 46], 'bar'],
  crank: ['Crankshaft', 'A long throw gives torque. A short one can spin faster.', 'Balance', [.72, .84, .92, .97, 1], '%'],
  pistons: ['Pistons', 'Bigger pistons burn more fuel. Domed ones squeeze it harder, which risks knock.', 'Friction saved', [0, .04, .08, .12, .16], '%'],
  rods: ['Connecting rods', 'Weak rods limit how fast the pistons can move.', 'Safe piston speed', [13.5, 17.5, 21, 24.5, 29], 'm/s'],
  head: ['Cylinder head', 'More valves let the engine breathe at high rpm.', 'Airflow', [.86, 1, 1.07, 1.14, 1.22], '%'],
  cam: ['Camshaft', 'Moves the power down or up the rev range.', 'Valve lift', [.92, 1, 1.05, 1.1, 1.16], '%'],
  springs: ['Valve springs', 'Weak springs let the valves float at high rpm.', 'Holds to', [5200, 7000, 9200, 12000, 15500], 'rpm'],
  flywheel: ['Flywheel', 'Light revs up quickly. Heavy pulls away cleanly.', 'Weight saved', [0, .1, .2, .3, .42], '%'],
  bearings: ['Bearings and seals', 'Better ones lose less power and wear far more slowly.', 'Wear saved', [0, .2, .45, .7, 1], '%'],
  ecu: ['Engine computer', 'Sets the rev limit and times the spark.', 'Spark accuracy', [.1, .4, .65, .85, 1], '%'],
  head2: ['Two-stroke head', 'Seals and cools the top of each cylinder.', 'Airflow', [.88, 1, 1.06, 1.12, 1.18], '%'],
  reeds: ['Reed valves', 'Let fresh mixture in and stop it blowing back.', 'Seal', [.9, 1, 1.05, 1.1, 1.15], '%'],
  rotors: ['Rotors', 'The spinning triangles that do the work.', 'Friction saved', [0, .04, .08, .12, .16], '%'],
  shaft: ['Eccentric shaft', 'Turns the wobble of the rotors into spin.', 'Balance', [.72, .84, .92, .97, 1], '%'],
  seals: ['Apex seals', 'Rub along the housing. Weak ones limit rpm.', 'Safe seal speed', [13.5, 17.5, 21, 24.5, 29], 'm/s'],
  ports: ['Port plates', 'Where the ports open decides where the power is.', 'Airflow', [.86, 1, 1.07, 1.14, 1.22], '%'],
  filter: ['Air filter', 'Keeps grit out without choking the engine.', 'Airflow', [.93, .97, .985, 1, 1.015], '%'],
  throttle: ['Throttle body', 'Too small strangles the top end. Too big goes soft down low.', 'Smoothness', [.96, .985, 1, 1.01, 1.02], '%'],
  runners: ['Intake runners', 'Long pipes add torque low down. Short ones help at high rpm.', 'Smoothness', [.97, 1, 1.01, 1.02, 1.03], '%'],
  fuel: ['Fuel system', 'Meters the fuel. Alcohol fuels run cooler and resist knock.', 'Accuracy', [.6, .78, .9, .97, 1], '%'],
  header: ['Exhaust header', 'Narrow keeps gas moving at low rpm. Wide flows at high rpm.', 'Airflow', [.95, .98, 1, 1.012, 1.025], '%'],
  pipe: ['Exhaust pipe', 'Tuned like an organ pipe. Two-strokes need an expansion chamber.', 'Airflow', [.95, .98, 1, 1.012, 1.025], '%'],
  muffler: ['Silencer', 'Optional. Running without one is louder and a little freer.', 'Airflow', [.93, .96, .98, .99, 1], '%'],
  comp: ['Compressor wheel', 'Bigger wheels move more air but take longer to spin up.', 'Airflow', [.75, 1, 1.12, 1.25, 1.4], '%'],
  turbine: ['Turbine housing', 'Turns exhaust gas into spin.', 'Turbo lag', [1.5, 1.1, .85, .65, .48], '×'],
  gate: ['Wastegate', 'Opens at a set pressure, so it decides the boost.', 'Holds boost', [.82, .92, .97, 1, 1.04], '%'],
  cartridge: ['Bearing cartridge', 'The shaft and bearings in the middle of the turbo.', 'Turbo lag', [1.25, 1.05, .92, .8, .68], '×'],
  icCore: ['Intercooler core', 'Cools the boosted air. Cool air is denser and knocks less.', 'Cooling', [.72, .88, 1, 1.12, 1.25], '%'],
  icTanks: ['End tanks', 'Spread the air across the core.', 'Airflow', [.78, .9, 1, 1.06, 1.12], '%'],
  icHoses: ['Boost hoses', 'Carry air between the turbo, intercooler and engine.', 'Turbo lag', [1.6, 1.2, 1, .8, .6], '×'],
  radCore: ['Radiator core', 'Bigger cools better, and weighs more.', 'Cooling', [.75, 1, 1.12, 1.25, 1.4], '%'],
  radFan: ['Fan', 'Pulls air through when you are slow.', 'Air when slow', [.6, 1, 1.3, 1.6, 2], '%'],
  radPump: ['Water pump', 'Moves heat from the engine to the radiator.', 'Flow', [.8, 1, 1.1, 1.2, 1.3], '%'],
  housing: ['Motor case', 'Sets how big an electric motor you can build.', 'Heat it can shed', [.85, 1, 1.1, 1.22, 1.35], '%'],
  winding: ['Copper windings', 'Wound for torque or for speed.', 'Copper fill', [.8, .95, 1.05, 1.15, 1.28], '%'],
  magnets: ['Magnets', 'Stronger magnets make more power.', 'Power', [.7, 1, 1.22, 1.45, 1.75], '%'],
  mbear: ['Rotor bearings', 'Set how fast the motor can spin.', 'Holds to', [7500, 10000, 12500, 15000, 18000], 'rpm'],
  inverter: ['Inverter', 'Feeds the motor. It can only pass so much power.', 'Power', [.75, 1.05, 1.3, 1.55, 1.9], '%'],
  cells: ['Battery cells', 'More cells last longer and deliver more, but they are heavy.', 'Power per kWh', [22, 32, 42, 54, 68], 'kW'],
  bus: ['Bus bars', 'Join the cells together.', 'Power passed', [.85, 1, 1.06, 1.12, 1.18], '%'],
  gbox: ['Gearbox case', 'More gears keep the engine in its best rev range.', 'Weight saved', [0, .15, .28, .4, .5], '%'],
  gears: ['Gear set', 'Close gears suit peaky engines. Wide gears launch harder.', 'Power passed', [.83, .88, .905, .925, .945], '%'],
  sprocket: ['Final drive', 'Trades launch for top speed.', 'Power passed', [.97, .985, 1, 1.005, 1.01], '%'],
  clutch: ['Clutch', 'A better clutch changes gear faster.', 'Gear change', [.32, .22, .16, .11, .06], 's'],
  diff: ['Differential', 'Locked puts power down but pushes wide in corners.', 'Grip', [.98, 1, 1.01, 1.02, 1.03], '%'],
  chain: ['Drive layout', 'Which wheels get the power.', 'Weight saved', [0, .15, .28, .4, .5], '%'],
  rails: ['Frame rails', 'The backbone. Longer is steadier and has more room. Shorter turns quicker.', 'Stiffness', [.8, 1, 1.12, 1.25, 1.42], '%'],
  braces: ['Frame braces', 'Stop the frame bending, which keeps the tyres flat.', 'Stiffness', [.85, 1, 1.08, 1.16, 1.25], '%'],
  floor: ['Floor pan', 'Smooth floors slip through the air.', 'Drag saved', [0, .02, .035, .05, .065], ''],
  axles: ['Axles', 'Wide karts roll less. Narrow ones slip through gaps.', 'Weight saved', [0, .12, .24, .36, .46], '%'],
  coils: ['Springs', 'Low and stiff for tarmac. Tall and soft for rough ground.', 'Grip', [.98, 1, 1.01, 1.02, 1.03], '%'],
  dampers: ['Dampers', 'Keep the tyres pressed to the ground over bumps.', 'Grip', [.95, 1, 1.02, 1.04, 1.06], '%'],
  rim: ['Rims', 'Bigger wheels roll over rough ground more easily.', 'Weight saved', [0, .15, .3, .42, .52], '%'],
  tyre: ['Tyres', 'The only thing touching the ground.', 'Grip', [.93, 1, 1.045, 1.09, 1.14], '%'],
  discs: ['Brake discs', 'Bigger discs stop harder and weigh more.', 'Weight saved', [0, .12, .24, .36, .46], '%'],
  pads: ['Brake pads', 'What grabs the discs.', 'Bite', [.78, 1, 1.12, 1.25, 1.4], '%'],
  seat: ['Seat', 'Where you sit. You are the heaviest thing on the kart.', 'Weight saved', [0, .25, .42, .58, .7], '%'],
  shell: ['Bodywork', 'Optional. Cuts drag or protects the kart.', 'Weight saved', [0, .15, .3, .45, .58], '%'],
  wingF: ['Front wing', 'Optional. Presses the front tyres down at speed.', 'Downforce', [.75, 1, 1.12, 1.25, 1.4], '%'],
  wingR: ['Rear wing', 'Optional. Presses the rear tyres down at speed.', 'Downforce', [.75, 1, 1.12, 1.25, 1.4], '%'],
  ballast: ['Ballast', 'Optional. Dead weight for fixing a kart that is heavy at one end.', '', null, ''],
};

// id: [slot, name, price at Stock grade, kg, what the shape gives, one line about it]
export const PARTS = {};
const add = (slot, rows) => { for (const [id, name, price, kg, give, note] of rows) PARTS[`${slot}.${id}`] = { slot, name, price, kg, give, note }; };
add('block', [
  ['single', 'Single', 70, 0, { kind: 'four', layout: 'inline', n: 1 }, 'One cylinder. Light, cheap and shaky.'], ['twin', 'Twin', 150, 0, { kind: 'four', layout: 'inline', n: 2 }, 'Two in a row.'], ['triple', 'Triple', 250, 0, { kind: 'four', layout: 'inline', n: 3 }, 'Three in a row. Narrow and lively.'],
  ['four', 'Inline four', 380, 0, { kind: 'four', layout: 'inline', n: 4 }, 'Smooth, and loves to rev.'], ['flat4', 'Flat four', 480, 0, { kind: 'four', layout: 'flat', n: 4 }, 'Lies low, which helps cornering. Very wide.'], ['v6', 'V6', 720, 0, { kind: 'four', layout: 'v', n: 6, v: 60 }, 'Six cylinders in a short package.'],
  ['six', 'Inline six', 700, 0, { kind: 'four', layout: 'inline', n: 6 }, 'Perfectly smooth. Needs a long frame.'], ['radial', 'Radial seven', 1000, 0, { kind: 'four', layout: 'radial', n: 7 }, 'An aircraft engine. Tall and very short.'], ['v8', 'V8', 1200, 0, { kind: 'four', layout: 'v', n: 8, v: 90 }, 'Big power and a big noise.'], ['v12', 'V12', 2300, 0, { kind: 'four', layout: 'v', n: 12, v: 60 }, 'Far too much engine.'],
  ['two1', 'Two-stroke single', 110, 0, { kind: 'two', layout: 'inline', n: 1 }, 'Fires every turn. Tiny and peaky.'], ['two2', 'Two-stroke twin', 260, 0, { kind: 'two', layout: 'inline', n: 2 }, 'Two angry cylinders.'], ['two4', 'Two-stroke square four', 720, 0, { kind: 'two', layout: 'v', n: 4, v: 40 }, 'A racing legend. Thirsty for revs.'],
  ['rot1', 'Single rotor', 420, 0, { kind: 'rotary', layout: 'inline', n: 1 }, 'No pistons at all. Small and smooth.'], ['rot2', 'Twin rotor', 820, 0, { kind: 'rotary', layout: 'inline', n: 2 }, 'Smooth power that runs hot.'], ['rot3', 'Triple rotor', 1700, 0, { kind: 'rotary', layout: 'inline', n: 3 }, 'Hot, loud and very fast.'],
]);
add('crank', [['short', 'Short throw', 60, 0, { stroke: 44 }, 'Revs highest, least torque.'], ['mid', 'Medium throw', 55, 0, { stroke: 56 }, 'A bit of both.'], ['long', 'Long throw', 60, 0, { stroke: 70 }, 'Strong pull, lower revs.'], ['giant', 'Giant throw', 90, 0, { stroke: 88 }, 'Huge pull, slow revs.']]);
add('pistons', [['s', 'Small, flat top', 40, 0, { bore: 50, comp: 9 }, ''], ['sd', 'Small, domed', 60, 0, { bore: 50, comp: 11.4 }, ''], ['m', 'Medium, flat top', 50, 0, { bore: 62, comp: 8.8 }, ''], ['md', 'Medium, domed', 75, 0, { bore: 62, comp: 11.2 }, ''], ['l', 'Large, flat top', 65, 0, { bore: 76, comp: 8.6 }, ''], ['ld', 'Large, domed', 95, 0, { bore: 76, comp: 11 }, ''], ['xl', 'Giant, flat top', 90, 0, { bore: 90, comp: 8.4 }, ''], ['xld', 'Giant, domed', 130, 0, { bore: 90, comp: 10.8 }, '']]);
add('rods', [['rod', 'Rod set', 60, 0, {}, '']]);
add('head', [['v2', 'Two-valve head', 70, 0, { valves: 2 }, 'Simple and cheap.'], ['v3', 'Three-valve head', 160, 0, { valves: 3 }, 'Breathes a little better.'], ['v4', 'Four-valve head', 300, 0, { valves: 4 }, 'Made for high rpm.'], ['v5', 'Five-valve head', 520, 0, { valves: 5 }, 'The most airflow there is.']]);
add('cam', [['torque', 'Torque cam', 45, 0, { cam: 218 }, 'Pulls from low rpm.'], ['street', 'Street cam', 45, 0, { cam: 238 }, 'Wide, friendly power.'], ['sport', 'Sport cam', 70, 0, { cam: 260 }, 'Wakes up in the middle.'], ['race', 'Race cam', 110, 0, { cam: 285 }, 'Nothing, then everything.']]);
add('springs', [['spring', 'Spring set', 40, 0, {}, '']]);
add('flywheel', [['light', 'Light flywheel', 60, 0, { fly: 1.3 }, 'Snappy.'], ['mid', 'Medium flywheel', 40, 0, { fly: 3 }, 'Steady.'], ['heavy', 'Heavy flywheel', 35, 0, { fly: 6 }, 'Never stalls.']]);
add('bearings', [['set', 'Bearing kit', 55, 0, {}, '']]);
add('ecu', [['safe', 'Gentle computer', 60, .4, { limit: .84 }, 'Stops well short of the limit. Engines last.'], ['street', 'Street computer', 70, .4, { limit: .93 }, 'Close to the limit.'], ['wild', 'Wild computer', 110, .4, { limit: 1.04 }, 'Goes past the limit. More power, and it wears out.']]);
add('head2', [['low', 'Low-squeeze head', 50, 0, { comp: 8 }, 'Safe with a turbo.'], ['high', 'High-squeeze head', 80, 0, { comp: 9.8 }, 'More power, closer to knock.']]);
add('reeds', [['soft', 'Soft reeds', 45, 0, { cam: 232 }, 'Pulls from low rpm.'], ['mid', 'Street reeds', 50, 0, { cam: 254 }, 'Power in the middle.'], ['stiff', 'Race reeds', 80, 0, { cam: 278 }, 'All at the top.']]);
add('rotors', [['s', 'Small rotors', 130, 0, { cc: 190, comp: 9 }, ''], ['m', 'Medium rotors', 170, 0, { cc: 290, comp: 9.2 }, ''], ['l', 'Large rotors', 240, 0, { cc: 420, comp: 9.4 }, '']]);
add('shaft', [['shaft', 'Eccentric shaft', 120, 0, {}, '']]); add('seals', [['seal', 'Apex seal set', 90, 0, {}, '']]);
add('ports', [['side', 'Side ports', 80, 0, { cam: 232 }, 'Smooth and tractable.'], ['bridge', 'Bridge ports', 140, 0, { cam: 260 }, 'Lumpy idle, strong middle.'], ['round', 'Peripheral ports', 220, 0, { cam: 288 }, 'Screams at the top.']]);
add('filter', [['panel', 'Panel filter', 15, .6, {}, 'Fits anywhere.'], ['cone', 'Cone filter', 30, .4, { air: .01 }, 'Flows a little better.']]);
add('throttle', [['26', '26 mm throttle', 30, .5, { thr: 26 }, ''], ['34', '34 mm throttle', 40, .6, { thr: 34 }, ''], ['44', '44 mm throttle', 60, .8, { thr: 44 }, ''], ['56', '56 mm throttle', 90, 1.1, { thr: 56 }, ''], ['70', '70 mm throttle', 140, 1.4, { thr: 70 }, ''], ['92', '92 mm throttle', 220, 1.9, { thr: 92 }, '']]);
add('runners', [['long', 'Long runners', 35, 1.2, { run: 460 }, 'Torque near 4,600 rpm.'], ['mid', 'Medium runners', 35, .9, { run: 310 }, 'Torque near 6,900 rpm.'], ['short', 'Short runners', 40, .6, { run: 215 }, 'Torque near 9,900 rpm.'], ['stub', 'Stub stacks', 60, .4, { run: 160 }, 'Torque near 13,300 rpm.']]);
add('fuel', [['carb', 'Carburettor', 35, 1, { fuel: 'petrol', mix: -.12 }, 'Petrol. Simple, never quite exact.'], ['inject', 'Fuel injection', 120, 1.2, { fuel: 'petrol', mix: 0 }, 'Petrol, measured properly.'], ['ethanol', 'Ethanol injection', 260, 1.4, { fuel: 'ethanol', mix: 0 }, 'Resists knock, so it suits boost.'], ['methanol', 'Methanol injection', 480, 1.6, { fuel: 'methanol', mix: 0 }, 'The most power and the least knock.']]);
add('header', [['28', '28 mm header', 25, 1.4, { dia: 28 }, ''], ['36', '36 mm header', 35, 1.8, { dia: 36 }, ''], ['46', '46 mm header', 55, 2.3, { dia: 46 }, ''], ['58', '58 mm header', 90, 3, { dia: 58 }, '']]);
add('pipe', [['long', 'Long pipe', 30, 3, { len: 950 }, 'Helps near 5,100 rpm.'], ['mid', 'Medium pipe', 30, 2.2, { len: 640 }, 'Helps near 7,400 rpm.'], ['short', 'Short pipe', 30, 1.5, { len: 420 }, 'Helps near 10,600 rpm.'], ['chamL', 'Long expansion chamber', 90, 2.4, { len: 620, chamber: 1 }, 'For two-strokes. Helps near 7,600 rpm.'], ['chamS', 'Short expansion chamber', 110, 1.8, { len: 430, chamber: 1 }, 'For two-strokes. Helps near 10,400 rpm.']]);
add('muffler', [['can', 'Round silencer', 20, 1.6, {}, ''], ['tip', 'Open tip', 45, .4, { flow: .02 }, 'Hardly quiet at all.']]);
add('comp', [['s', 'Small wheel', 180, 1.2, { turbo: .08 }, 'Wakes up early.'], ['m', 'Medium wheel', 260, 2, { turbo: .28 }, 'Suits most engines.'], ['l', 'Large wheel', 400, 3.2, { turbo: .55 }, 'For big engines.'], ['xl', 'Giant wheel', 650, 4.8, { turbo: .9 }, 'For monsters.']]);
add('turbine', [['scroll', 'Turbine housing', 160, 2.6, {}, '']]); add('cartridge', [['core', 'Bearing cartridge', 110, 1.4, {}, '']]);
add('gate', [['low', 'Soft wastegate', 60, .5, { boost: .45 }, 'Opens at 0.45 bar.'], ['mid', 'Medium wastegate', 80, .5, { boost: .85 }, 'Opens at 0.85 bar.'], ['high', 'Hard wastegate', 120, .6, { boost: 1.4 }, 'Opens at 1.4 bar.'], ['mad', 'Welded shut', 200, .6, { boost: 2.1 }, 'Good luck.']]);
add('icCore', [['s', 'Small core', 90, 1.6, { ic: .4, w: .3 }, ''], ['m', 'Medium core', 150, 2.8, { ic: .65, w: .42 }, ''], ['l', 'Large core', 240, 4.6, { ic: .9, w: .56 }, '']]);
add('icTanks', [['tank', 'End tanks', 60, .9, {}, '']]); add('icHoses', [['hose', 'Boost hoses', 45, .8, {}, '']]);
add('radCore', [['s', 'Small radiator', 40, 2.4, { rad: .16, w: .24 }, ''], ['m', 'Medium radiator', 80, 4.8, { rad: .36, w: .34 }, ''], ['l', 'Large radiator', 150, 8, { rad: .62, w: .46 }, ''], ['xl', 'Giant radiator', 280, 13, { rad: .95, w: .6 }, '']]);
add('radFan', [['fan', 'Cooling fan', 35, .9, {}, '']]); add('radPump', [['pump', 'Water pump', 40, 1.1, {}, '']]);
add('housing', [['s', 'Small motor case', 160, 5, { kw: 13 }, 'Up to about 25 hp.'], ['m', 'Medium motor case', 340, 9, { kw: 32 }, 'Up to about 60 hp.'], ['l', 'Large motor case', 800, 18, { kw: 72 }, 'Up to about 150 hp.'], ['xl', 'Giant motor case', 1700, 32, { kw: 130 }, 'Up to about 300 hp.']]);
add('winding', [['torque', 'Torque winding', 90, 2.4, { wind: .15 }, 'Shoves hard from a standstill. Runs hotter.'], ['even', 'Even winding', 90, 2.2, { wind: .42 }, 'A bit of both.'], ['speed', 'Speed winding', 110, 2, { wind: .75 }, 'Pulls hardest at high rpm.']]);
add('magnets', [['mag', 'Magnet set', 140, 1.6, {}, '']]); add('mbear', [['bear', 'Rotor bearings', 60, .6, {}, '']]); add('inverter', [['inv', 'Inverter', 150, 2.2, {}, '']]);
add('cells', [['1', '1 kWh pack', 120, 8, { kwh: 1 }, 'One short race.'], ['2', '2 kWh pack', 230, 15, { kwh: 2 }, ''], ['4', '4 kWh pack', 430, 28, { kwh: 4 }, 'Long races.'], ['7', '7 kWh pack', 760, 47, { kwh: 7 }, 'Big power, big weight.']]); add('bus', [['bar', 'Bus bars', 50, 1, {}, '']]);
add('gbox', [['1', 'Single-speed case', 40, 4, { gears: 1 }, 'Light. Only electric motors enjoy it.'], ['3', 'Three-speed case', 60, 8, { gears: 3 }, ''], ['4', 'Four-speed case', 110, 9.5, { gears: 4 }, ''], ['5', 'Five-speed case', 190, 11, { gears: 5 }, ''], ['6', 'Six-speed case', 320, 12.5, { gears: 6 }, ''], ['7', 'Seven-speed case', 560, 14, { gears: 7 }, '']]);
add('gears', [['close', 'Close gears', 60, 0, { spread: 2.1 }, 'Small steps, for peaky engines.'], ['road', 'Road gears', 50, 0, { spread: 2.8 }, 'Even steps.'], ['wide', 'Wide gears', 55, 0, { spread: 3.7 }, 'A very short first gear.']]);
add('sprocket', [['short', 'Short final drive', 25, .8, { tall: .82 }, 'Hard launch, lower top speed.'], ['mid', 'Matched final drive', 25, .8, { tall: 1 }, 'Set for the speed this kart can reach.'], ['tall', 'Tall final drive', 25, .8, { tall: 1.18 }, 'Long legs, soft launch.']]);
add('clutch', [['plate', 'Clutch pack', 45, 1.4, {}, '']]);
add('diff', [['open', 'Open differential', 40, 2, { diff: .1 }, 'Turns in easily, spins a wheel.'], ['slip', 'Limited-slip differential', 130, 2.6, { diff: .5 }, 'The best of both.'], ['lock', 'Locked axle', 30, 1.4, { diff: 1 }, 'All the grip, less turning.']]);
add('chain', [['rear', 'Rear chain drive', 30, 1.5, { drive: 'rwd' }, 'Drives the rear wheels.'], ['front', 'Front chain drive', 45, 2.2, { drive: 'fwd' }, 'Drives the front wheels.'], ['all', 'Four-wheel drive shafts', 420, 14, { drive: 'awd' }, 'Drives everything. Heavy, and superb on loose ground.']]);
add('rails', [['short', 'Short rails', 55, 0, { L: 1.15 }, 'Darts into corners. Little room.'], ['mid', 'Standard rails', 60, 0, { L: 1.36 }, ''], ['long', 'Long rails', 90, 0, { L: 1.65 }, 'Steady, with room for a big engine.'], ['xl', 'Stretched rails', 150, 0, { L: 2 }, 'For very long engines.']]);
add('braces', [['light', 'Light braces', 30, 0, { tube: 27 }, 'Saves weight. Bends under power.'], ['mid', 'Standard braces', 40, 0, { tube: 33 }, ''], ['heavy', 'Heavy braces', 70, 0, { tube: 42 }, 'For big engines and hard hits.']]);
add('floor', [['pan', 'Floor pan', 25, 4, {}, '']]);
add('axles', [['narrow', 'Narrow axles', 45, 5, { track: 1.05 }, ''], ['mid', 'Standard axles', 45, 6, { track: 1.2 }, ''], ['wide', 'Wide axles', 70, 7.5, { track: 1.4 }, ''], ['xl', 'Extra-wide axles', 110, 9, { track: 1.6 }, '']]);
add('coils', [['low', 'Low, stiff springs', 60, 2, { ride: .08, stiff: .85 }, 'Tarmac only.'], ['street', 'Street springs', 40, 2.2, { ride: .13, stiff: .5 }, 'Fine everywhere, best nowhere.'], ['rally', 'Rally springs', 60, 2.8, { ride: .2, stiff: .25 }, 'Soaks up dirt roads.'], ['dune', 'Dune springs', 80, 3.4, { ride: .28, stiff: .12 }, 'Tall and soft.']]);
add('dampers', [['set', 'Damper set', 50, 2, {}, '']]);
add('rim', [['s', 'Small rims', 25, 1.4, { r: .15 }, 'Light, with quick gearing.'], ['m', 'Medium rims', 35, 2, { r: .185 }, ''], ['l', 'Large rims', 50, 2.9, { r: .225 }, ''], ['xl', 'Giant rims', 80, 4.2, { r: .27 }, 'Rolls over anything.']]);
for (const [c, n, p, note] of [['street', 'Street', 35, 'Good on tarmac.'], ['slick', 'Slick', 110, 'Superb on tarmac, hopeless elsewhere.'], ['knobby', 'Knobbly', 60, 'For dirt and grass.'], ['paddle', 'Paddle', 80, 'For deep sand.']]) add('tyre', [['n', 'Narrow', 140, .8], ['m', 'Medium', 200, 1], ['w', 'Wide', 275, 1.35]].map(([k, w, mm, f]) => [c + '-' + k, `${w} ${n.toLowerCase()} tyres`, Math.round(p * f), 2.2 * f, { tyre: c, w: mm }, note]));
add('discs', [['s', 'Small discs', 25, 2, { brk: .32 }, ''], ['m', 'Medium discs', 50, 4, { brk: .58 }, ''], ['l', 'Large discs', 100, 7, { brk: .92 }, '']]); add('pads', [['pad', 'Pad set', 25, .5, {}, '']]);
add('seat', [['seat', 'Bucket seat', 30, 7, {}, '']]);
add('shell', [['nose', 'Nose cone', 110, 4, { body: 'nose', cda: -.12 }, 'Cuts drag.'], ['tub', 'Bathtub', 130, 9, { body: 'tub', cda: -.07 }, 'Roomy and solid.'], ['cage', 'Roll cage', 120, 12, { body: 'cage', cda: 0, tough: 1.4 }, 'Survives big hits.']]);
for (const s of ['wingF', 'wingR']) add(s, [['s', 'Small wing', 90, 2, { wing: .35 }, ''], ['l', 'Large wing', 190, 4, { wing: .85 }, '']]);
add('ballast', [['5', '5 kg ballast', 5, 5, { kg: 5 }, ''], ['10', '10 kg ballast', 8, 10, { kg: 10 }, ''], ['20', '20 kg ballast', 14, 20, { kg: 20 }, '']]);

// What the player assembles. `slots` may depend on the core part; `need` lists what has to be there once any of it is.
const ENGINE = { four: ['block', 'crank', 'pistons', 'rods', 'head', 'cam', 'springs', 'flywheel', 'bearings', 'ecu'], two: ['block', 'crank', 'pistons', 'rods', 'head2', 'reeds', 'flywheel', 'bearings', 'ecu'], rotary: ['block', 'rotors', 'shaft', 'seals', 'ports', 'flywheel', 'bearings', 'ecu'] };
const is = (b, s) => !!b.parts[s];
export const kindOf = b => is(b, 'block') ? PARTS[b.parts.block.id].give.kind : is(b, 'housing') ? 'electric' : null;
export const MODULES = {
  engine: { name: 'Engine', slots: b => is(b, 'block') ? ENGINE[PARTS[b.parts.block.id].give.kind] : ['block'], place: 1 },
  intake: { name: 'Intake', slots: () => ['filter', 'throttle', 'runners', 'fuel'], when: b => is(b, 'block'), must: 1 },
  exhaust: { name: 'Exhaust', slots: () => ['header', 'pipe', 'muffler'], when: b => is(b, 'block'), must: 1 },
  turbo: { name: 'Turbo', slots: () => ['comp', 'turbine', 'cartridge', 'gate'], when: b => is(b, 'block'), place: 1 },
  cooler: { name: 'Intercooler', slots: () => ['icCore', 'icTanks', 'icHoses'], when: b => is(b, 'block'), place: 1 },
  radiator: { name: 'Radiator', slots: () => ['radCore', 'radFan', 'radPump'], place: 1 },
  motor: { name: 'Electric motor', slots: () => ['housing', 'winding', 'magnets', 'mbear', 'inverter'], place: 1 },
  battery: { name: 'Battery', slots: () => ['cells', 'bus'], when: b => is(b, 'housing') || is(b, 'cells'), must: b => is(b, 'housing'), place: 1 },
  gearbox: { name: 'Gearbox', slots: () => ['gbox', 'gears', 'clutch', 'sprocket', 'diff', 'chain'], must: 1, place: 1 },
  frame: { name: 'Frame', slots: () => ['rails', 'braces', 'floor', 'axles'], must: 1 },
  susp: { name: 'Suspension', slots: () => ['coils', 'dampers'], must: 1 },
  wheels: { name: 'Wheels', slots: () => ['rimF', 'tyreF', 'rimR', 'tyreR'], must: 1 },
  brakes: { name: 'Brakes', slots: () => ['discs', 'pads'], must: 1 },
  seat: { name: 'Seat', slots: () => ['seat'], must: 1, place: 1 },
  body: { name: 'Bodywork', slots: () => ['shell', 'wingF', 'wingR'], loose: 1 },
  ballast: { name: 'Ballast', slots: () => ['ballast'], loose: 1, place: 1 },
};
const OPTIONAL = new Set(['muffler', 'shell', 'wingF', 'wingR', 'ballast']);
export const typeOf = key => key.startsWith('rim') ? 'rim' : key.startsWith('tyre') ? 'tyre' : key; // front and rear wheels take the same parts
export const slotName = key => SLOTS[typeOf(key)][0] + ({ rimF: ', front', rimR: ', rear', tyreF: ', front', tyreR: ', rear' }[key] || '');
export const slotsIn = (b, m) => MODULES[m].when && !MODULES[m].when(b) ? [] : MODULES[m].slots(b);
export const allSlots = b => Object.keys(MODULES).flatMap(m => slotsIn(b, m));
export const has = (b, m) => slotsIn(b, m).some(s => is(b, s));
export function missing(b, m) { // slots this assembly still needs before it works
  const M = MODULES[m], must = typeof M.must === 'function' ? M.must(b) : M.must; return !M.loose && (must || has(b, m)) ? slotsIn(b, m).filter(s => !is(b, s) && !OPTIONAL.has(s)) : [];
}
export const partName = p => `${GRADES[p.t].name} ${PARTS[p.id].name.replace(/^[A-Z](?=[a-z])/, c => c.toLowerCase())}`;
export const priceOf = p => Math.max(2, Math.round(PARTS[p.id].price * COST[p.t] * (.8 + .4 * p.q)));
export const sellPrice = p => Math.floor(priceOf(p) * .45);
export const kgOf = p => PARTS[p.id].kg * LIGHT[p.t];
// Crafting. Melting gives material back, and materials make or improve parts.
export const matOf = t => ['steel', 'steel', 'alloy', 'alloy', 'exotic'][t];
const bulk = p => 1 + PARTS[p.id].price ** .55 * .22;
export const craftCost = id => ({ mat: 'steel', kg: Math.ceil(bulk({ id }) * 3) });
export const improveCost = p => p.t > 3 ? null : { mat: matOf(p.t + 1), kg: Math.ceil(bulk(p) * [2, 1.8, 3.2, 1.4][p.t]) };
export const meltGain = p => ({ mat: matOf(p.t), kg: Math.max(1, Math.floor(bulk(p) * [1, 1.6, 1.1, 2, 1][p.t])) });

// The lines printed on a part's card: what this exact one does.
const show = (v, u) => u === '%' ? `${Math.round(v * 100)}%` : u === 'rpm' ? `${(Math.round(v / 100) * 100).toLocaleString('en-US')} rpm` : u === '×' ? `${v.toFixed(2)}×` : `${v < 1 ? v.toFixed(2) : v.toFixed(v < 10 ? 1 : 0)} ${u}`.trim();
const GIVE = { bore: v => ['Bore', v + ' mm'], comp: v => ['Compression', v.toFixed(1) + ' to 1'], stroke: v => ['Stroke', v + ' mm'], cc: v => ['Size', v + ' cc each'], fly: v => ['Weight', v + ' kg'], thr: v => ['Bore', v + ' mm'], run: v => ['Length', v + ' mm'], dia: v => ['Width', v + ' mm'], len: v => ['Length', v + ' mm'], boost: v => ['Boost', v + ' bar'], kwh: v => ['Stores', v + ' kWh'], L: v => ['Wheelbase', v.toFixed(2) + ' m'], track: v => ['Width', v.toFixed(2) + ' m'], ride: v => ['Ride height', Math.round(v * 100) + ' cm'], r: v => ['Radius', Math.round(v * 1000) / 10 + ' cm'], w: (v, s) => s === 'tyre' ? ['Width', v + ' mm'] : ['Size', Math.round(v * 100) + ' cm'], kw: v => ['Takes', v + ' kW'], ic: () => null, n: (v, s, g) => [g.kind === 'rotary' ? 'Rotors' : 'Cylinders', String(v)] };
export function facts(p) {
  const { slot, give, kg } = PARTS[p.id], S = SLOTS[slot], out = []; for (const k in give) { const f = GIVE[k]?.(give[k], slot, give); if (f) out.push(f); }
  if (S[3]) out.push([S[2], show(lerp(p, S[3]), S[4])]); if (kg) out.push(['Weight', (kg * LIGHT[p.t]).toFixed(1) + ' kg']); return out;
}
export const cleanPart = p => p && typeof p === 'object' && typeof p.id === 'string' && Object.hasOwn(PARTS, p.id) ? { id: p.id, t: Number.isInteger(p.t) ? clamp(p.t, 0, 4) : 1, q: Number.isFinite(p.q) ? Math.round(clamp(p.q, 0, 1) * 100) / 100 : .5, ...(typeof p.u === 'string' && /^\w{1,12}$/.test(p.u) ? { u: p.u } : {}) } : null;
// Better grades reach the shop as you do well in races.
export const topGrade = save => save.allGrades ? 4 : 1 + [0, 1, 2].filter(t => Object.entries(save.best).some(([k, v]) => k.endsWith(t) && v <= 3)).length;
export const OPENS = ['', '', 'Finish in the top three of any Rookie race to open Sport parts.', 'Finish in the top three of any Pro race to open Race parts.', 'Finish in the top three of any Legend race to open Works parts.'];
