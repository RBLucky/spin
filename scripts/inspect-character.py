import bpy, json
from pathlib import Path
from mathutils import Vector
ROOT = Path(__file__).resolve().parent.parent
name = 'Male_Adult_12'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(ROOT / f'assets-source/characters/{name}/Export/{name}.fbx'), use_anim=False)
result = []
for o in bpy.context.scene.objects:
    entry = dict(name=o.name, type=o.type, parent=o.parent.name if o.parent else None,
                 location=list(o.location), scale=list(o.scale), rotation=list(o.rotation_euler))
    if o.type == 'MESH':
        points = [o.matrix_world @ Vector(v) for v in o.bound_box]
        entry.update(vertices=len(o.data.vertices), faces=len(o.data.polygons), materials=[m.name for m in o.data.materials],
                     bounds=[[min(v[i] for v in points),max(v[i] for v in points)] for i in range(3)])
    if o.type == 'ARMATURE':
        entry['bones'] = [dict(name=b.name, parent=b.parent.name if b.parent else None,
                               head=list(b.head_local), tail=list(b.tail_local)) for b in o.data.bones]
    result.append(entry)
materials = []
for m in bpy.data.materials:
    materials.append(dict(name=m.name, textures=[dict(name=n.image.name, path=n.image.filepath)
       for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image] if m.use_nodes else []))
(ROOT / 'assets-source/characters/rig-inventory.json').write_text(json.dumps(dict(objects=result,materials=materials),indent=2))
print(json.dumps(dict(objects=result,materials=materials),indent=2))
