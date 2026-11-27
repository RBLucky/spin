"""Bake prepared Yard cars into vertex-coloured LODs with three material groups for instanced use.
Reads assets-source/yard-cars/prepared/<id>.glb (already scaled, grounded, nose on glTF +Z).
Per face, the base colour (factor x texture at the face UV, sRGB->linear) is written to a linear
colour attribute, and the face is assigned to a group: YardPaint (paint, plastic, trim, interior),
YardChrome (polished metal) or YardGlass. The runtime builds one material per group, so each car
model draws in at most three calls per LOD while chrome and glass keep their sheen.
Usage: Blender -b --python scripts/bake-yard-car-lods.py -- [ids...]
"""
import bpy, bmesh, sys
import numpy as np
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'assets-source/yard-cars/prepared'
OUT = ROOT / 'assets-source/yard-cars/lod'; OUT.mkdir(parents=True, exist_ok=True)
# Only the mid LOD bakes here; scripts/build-yard-cars.mjs simplifies it into the far LOD.
LODS = (('mid', 6000),)
GLASS = np.array((.012, .016, .02))
GROUPS = ('YardPaint', 'YardChrome', 'YardGlass')
PAINT, CHROME, GLASS_GROUP = range(3)
ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def linear(c): return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

def look(material):
    """(rgb factor, image or None, group) for a material's Principled base colour."""
    if not material or not material.use_nodes: return (np.full(3, .5), None, PAINT)
    name = material.name.lower()
    for node in material.node_tree.nodes:
        if node.type != 'BSDF_PRINCIPLED': continue
        socket = node.inputs['Base Color']
        factor = np.array(socket.default_value[:3]); image = None
        stack = [l.from_node for l in socket.links]
        while stack and image is None:
            n = stack.pop()
            if n.type == 'TEX_IMAGE': image = n.image
            else: stack += [l.from_node for s in n.inputs for l in s.links]
        if image is not None and socket.links and socket.links[0].from_node.type == 'TEX_IMAGE': factor = np.ones(3)
        alpha = node.inputs['Alpha'].default_value
        transmission = node.inputs.get('Transmission Weight') or node.inputs.get('Transmission')
        if alpha < .6 or (transmission is not None and transmission.default_value > .5) \
                or 'glass' in name or 'window' in name:
            return (factor, image, GLASS_GROUP)
        metal = node.inputs['Metallic'].default_value; rough = node.inputs['Roughness'].default_value
        # Sketchfab exports often mark textured parts metal=1; only untextured polished parts are chrome.
        chrome = 'chrome' in name or (image is None and metal >= .9 and rough <= .12 and factor.mean() > .2)
        return (factor, image, CHROME if chrome else PAINT)
    return (np.full(3, .5), None, PAINT)

def bounds(mesh):
    co = np.empty(len(mesh.vertices) * 3, dtype=np.float32); mesh.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3); return co.min(0), co.max(0)

cache = {}
def pixels(image):
    if image.name not in cache:
        w, h = image.size
        if not w or not h: cache[image.name] = None
        else:
            data = np.empty(w * h * 4, dtype=np.float32); image.pixels.foreach_get(data)
            arr = data.reshape(h, w, 4)[:, :, :3]
            srgb = image.colorspace_settings.name.lower().startswith('srgb') and not image.is_float
            cache[image.name] = (w, h, linear(arr) if srgb else arr)
    return cache[image.name]

def bake(id):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(SRC / (id + '.glb')))
    cache.clear()
    shared = [bpy.data.materials.new(name) for name in GROUPS]
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    counts = [0, 0, 0]
    for o in objs:
        mesh = o.data
        uv = mesh.uv_layers.active.data if mesh.uv_layers.active else None
        attr = mesh.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        looks, groups = {}, []
        for p in mesh.polygons:
            mat = o.material_slots[p.material_index].material if o.material_slots else None
            key = mat.name if mat else '-'
            if key not in looks: looks[key] = look(mat)
            factor, image, group = looks[key]
            rgb = GLASS if group == GLASS_GROUP else factor
            if group != GLASS_GROUP and image is not None and uv is not None:
                px = pixels(image)
                if px:
                    w, h, arr = px
                    u = sum(uv[i].uv[0] for i in p.loop_indices) / len(p.loop_indices)
                    v = sum(uv[i].uv[1] for i in p.loop_indices) / len(p.loop_indices)
                    rgb = factor * arr[int((v % 1) * (h - 1)), int((u % 1) * (w - 1))]
            c = (*np.clip(rgb, 0, 1), 1)
            for i in p.loop_indices: attr.data[i].color = c
            groups.append(group); counts[group] += 1
        mesh.color_attributes.active_color = attr
        mesh.materials.clear()
        for m in shared: mesh.materials.append(m)
        for p, group in zip(mesh.polygons, groups): p.material_index = group
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1: bpy.ops.object.join()
    car = bpy.context.view_layer.objects.active
    for uvl in list(car.data.uv_layers): car.data.uv_layers.remove(uvl)
    base = car.data.copy()
    print('BAKED_GROUPS', id, dict(zip(GROUPS, counts)), flush=True)
    # Each LOD decimates the previous one: one big collapse straight to 1.2k tears wheels and
    # trim into spikes below the ground and above the roof.
    # Unwelded seams and one-sided collapses are what tear; weld once and decimate symmetrically.
    weld = bmesh.new(); weld.from_mesh(base)
    bmesh.ops.remove_doubles(weld, verts=weld.verts, dist=.0005); weld.to_mesh(base); weld.free()
    tris = lambda m: sum(len(p.vertices) - 2 for p in m.polygons)
    source, limits = base, bounds(base)
    for lod, target in LODS:
        before = tris(source)
        # A LOD that still tears retries gentler rather than shipping spikes.
        for attempt in (target, target * 1.6, target * 2.5):
            car.data = source.copy()
            if before > attempt:
                mod = car.modifiers.new('Decimate', 'DECIMATE'); mod.ratio = attempt / before
                mod.use_symmetry = True; mod.symmetry_axis = 'X'
                bpy.ops.object.modifier_apply(modifier=mod.name)
            low, high = bounds(car.data)
            if not ((low < limits[0] - .05).any() or (high > limits[1] + .05).any()): break
        else:
            raise RuntimeError(f'{lod} LOD spikes outside the car: {low} {high} vs {limits[0]} {limits[1]}')
        after = tris(car.data)
        source = car.data
        bpy.ops.object.select_all(action='SELECT')
        options = dict(filepath=str(OUT / f'{id}-{lod}.glb'), export_format='GLB', export_animations=False,
            export_cameras=False, export_lights=False, export_yup=True, export_apply=True, export_texcoords=False)
        try: bpy.ops.export_scene.gltf(**options, export_vertex_color='ACTIVE')
        except TypeError: bpy.ops.export_scene.gltf(**options, export_colors=True)
        print('BAKED_LOD', id, lod, before, '->', after, flush=True)

for f in sorted(SRC.glob('*.glb')):
    if ids and f.stem not in ids: continue
    try: bake(f.stem)
    except Exception as error: print('BAKE_FAILED', f.stem, repr(error), flush=True)
