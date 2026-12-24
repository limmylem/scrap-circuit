# Engines beyond the four-stroke. Unit parts again: the game stretches each to the design.
# ROTARY: one housing, 1 wide and 1 high, 1 deep, shaft along z. Stack one per rotor.
def rounded_tri(r0, k, n=48): return [(math.cos(a) * (r0 + k * math.cos(2 * a)), math.sin(a) * (r0 + k * math.cos(2 * a))) for a in [i / n * 2 * PI for i in range(n)]]
def slab(p, outline, z0, z1, role, bevel=.02): n = len(outline); p.mesh([(x, y, z) for z in (z0, z1) for x, y in outline], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], role, bevel=bevel, seg=2)
p = Part('rotor_housing'); slab(p, rounded_tri(.44, .055), -.3, .3, 'block', .03); slab(p, rounded_tri(.49, .055), -.48, -.32, 'metal', .03); slab(p, rounded_tri(.49, .055), .32, .48, 'metal', .03)
for i in range(3): slab(p, rounded_tri(.475, .055), -.2 + i * .16, -.14 + i * .16, 'block', .01)
for i in range(10): a = i / 10 * 2 * PI + .2; r = .43 + .055 * math.cos(2 * a); p.cyl((math.cos(a) * r, math.sin(a) * r, 0), .022, 1.02, 'gold', axis='z', n=8)
for y in (-.09, .09): p.cyl((-.5, y, 0), .04, .14, 'trim', axis='x', n=12); p.cyl((-.59, y, 0), .055, .08, 'dark', axis='x', n=12, bevel=.012); p.tube([(-.62, y, 0), (-.72, y + .12, .05), (-.6, .42, .1), (-.2, .52, .1)], .02, 'accent')
p.done()
# The three-sided rotor shows through the front cover.
p = Part('rotor_face'); tri = [(math.cos(a) * (.27 + .045 * math.cos(3 * a)), math.sin(a) * (.27 + .045 * math.cos(3 * a))) for a in [i / 60 * 2 * PI for i in range(60)]]; slab(p, tri, -.03, .03, 'gold', .012); p.spin([(.0001, .04), (.1, .04), (.1, .07), (.06, .09), (.0001, .09)], 'metal', axis='z', n=24); [p.cyl((math.cos(a) * .17, math.sin(a) * .17, .032), .035, .01, 'dark', axis='z', n=16, bevel=0) for a in (PI / 3, PI, PI * 5 / 3)]; p.done()
# ELECTRIC MOTOR: 1 across, 1 long, shaft along z.
p = Part('motor'); p.spin([(.0001, -.5), (.3, -.5), (.4, -.45), (.45, -.4), (.45, .4), (.4, .45), (.3, .5), (.0001, .5)], 'block', axis='z', n=48)
for i in range(24): a = i / 24 * 2 * PI; p.box((math.cos(a) * .465, math.sin(a) * .465, 0), (.07, .022, .72), 'metal', rot=(0, 0, a), bevel=.006)
p.spin([(.0001, .5), (.2, .5), (.2, .53), (.12, .56), (.0001, .56)], 'accent', axis='z', n=32); p.cyl((0, 0, -.55), .07, .14, 'metal', axis='z', n=16)
p.box((0, .5, .1), (.34, .16, .4), 'dark', bevel=.03); [p.tube([(x, .56, .28), (x, .66, .42), (x * 1.2, .5, .6)], .032, 'gold') for x in (-.1, 0, .1)]; p.done()
# BATTERY: 1 x 1 x 1 standing on y=0.
p = Part('battery'); p.box((0, .45, 0), (.98, .9, .98), 'dark', bevel=.04, seg=4); p.box((0, .93, 0), (.9, .1, .9), 'accent', bevel=.03)
for i in range(5): p.box((0, .2 + i * .13, 0), (1.02, .03, 1.02), 'metal', bevel=.008)
for x in (-.28, .28): p.cyl((x, 1.0, .3), .06, .1, 'gold', n=16, bevel=.01)
p.box((0, .5, .505), (.34, .34, .03), 'trim', bevel=.01); p.mesh([(.03, .62, .53), (-.08, .49, .53), (-.01, .49, .53), (-.03, .38, .53), (.08, .51, .53), (.01, .51, .53)], [(0, 1, 2), (0, 2, 5), (2, 3, 5), (3, 4, 5)], 'paint'); p.done()
# TWO-STROKE: expansion chamber, 1 long along -z from the origin, 1 across at its fattest.
p = Part('chamber'); p.spin([(.12, 0), (.14, .05), (.22, .2), (.42, .42), (.5, .52), (.5, .66), (.44, .73), (.2, .9), (.11, .97), (.1, 1.12), (.075, 1.13), (.07, 1.0)], 'pipe', axis='z', n=36, rot=(-PI / 2, 0, 0))
for h, r in ((.2, .235), (.42, .435), (.66, .512), (.9, .215)): p.spin([(r - .02, h - .008), (r + .012, h), (r - .02, h + .008)], 'metal', rot=(-PI / 2, 0, 0), n=36, cap=False)
p.done()
# Fan-cooled two-stroke head and a coupling for joined engines.
p = Part('head_two'); [p.cyl((0, .05 + i * .09, 0), .68 - i * .045, .034, 'metal', n=36, bevel=.01) for i in range(6)]; p.cyl((0, .25, 0), .42, .5, 'block', n=28); p.cyl((0, .56, 0), .16, .1, 'accent', n=24, bevel=.02); p.cyl((0, .65, 0), .055, .12, 'trim', n=12); p.cyl((0, .74, 0), .075, .1, 'dark', n=12, bevel=.02); p.tube([(0, .78, 0), (.14, .94, .1), (.42, .75, .3), (.5, .1, .42)], .03, 'accent'); p.done()
p = Part('coupler'); p.spin([(.0001, -.5), (.5, -.5), (.5, -.3), (.3, -.24), (.3, .24), (.5, .3), (.5, .5), (.0001, .5)], 'gold', axis='z', n=32); [p.cyl((math.cos(i * PI / 3) * .4, math.sin(i * PI / 3) * .4, 0), .05, 1.06, 'metal', axis='z', n=6) for i in range(6)]; p.done()
