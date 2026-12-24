# CYLINDER: bore 1, height 1 from y=0; the head sits on top. Unit parts are stretched to each design.
p = Part('barrel'); p.cyl((0, .5, 0), .52, 1, 'block', n=36, bevel=.02)
for i in range(8): p.cyl((0, .22 + i * .1, 0), .66, .032, 'metal', n=36, bevel=.012)
for a in range(4): t = a * PI / 2 + PI / 4; p.cyl((math.cos(t) * .56, .55, math.sin(t) * .56), .035, .9, 'metal', n=8)
p.done()
p = Part('head'); p.box((0, .16, 0), (1.18, .32, 1.12), 'block', bevel=.05); [p.box((0, .07 + i * .075, 0), (1.3, .028, 1.22), 'metal', bevel=.01) for i in range(3)]
p.box((0, .4, 0), (1.0, .2, 1.0), 'accent', bevel=.08, taper=.86, seg=4); [p.box((x, .505, 0), (.06, .03, .66), 'accent', bevel=.012) for x in (-.24, -.08, .08, .24)]
for x in (-.42, .42):
    for z in (-.38, .38): p.cyl((x, .5, z), .05, .06, 'metal', n=6, bevel=.01)
p.cyl((0, .55, .32), .055, .14, 'trim', n=12); p.cyl((0, .64, .32), .075, .1, 'dark', n=12, bevel=.02); p.tube([(0, .68, .32), (.12, .86, .4), (.38, .7, .5), (.48, .1, .52)], .03, 'accent')
p.done()
p = Part('trumpet'); p.spin([(.34, 0), (.33, .3), (.34, .6), (.4, .8), (.52, .94), (.6, 1.0), (.63, 1.0), (.62, .985), (.54, .92), (.42, .78), (.3, .55), (.28, .1)], 'gold', n=40); p.spin([(.36, .08), (.42, .1), (.42, .2), (.36, .22)], 'dark', n=32); p.box((.42, .15, 0), (.12, .1, .1), 'metal', bevel=.02); p.done()
# CRANKCASE: 1 x 1 x 1 centred on the shaft
p = Part('crankcase'); p.loft([(-.5, 0, .8, .8, 4), (-.44, 0, .96, .96, 4.5), (.44, 0, .96, .96, 4.5), (.5, 0, .8, .8, 4)], 'block', n=24, sub=1)
for z in (-.3, -.1, .1, .3): p.loft([(-.02, 0, 1.0, 1.0, 4.5), (.02, 0, 1.0, 1.0, 4.5)], 'block', n=24, sub=0, at=(0, 0, z), bevel=.01)
for i in range(8): a = i / 8 * 2 * PI + .39; p.cyl((math.cos(a) * .37, math.sin(a) * .37, -.5), .03, .05, 'metal', axis='z', n=6, bevel=.005)
p.box((.46, -.15, .1), (.1, .16, .26), 'metal', bevel=.02); p.cyl((.5, -.15, .1), .1, .12, 'gold', axis='x', n=24, bevel=.02); p.box((0, -.52, 0), (.6, .14, .7), 'metal', bevel=.04); p.done()
p = Part('flywheel'); p.spin([(.0001, -.12), (.42, -.12), (.44, -.05), (.5, -.05), (.5, .05), (.44, .05), (.42, .12), (.0001, .12)], 'metal', n=48); [p.cyl((math.cos(i / 6 * 2 * PI) * .28, -.12, math.sin(i / 6 * 2 * PI) * .28), .06, .03, 'dark', n=16) for i in range(6)]; p.spin([(.0001, -.12), (.13, -.12), (.13, -.24), (.09, -.26), (.0001, -.26)], 'gold', n=6); p.done()
p = Part('turbo'); c = [(math.cos(a / 14 * 2 * PI) * .3, math.sin(a / 14 * 2 * PI) * .3, 0) for a in range(0, 13)]; p.tube([(x, y, z) for x, y, z in c] + [(.32, -.5, 0)], .15, 'metal', bev=8); p.spin([(.36, .02), (.37, .14), (.3, .2), (.24, .3), (.25, .42), (.21, .42), (.19, .3), (.0001, .12)], 'gold', axis='z', n=36); [p.box((math.cos(i / 8 * 2 * PI) * .1, math.sin(i / 8 * 2 * PI) * .1, .2), (.16, .012, .1), 'metal', rot=(.5, 0, i / 8 * 2 * PI), bevel=0) for i in range(8)]; p.spin([(.0001, -.1), (.16, -.1), (.16, -.35), (.26, -.38), (.26, -.6), (.14, -.66), (.0001, -.66)], 'dark', axis='z', n=36); p.done()
p = Part('muffler'); p.loft([(-.5, 0, .3, .3, 2), (-.44, 0, .92, .92, 2), (-.38, 0, 1, 1, 2), (.36, 0, 1, 1, 2), (.42, 0, .9, .9, 2), (.5, 0, .4, .4, 2)], 'metal', n=24); [p.loft([(-.02, 0, 1.05, 1.05, 2), (.02, 0, 1.05, 1.05, 2)], 'dark', n=24, sub=1, at=(0, 0, z)) for z in (-.27, .25)]; p.spin([(.24, 0), (.27, -.03), (.27, -.22), (.23, -.24), (.21, -.2), (.2, 0)], 'gold', (0, 0, -.48), axis='z', n=28); p.done()
p = Part('radiator'); p.box((0, .5, 0), (1, 1, .55), 'dark', bevel=.03); [p.box((0, .12 + i * .076, 0), (.92, .022, .62), 'metal', bevel=.004) for i in range(11)]; [p.box((s * .5, .5, 0), (.14, 1.04, .7), 'metal', bevel=.04) for s in (-1, 1)]; p.cyl((-.28, 1.06, 0), .09, .1, 'accent', n=20, bevel=.02); p.done()
# REAR WING: 1 wide, 1 deep
p = Part('wing_rear')
def foil(chord, thick, role, at, pitch): p.loft([(-.492, 0, chord * .97, thick * .8, 2.4), (-.485, 0, chord, thick, 2.4), (.485, 0, chord, thick, 2.4), (.492, 0, chord * .97, thick * .8, 2.4)], role, n=20, sub=0, at=at, rot=(0, PI / 2, pitch))
foil(1.0, .13, 'paint', (0, 0, 0), 0); foil(.42, .09, 'accent', (0, .3, -.6), 0); p.box((0, .02, -.51), (.6, .07, .04), 'lightR', bevel=.01); p.done()
p = Part('wing_plate'); p.loft([(-.85, .22, .5, .5, 7), (-.75, .18, 1, .75, 7), (.1, 0, 1, .7, 7), (.55, -.05, 1, .42, 6), (.62, -.06, .5, .3, 5)], 'accent', n=16, sub=1); p.done()
print('engine ok')
