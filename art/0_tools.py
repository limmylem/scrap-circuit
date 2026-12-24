# Helpers for the Blender parts kit. Coordinates are the game's: x right, y up, z forward.
import bpy, bmesh, math, random
from mathutils import Vector, Matrix, Euler
PI = math.pi
def P(x, y, z): return Vector((x, -z, y))
COL = dict(paint='#ff2f62', accent='#3fe0c5', trim='#fff3e2', dark='#20222f', metal='#c9ceda', block='#6d7488', gold='#e8a83f', pipe='#b58f78', rubber='#1a1b21', rim='#eef1f8', seat='#2a2c48', suit='#363c8c', helmet='#fff6ea', visor='#0f1126', lightF='#fff0c4', lightR='#ff1f3c', wall='#5a62b8', wall2='#3a3f7c', window='#ffcf7e', shade='#20264f', leaf='#2f7d72', trunk='#4a3a55')
def mat(n):
    m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n); m.use_nodes = True; c = [((int(COL[n][i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)] + [1]
        b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = c; m.diffuse_color = c
        b.inputs['Metallic'].default_value = .8 if n in ('metal', 'gold', 'pipe') else 0; b.inputs['Roughness'].default_value = .3 if n in ('metal', 'gold', 'paint', 'accent', 'helmet', 'visor') else .7
    return m
class Part:  # a named group of pieces that becomes one mesh in the kit
    def __init__(s, name): s.name, s.objs = name, []
    def _add(s, me, role, bevel=0, sub=0, smooth=True, seg=3):
        o = bpy.data.objects.new(s.name + '_piece', me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(role))
        if bevel: m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = seg; m.limit_method = 'ANGLE'; m.angle_limit = .6; m.harden_normals = False
        if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub
        for p in me.polygons: p.use_smooth = smooth
        s.objs.append(o); return o
    def mesh(s, v, f, role, **k): me = bpy.data.meshes.new('m'); me.from_pydata([P(*a) for a in v], [], f); me.update(); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); return s._add(me, role, **k)
    def box(s, c, size, role, rot=(0, 0, 0), bevel=.01, taper=1, **k): # taper narrows the top
        w, h, d = [a / 2 for a in size]; R = Euler(rot).to_matrix(); v = []
        for y in (-h, h):
            t = taper if y > 0 else 1
            for x, z in ((-w, -d), (w, -d), (w, d), (-w, d)): v.append(tuple(Vector(c) + R @ Vector((x * t, y, z * t))))
        return s.mesh(v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], role, bevel=bevel, **k)
    def loft(s, sec, role, n=16, axis='z', sub=1, at=(0, 0, 0), rot=(0, 0, 0), **k): # sec: (z, y, w, h, squareness[, x])
        v, f = [], []; R = Euler(rot).to_matrix()
        for q in sec:
            z, y, w, h, e = q[:5]; x0 = q[5] if len(q) > 5 else 0
            for j in range(n):
                a = (j + .5) / n * 2 * PI; c, d = math.cos(a), math.sin(a); g = 2 / e
                p = Vector((x0 + math.copysign(abs(c) ** g, c) * w / 2, y + math.copysign(abs(d) ** g, d) * h / 2, z)); v.append(tuple(Vector(at) + R @ (p if axis == 'z' else Vector((p.x, p.z, -p.y)))))
        for i in range(len(sec) - 1):
            for j in range(n): f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        f += [tuple(range(n)), tuple(range((len(sec) - 1) * n, len(sec) * n))]; return s.mesh(v, f, role, sub=sub, **k)
    def tube(s, pts, r, role, closed=False, res=6, bev=5, poly=False):
        cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = bev; cu.resolution_u = res; cu.use_fill_caps = True
        sp = cu.splines.new('POLY' if poly else 'BEZIER')
        if poly: sp.points.add(len(pts) - 1); [setattr(q, 'co', (*P(*p), 1)) for q, p in zip(sp.points, pts)]
        else:
            sp.bezier_points.add(len(pts) - 1)
            for q, p in zip(sp.bezier_points, pts): q.co = P(*p); q.handle_left_type = q.handle_right_type = 'AUTO'
        sp.use_cyclic_u = closed; o = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); me.materials.clear(); return s._add(me, role)
    def spin(s, prof, role, at=(0, 0, 0), axis='y', n=48, rot=None, bevel=0, cap=True): # prof: (radius, height) turned around an axis
        R = Euler(rot).to_matrix() if rot else {'y': Matrix.Identity(3), 'z': Euler((PI / 2, 0, 0)).to_matrix(), 'x': Euler((0, 0, -PI / 2)).to_matrix()}[axis]; v, f, m = [], [], len(prof)
        for r, h in prof:
            for j in range(n): a = j / n * 2 * PI; v.append(tuple(Vector(at) + R @ Vector((math.cos(a) * max(r, 1e-4), h, math.sin(a) * max(r, 1e-4)))))
        for i in range(m - 1):
            for j in range(n): f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        if cap and prof[0] != prof[-1]: f += [tuple(range(n)), tuple(range((m - 1) * n, m * n))]
        o = s.mesh(v, f, role, bevel=bevel); return o
    def cyl(s, at, r, h, role, axis='y', n=28, bevel=.004, r2=None, rot=None): return s.spin([(r, -h / 2), (r2 if r2 is not None else r, h / 2)], role, at, axis, n, rot, bevel)
    def ball(s, at, r, role, scale=(1, 1, 1), n=32): return s.spin([(math.sin(i / 16 * PI) * r, -math.cos(i / 16 * PI) * r) for i in range(17)], role, at, 'y', n) if scale == (1, 1, 1) else s.loft([(-math.cos(i / 8 * PI) * r * scale[2], 0, max(.002, math.sin(i / 8 * PI) * 2 * r * scale[0]), max(.002, math.sin(i / 8 * PI) * 2 * r * scale[1]), 2) for i in range(9)], role, at=at)
    def text(s, t, size, role, at, rot=(0, 0, 0), depth=.004): # rot in Blender space
        cu = bpy.data.curves.new('x', 'FONT'); cu.body = t; cu.size = size; cu.extrude = depth; cu.align_x = cu.align_y = 'CENTER'; cu.resolution_u = 3; cu.font = FONT
        o = bpy.data.objects.new('x', cu); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); me.transform(Matrix.Translation(P(*at)) @ Euler(rot).to_matrix().to_4x4()); me.materials.clear(); return s._add(me, role, smooth=False)
    def done(s): # merge pieces, keep materials, sharp edges by angle
        old = bpy.data.objects.get(s.name)
        if old: bpy.data.objects.remove(old)
        dg = bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); bm = bmesh.new(); mats = []
        for o in s.objs:
            me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); r = o.data.materials[0]; i = mats.index(r) if r in mats else (mats.append(r) or len(mats) - 1); a = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
            for f in bm.faces[a:]: f.material_index = i
            bpy.data.objects.remove(o)
        me = bpy.data.meshes.new(s.name); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; me.use_auto_smooth = True; me.auto_smooth_angle = .75
        o = bpy.data.objects.new(s.name, me); bpy.context.scene.collection.objects.link(o); print(s.name, len(me.polygons)); return o
FONT = bpy.data.fonts.get('Kit') or bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') if __import__('os').path.exists('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf') else None
if FONT: FONT.name = 'Kit'
def rounded_tri(r0, k, n=48): return [(math.cos(a) * (r0 + k * math.cos(2 * a)), math.sin(a) * (r0 + k * math.cos(2 * a))) for a in [i / n * 2 * PI for i in range(n)]]
def slab(p, outline, z0, z1, role, bevel=.02): n = len(outline); p.mesh([(x, y, z) for z in (z0, z1) for x, y in outline], [tuple(range(n)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], role, bevel=bevel, seg=2)
