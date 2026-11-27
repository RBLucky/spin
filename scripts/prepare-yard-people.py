"""Prepare the citizen NPC pack (14 static, unrigged people) as Yard pedestrians.
Originals stay in ~/Downloads. Each citizen's body and head are joined into one mesh, centred and
grounded at z=0, facing glTF +Z (Blender -Y). The A-pose arms are lowered about the shoulders, and
two relative shape keys swing legs and arms: `stride` and `stride-mirror` are the two walking
extremes, 0 is standing. A front (standing) and side (mid-stride) preview is rendered for review.
Usage: Blender -b --factory-startup --python scripts/prepare-yard-people.py
"""
import bpy, math
import numpy as np
from pathlib import Path
from mathutils import Matrix

ROOT = Path(__file__).resolve().parent.parent
SRC = Path.home() / 'Downloads/citizen_npc_pack_1_character_lowpoly_mobile.glb'
OUT = ROOT / 'assets-source/yard-people'; OUT.mkdir(parents=True, exist_ok=True)
PREVIEW = Path('/private/var/folders/d1/gj7_fkpx6cs0cwx_zdf6cm680000gp/T/opencode/yard-car-previews')
PREVIEW.mkdir(parents=True, exist_ok=True)
HANG = math.radians(6)                          # arms rest this far from vertical
LEG, ARM = math.radians(16), math.radians(14)   # stride extremes

def smooth(e0, e1, x):
  t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

def swing(a, b, pa, pb, angle):
  """Rotate points (a, b) about (pa, pb); positive angle turns a downward-pointing limb towards -a."""
  da, db = a - pa, b - pb
  c, s = np.cos(angle), np.sin(angle)
  return pa + da * c + db * s, pb + db * c - da * s

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(SRC))
bpy.context.view_layer.update()
roots = sorted((o for o in bpy.data.objects if o.type == 'EMPTY' and o.name.startswith('Citizen 00amza_')),
               key=lambda o: o.name)
if len(roots) != 14: raise RuntimeError(f'expected 14 citizens, found {len(roots)}')

people = []
for i, root in enumerate(roots, 1):
  parts = [o for o in root.children_recursive if o.type == 'MESH']
  for o in parts:
    world = o.matrix_world.copy(); o.parent = None; o.matrix_world = Matrix.Identity(4); o.data.transform(world)
  bpy.ops.object.select_all(action='DESELECT')
  for o in parts: o.select_set(True)
  bpy.context.view_layer.objects.active = parts[0]
  if len(parts) > 1: bpy.ops.object.join()
  person = bpy.context.view_layer.objects.active
  person.name = person.data.name = f'citizen-{i:02d}'

  n = len(person.data.vertices)
  co = np.empty(n * 3, dtype=np.float64); person.data.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
  lo, hi = co.min(0), co.max(0)
  co[:, 0] -= (lo[0] + hi[0]) / 2; co[:, 1] -= (lo[1] + hi[1]) / 2; co[:, 2] -= lo[2]
  H = co[:, 2].max()
  x, y, z = co[:, 0], co[:, 1], co[:, 2]

  # Arms: vertices outside the shoulder line, between waist and just above the shoulder pivot.
  xs, zs = .11 * H, .81 * H
  arm_w = np.zeros(n); side_of = np.sign(x)
  angles = []
  for side in (1, -1):
    sx = x * side
    band = smooth(.4 * H, .44 * H, z) * smooth(zs + .1, zs + .04, z)
    w = smooth(xs, xs + .06, sx) * band
    arm = w > .5
    if not arm.any(): angles.append(0); continue
    hand = co[arm][np.argmax(sx[arm])]
    angle = math.atan2(hand[0] * side - xs, zs - hand[2]) - HANG
    angles.append(round(math.degrees(angle), 1))
    arm_w = np.where(side_of == side, np.maximum(arm_w, w), arm_w)
    if angle <= 0: continue
    # Positive angle swings the outward-raised arm back in towards the body (-sx).
    a, b = swing(sx, z, xs, zs, angle * w)
    x = np.where(side_of == side, a * side, x); z = np.where(side_of == side, b, z)
  co = np.stack([x, y, z], 1)

  # Stride: the +X leg steps forward (-Y) while the +X arm swings back; `stride-mirror` swaps sides.
  # Two keys rather than a negative weight, which would push the feet below the ground.
  hz = .52 * H
  leg = smooth(hz, hz - .08, co[:, 2]) * np.clip(co[:, 0] / .04, -1, 1)
  arm = -np.sign(co[:, 0]) * arm_w
  def pose(sign):
    ly, lz = swing(co[:, 1], co[:, 2], 0, hz, sign * LEG * leg)
    ay, az = swing(ly, lz, 0, zs, sign * ARM * arm)
    return np.stack([co[:, 0], ay, az], 1)

  person.data.vertices.foreach_set('co', co.astype(np.float32).ravel())
  person.data.update()
  person.shape_key_add(name='Basis', from_mix=False)
  for name, sign in (('stride', 1), ('stride-mirror', -1)):
    person.shape_key_add(name=name, from_mix=False).data.foreach_set('co', pose(sign).astype(np.float32).ravel())
  tris = sum(len(p.vertices) - 2 for p in person.data.polygons)
  print('PREPARED_PERSON', person.name, 'height', round(H, 2), 'width', round(float(np.ptp(co[:, 0])), 2),
        'tris', tris, 'arm lowered (deg +x/-x)', angles, 'mats', len(person.data.materials))
  people.append(person)

for o in list(bpy.data.objects):
  if o not in people: bpy.data.objects.remove(o, do_unlink=True)

# Previews: a row of standing people from the front, then mid-stride from the side.
scene = bpy.context.scene
scene.render.engine = 'BLENDER_WORKBENCH'
scene.display.shading.color_type = 'TEXTURE'
scene.render.resolution_x, scene.render.resolution_y = 1800, 420
for k, p in enumerate(people): p.location.x = (k - 6.5) * 1.0
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 14.5
cam.location = (0, -20, .95); cam.rotation_euler = (math.pi / 2, 0, 0)
scene.render.filepath = str(PREVIEW / 'people-prepared-front.png'); bpy.ops.render.render(write_still=True)
for p in people: p.data.shape_keys.key_blocks['stride'].value = 1
for k, p in enumerate(people): p.location.x, p.location.y = 0, (k - 6.5) * 1.0
cam.location = (20, 0, .95); cam.rotation_euler = (math.pi / 2, 0, math.pi / 2)
scene.render.filepath = str(PREVIEW / 'people-prepared-stride.png'); bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(cam, do_unlink=True)
for p in people:
  p.data.shape_keys.key_blocks['stride'].value = 0; p.location = (0, 0, 0)

bpy.ops.export_scene.gltf(filepath=str(OUT / 'citizens.glb'), export_format='GLB', export_yup=True,
                          export_morph=True, export_morph_normal=True, export_animations=False)
print('EXPORTED_PEOPLE', OUT / 'citizens.glb', len(people))
