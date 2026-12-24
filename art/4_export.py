# Bake soft contact shading into the vertices with Cycles, then write the kit (full detail and a lighter copy).
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 40; sc.render.bake.target = 'VERTEX_COLORS'
if not sc.world: sc.world = bpy.data.worlds.new('w')
WORLD = ('storey0', 'storey1', 'storey2', 'shop', 'roof', 'lamp', 'pine', 'oak', 'cactus', 'rock')
def bake(o):
    me = o.data; [me.color_attributes.remove(c) for c in list(me.color_attributes)]; me.color_attributes.new('AO', 'BYTE_COLOR', 'POINT'); me.color_attributes.active_color_index = 0; me.color_attributes.render_color_index = 0
    [setattr(q, 'hide_render', q is not o) for q in bpy.data.objects]; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; sc.world.light_settings.distance = max(o.dimensions) * .28; bpy.ops.object.bake(type='AO')
for o in list(bpy.data.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o); continue
    o.location = (0, 0, 0); o.scale = (1, 1, 1)
bpy.context.view_layer.update(); parts = list(bpy.data.objects); [bake(o) for o in parts]; [setattr(o, 'hide_render', False) for o in parts]
# Far copies of the plants and lamps are thinned automatically.
for n, r in (('oak', .3), ('cactus', .2), ('lamp', .15)):
    o = bpy.data.objects[n].copy(); o.data = o.data.copy(); o.name = n + '_far'; sc.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r; bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; parts.append(o)
scenery = lambda o: o.name.replace('_far', '') in WORLD
def save(name, which, ratio=None):
    bpy.ops.object.select_all(action='DESELECT'); mods = []
    for o in parts:
        if which(o): 
            o.select_set(True)
            if ratio and len(o.data.polygons) > 300: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; mods.append((o, m))
    bpy.ops.export_scene.gltf(filepath=OUT + name, export_format='GLB', use_selection=True, export_apply=True, export_colors=True, export_yup=True, export_texcoords=False, export_materials='EXPORT', export_animations=False); [o.modifiers.remove(m) for o, m in mods]
save('kart.glb', lambda o: not scenery(o), .5); save('kart_lite.glb', lambda o: not scenery(o) and not o.name.startswith('p_'), .15); save('world.glb', scenery)
bpy.ops.wm.save_as_mainfile(filepath=SRC + 'scrap_circuit_kit.blend', compress=True); print('exported')
