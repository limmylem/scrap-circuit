# BUILDINGS: one storey is 1 x 1 x 1 with its floor at y=0, so any height can be stacked.
def sides(fn):
    for k in range(4): fn(k * PI / 2)
def at(a, x, y, z): return (x * math.cos(a) + z * math.sin(a), y, -x * math.sin(a) + z * math.cos(a))
def pane(p, a, x, y, w, h, role): # a single outward-facing panel
    me = bpy.data.meshes.new('q'); me.from_pydata([P(*at(a, x + dx * w / 2, y + dy * h / 2, .487)) for dx, dy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 1, 2, 3)]); me.update(); p._add(me, role, smooth=False)
for v in range(3):
    random.seed(v + 3); p = Part(f'storey{v}'); p.box((0, .5, 0), (.96, 1, .96), 'wall', bevel=0); p.box((0, .03, 0), (.995, .06, .995), 'wall2', bevel=.004)
    def face(a):
        for i in range(4):
            x = -.35 + i * .2333; lit = random.random() < .5; p.box(at(a, x, .53, .481), (.15, .6, .012), 'window' if lit else 'shade', rot=(0, a, 0), bevel=0); 
            for dx in (-.083, .083): p.box(at(a, x + dx, .53, .487), (.016, .66, .024), 'wall2', rot=(0, a, 0), bevel=0)
            p.box(at(a, x, .85, .488), (.182, .035, .028), 'wall2', rot=(0, a, 0), bevel=0); p.box(at(a, x, .205, .494), (.19, .04, .04), 'wall2', rot=(0, a, 0), bevel=0); p.box(at(a, x, .53, .489), (.008, .6, .01), 'wall2', rot=(0, a, 0), bevel=0)
            if (i * 3 + v * 5 + int(a)) % 7 == 1: p.box(at(a, x, .3, .515), (.09, .17, .05), 'metal', rot=(0, a, 0), bevel=0)
    sides(face); p.done()
    # Far version: the same windows as flat panels on a plain block.
    random.seed(v + 3); p = Part(f'storey{v}_far'); p.box((0, .5, 0), (.96, 1, .96), 'wall', bevel=0)
    def flat(a):
        for i in range(4): pane(p, a, -.35 + i * .2333, .53, .15, .6, 'window' if random.random() < .5 else 'shade')
    sides(flat); p.done()
p = Part('shop'); p.box((0, .5, 0), (.97, 1, .97), 'wall2', bevel=0)
def shopf(a):
    p.box(at(a, -.17, .4, .487), (.5, .62, .012), 'window', rot=(0, a, 0), bevel=0); [p.box(at(a, -.42 + i * .1667, .4, .495), (.012, .66, .02), 'dark', rot=(0, a, 0), bevel=0) for i in range(4)]; p.box(at(a, -.17, .07, .495), (.53, .06, .03), 'dark', rot=(0, a, 0), bevel=0)
    p.box(at(a, .25, .36, .487), (.17, .72, .02), 'accent', rot=(0, a, 0), bevel=0); p.box(at(a, .25, .47, .499), (.11, .34, .008), 'window', rot=(0, a, 0), bevel=0); p.box(at(a, .0, .9, .492), (.93, .15, .03), 'accent', rot=(0, a, 0), bevel=.004)
    for i in range(9): c, r = at(a, -.40 + i * .057, .74, .53), 'trim' if i % 2 else 'paint'; p.box(c, (.057, .02, .11), r, rot=(0, 0, 0) if 0 else (.45 * math.cos(a), a, -.45 * math.sin(a) * 0), bevel=0)
sides(shopf); p.done()
p = Part('shop_far'); p.box((0, .5, 0), (.97, 1, .97), 'wall2', bevel=0)
def shopq(a): pane(p, a, -.17, .4, .5, .62, 'window'); pane(p, a, .25, .36, .17, .72, 'accent'); pane(p, a, 0, .9, .93, .15, 'accent')
sides(shopq); p.done()
p = Part('roof_far'); p.box((0, .1, 0), (1.02, .2, 1.02), 'wall', bevel=0); p.box((-.22, .24, .2), (.26, .16, .2), 'metal', bevel=0); p.cyl((.24, .5, .22), .14, .4, 'trunk', n=8, bevel=0); p.done()
p = Part('roof'); p.box((0, .04, 0), (1.02, .08, 1.02), 'wall2', bevel=.006); [p.box(at(k * PI / 2, 0, .14, .485), (1.0, .14, .04), 'wall', rot=(0, k * PI / 2, 0), bevel=.005) for k in range(4)]
p.box((-.22, .2, .2), (.26, .24, .2), 'metal', bevel=.012); p.cyl((-.22, .33, .2), .07, .03, 'dark', n=16); p.box((.25, .15, -.28), (.18, .16, .18), 'wall2', bevel=.01); p.tube([(.02, .08, -.3), (.02, 1.1, -.3)], .008, 'metal', poly=True, bev=1); p.ball((.02, 1.12, -.3), .022, 'lightR', n=8)
p.cyl((.24, .5, .22), .14, .34, 'trunk', n=16, bevel=.01); p.cyl((.24, .73, .22), .155, .13, 'dark', n=16, r2=.01, bevel=0); [p.box((.24 + x, .2, .22 + z), (.016, .3, .016), 'dark', bevel=0) for x in (-.09, .09) for z in (-.09, .09)]; p.done()
# STREET LAMP, 6 m tall
p = Part('lamp'); p.cyl((0, .2, 0), .16, .4, 'dark', n=12, bevel=.03, r2=.1); p.tube([(0, .3, 0), (0, 4.6, 0), (.25, 5.7, 0), (1.3, 6.0, 0)], .055, 'dark', res=5, bev=2); p.box((1.45, 5.98, 0), (.75, .1, .28), 'dark', bevel=.03); p.box((1.47, 5.92, 0), (.55, .04, .2), 'lightF', bevel=.008); p.box((0, 2.6, .07), (.5, .75, .03), 'accent', bevel=.01); p.done()
# PLANTS and rocks, about 6 m
random.seed(5); p = Part('pine'); p.cyl((0, .6, 0), .2, 1.3, 'trunk', n=7, bevel=0, r2=.13)
for i in range(4):
    r, y = 1.55 - i * .34, 1.15 + i * 1.05; n = 9; v = [(0, y + 1.75, 0)]
    for j in range(n * 2): a = j / (n * 2) * 2 * PI + i; q = r * (1 if j % 2 else .72); v.append((math.cos(a) * q, y - (.22 if j % 2 else -.05), math.sin(a) * q))
    v.append((0, y + .25, 0)); p.mesh(v, [(0, 1 + j, 1 + (j + 1) % (n * 2)) for j in range(n * 2)] + [(len(v) - 1, 1 + (j + 1) % (n * 2), 1 + j) for j in range(n * 2)], 'leaf')
p.done()
p = Part('oak'); p.tube([(0, 0, 0), (.05, 1.0, 0), (-.05, 1.8, .05)], .2, 'trunk', res=3, bev=1); p.tube([(0, 1.2, 0), (.5, 1.9, .2)], .09, 'trunk', res=2, bev=1)
for x, y, z, r in ((0, 3.1, 0, 1.25), (.95, 2.6, .35, .85), (-.85, 2.55, -.25, .9), (.2, 2.5, -.9, .8), (-.2, 2.6, .9, .8)):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    for q in bm.verts: q.co *= 1 + random.uniform(-.09, .09)
    bm.transform(Matrix.Translation(P(x, y, z))); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); p._add(me, 'leaf')
p.done()
p = Part('cactus'); 
def rib(at, r, h, n=9):
    v = []; H = [(.0, .9), (.1, 1), (.8, 1), (.93, .75), (1, .2)]
    for t, k in H:
        for j in range(n * 2): a = j / (n * 2) * 2 * PI; q = r * k * (1 if j % 2 else .8); v.append((at[0] + math.cos(a) * q, at[1] + t * h, at[2] + math.sin(a) * q))
    m = n * 2; p.mesh(v, [(i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j) for i in range(4) for j in range(m)] + [tuple(range(4 * m, 5 * m))], 'leaf')
rib((0, 0, 0), .36, 3.5); rib((.85, 1.5, 0), .24, 1.5, 7); rib((-.8, 1.1, 0), .23, 1.3, 7); p.tube([(.2, 1.4, 0), (.6, 1.4, 0), (.85, 1.65, 0)], .2, 'leaf', res=3, bev=2); p.tube([(-.2, 1.0, 0), (-.55, 1.0, 0), (-.8, 1.25, 0)], .19, 'leaf', res=3, bev=2); p.ball((0, 3.55, 0), .14, 'paint', n=8); p.done()
p = Part('rock'); bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1); random.seed(11)
for q in bm.verts: q.co *= random.uniform(.8, 1.12); q.co.z *= .75
me = bpy.data.meshes.new('r'); bm.to_mesh(me); bm.free(); p._add(me, 'wall2', smooth=False); p.done()
