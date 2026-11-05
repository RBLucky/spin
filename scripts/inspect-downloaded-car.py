"""Inspect supplied vehicle art without executing embedded scripts or saving sources."""
import bpy, json, sys
from pathlib import Path
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
source, output = Path(args[0]).resolve(), Path(args[1]).resolve()
output.mkdir(parents=True, exist_ok=True)
if source.suffix.lower() == '.blend':
    bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
bpy.context.view_layer.update()
objects = []
for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    points = [o.matrix_world @ Vector(v) for v in o.bound_box]
    objects.append({
        'name': o.name, 'parent': o.parent.name if o.parent else None,
        'min': [min(v[i] for v in points) for i in range(3)],
        'max': [max(v[i] for v in points) for i in range(3)],
        'triangles': sum(len(p.vertices)-2 for p in o.data.polygons),
        'materials': [m.name if m else None for m in o.data.materials],
        'modifiers': [{'type': m.type, 'name': m.name} for m in o.modifiers],
        'hidden': o.hide_render,
    })
images = [{'name':i.name,'size':list(i.size),'packed':bool(i.packed_file),
           'path':i.filepath,'exists':Path(bpy.path.abspath(i.filepath)).is_file()}
          for i in bpy.data.images if i.source == 'FILE']
report = {'source': source.name, 'objects': objects, 'images': images,
          'sceneUnit': bpy.context.scene.unit_settings.scale_length}
(output/'inspection.json').write_text(json.dumps(report, indent=2))
print(json.dumps(report))
