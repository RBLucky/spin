"""Render actual exported skin samples in neutral inspection colours, from two sides.
Usage: Blender --background --factory-startup --python scripts/render-animation-review.py -- e30
Orange = driver; blue = passenger. Frames are samples, not continuous collision coverage.
"""
import bpy, json, sys
from pathlib import Path
import numpy as np
from mathutils import Vector

root = Path(__file__).resolve().parent.parent
car = sys.argv[sys.argv.index('--') + 1]
detail = '--detail' in sys.argv
selected = set(map(int, sys.argv[sys.argv.index('--frames') + 1].split(','))) if '--frames' in sys.argv else None
folder = root / 'assets-source/characters/animation-review' / car
data = json.loads((folder / 'review.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)

def coords(values):
    p = np.asarray(values, dtype=np.float32).reshape(-1, 3)
    return np.column_stack((p[:, 0], -p[:, 2], p[:, 1]))

def mesh(name, points, faces, color):
    geom = bpy.data.meshes.new(name)
    geom.from_pydata(points, [], faces)
    geom.update()
    obj = bpy.data.objects.new(name, geom)
    bpy.context.collection.objects.link(obj)
    obj.color = (*color, 1)
    for p in geom.polygons:
        p.use_smooth = True
    return obj

for shell in data['shell']:
    # Keep glazing visible as solid geometry: clipping must not hide behind transparency.
    mesh(shell['name'], coords(shell['positions']), shell['faces'], (.45, .47, .5))
actors = []
for i, skin in enumerate(data['skins']):
    points = coords(np.fromfile(folder / data['frames'][0]['files'][i], dtype='<f4'))
    actors.append(mesh(f'actor-{i}', points, skin['faces'], skin['color']))
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.light = 'STUDIO'
scene.display.shading.color_type = 'OBJECT'
scene.display.shading.show_shadows = True
scene.display.shading.show_cavity = True
scene.display.shading.cavity_type = 'BOTH'
scene.display.shading.background_type = 'WORLD'
scene.world = bpy.data.worlds.new('Inspection background')
scene.world.color = (.08, .08, .08)
scene.render.resolution_x = 640
scene.render.resolution_y = 480
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
bpy.ops.object.camera_add()
camera = bpy.context.object
camera.data.type = 'ORTHO'
scene.camera = camera
manifest = []
for n, frame in enumerate(data['frames']):
    if selected is not None:
        if n not in selected:
            continue
    elif detail and n < 35 and n not in [2, 4, 6, 8, 11, 13, 15, 24, 26, 27, 28, 30, 31]:
        continue
    for i, obj in enumerate(actors):
        points = coords(np.fromfile(folder / frame['files'][i], dtype='<f4'))
        obj.data.vertices.foreach_set('co', points.ravel())
        obj.data.update()
        obj.hide_render = frame['passengerOnly'] and i == 0
    for side in [-1, 1]:
        passenger = frame['passengerOnly']
        # Passenger closeup and elevated reverse view; paired actors use opposite sides.
        camera.location = (-5 if passenger else side*5, side*-3, 3.4 if side == 1 else 1.8)
        target = Vector((-1 if passenger else 0, -.35, 1.0))
        camera.rotation_euler = (target-camera.location).to_track_quat('-Z', 'Y').to_euler()
        camera.data.ortho_scale = 3.8 if passenger else 5.5
        if detail:
            actor = actors[1 if passenger or side == -1 else 0]
            points = np.array([v.co[:] for v in actor.data.vertices])
            target = Vector((points.min(axis=0) + points.max(axis=0)) / 2)
            offset = Vector((-5, 0, .25) if passenger and side == -1 else
                            (-4, -4, 2.5) if passenger else (side*5, -1, 1))
            camera.location = target + offset
            rotation = (-offset).to_track_quat('-Z', 'Y')
            camera.rotation_euler = rotation.to_euler()
            local = points @ np.array(rotation.to_matrix())
            span = local.max(axis=0) - local.min(axis=0)
            camera.data.ortho_scale = max(span[0], span[1]*4/3, 1.6)*1.2
        file = f"{'detail-' if detail else ''}{n:03d}-{side}.png"
        scene.render.filepath = str(folder / file)
        bpy.ops.render.render(write_still=True)
        manifest.append({'file': file, 'label': f"{car} | {frame['label']} | view {side}"})
(folder / ('detail-renders.json' if detail else 'renders.json')).write_text(json.dumps(manifest, indent=2))
print(f'Rendered {len(manifest)} inspection views for {car}')
