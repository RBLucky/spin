"""Prepare downloaded vehicle GLBs as static Yard parked/traffic cars.
Originals stay in ~/Downloads. Each car is merged into one object, flat ground planes are
dropped, the long axis is turned to glTF +Z (Blender -Y), scaled to real length, grounded at
y=0 and decimated. A front three-quarter preview is rendered for orientation review.
Usage: Blender -b --python scripts/prepare-yard-cars.py -- [ids...]
"""
import bpy, sys, math
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix

ROOT = Path(__file__).resolve().parent.parent
DOWNLOADS = Path.home() / 'Downloads'
OUT = ROOT / 'assets-source/yard-cars/prepared'; OUT.mkdir(parents=True, exist_ok=True)
PREVIEW = Path('/private/var/folders/d1/gj7_fkpx6cs0cwx_zdf6cm680000gp/T/opencode/yard-car-previews')
PREVIEW.mkdir(parents=True, exist_ok=True)
wanted = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

# id, source, real length (m), extra yaw in degrees (front correction after review), target triangles
# [, node name kept from a multi-vehicle pack]
CARS = [
  ('csl', '1973_bmw_3.0_csl.glb', 4.63, 0, 20000),
  ('golf-mk1', '1974_volkswagen_golf_mk1_lp.glb', 3.72, 0, 20000),
  ('m1', '1979_bmw_m1.glb', 4.36, 0, 20000),
  ('e30-evo2', '1988_bmw_m3_evolution_ii_e30.glb', 4.35, 0, 20000),
  ('e30-sport-evo', '1990_bmw_m3_sport_evolution_e30.glb', 4.35, 0, 20000),
  ('e30-dtm', '2010_dtm_fiberwerkz_bmw_m3_e30_widebody_kit.glb', 4.40, 0, 20000),
  ('e30-pandem-kit', '2017_pandem_bmw_e30_v1.5_bodykit.glb', 4.40, 0, 20000),
  ('m2-adro', '2023_bmw_m2_g87_adro_carbon_fiber_aero_body_kit.glb', 4.60, 0, 20000),
  ('m2-vorsteiner', '2024_vorsteiner_bmw_g87_m2_vrs_aero_body_kit.glb', 4.60, 0, 20000),
  ('m2-cs', '2026_bmw_m2_cs.glb', 4.58, 0, 20000),
  ('e34-zomboid', '../Projects/upskill/spin/assets-source/expansion/prepared/e34.glb', 4.72, 0, 20000),
  ('e30-baur', 'bmw_cabriolet_baur.glb', 4.33, 0, 20000),
  ('e24', 'bmw_e24_635csi.glb', 4.75, 0, 20000),
  ('e39', 'bmw_e39_free.glb', 4.78, 180, 20000),
  ('e30-1986', 'bmw_m3_coupe_e30_1986.glb', 4.35, 0, 20000),
  ('m5-e34', 'bmw_m5_e34.glb', 4.72, 0, 20000),
  ('2002-turbo', 'bmw_test_1972_2002ti_turbo_special.glb', 4.22, 0, 20000),
  ('crafter', 'volkswagen_crafter.glb', 5.99, 0, 25000),
  ('golf-gti', 'volkswagen_golf_gti_2025.glb', 4.29, 180, 20000),
  # Lengths for these sources follow their real width (about 1.9 m with mirrors); stretching them to a
  # catalogue length made them about 2.4 m wide.
  ('hiace-2005', '2005_toyota_hiace.glb', 4.02, 180, 20000),
  ('hiace-2013', 'low_poly_2013_toyota_hiace.glb', 4.74, 0, 20000),
  ('hiace-h100', '1990_toyota_hiace_h100.glb', 4.69, 0, 20000),
  ('hiace-ambulance', 'toyota_hiace_ambulance.glb', 4.37, 180, 20000),
  ('hilux', 'toyota_hilux.glb', 5.26, 180, 20000),
  ('hilux-1983', 'toyota_hilux_1983.glb', 4.69, 0, 20000),
  ('corolla-e80', 'low-poly_toyota_corolla_e80_sedan.glb', 4.14, 0, 20000),
  ('lowpoly-sedan', 'lowpoly_sedan__wagon.glb', 4.30, 0, 20000, 'body_sedan'),
  ('lowpoly-wagon', 'lowpoly_sedan__wagon.glb', 4.35, 0, 20000, 'body_wagon'),
  ('isuzu-elf', '2006_isuzu_elf.glb', 7.19, 180, 25000),
  ('defender-130', 'land_rover_defender_130_outbound_custom_2024.glb', 5.36, 0, 25000),
  ('range-rover-svr', '2016_mansory_range_rover_sport_svr.glb', 4.88, 0, 20000),
  ('triple-e', 'triple_e_commander.glb', 9.50, 180, 25000),
  ('land-cruiser', '4x4_off-_road_hajwala_pack.glb', 4.95, 0, 20000, 'land_cruiser_vxr'),
  ('patrol', '4x4_off-_road_hajwala_pack.glb', 5.17, 0, 20000, 'nissan_patrol_vtc'),
  ('g65', '4x4_off-_road_hajwala_pack.glb', 4.66, 0, 20000, 'mercedes-benz_g_65_amg'),
  ('sierra', '4x4_off-_road_hajwala_pack.glb', 5.40, 0, 20000, 'gmc_sierra_grande_454_pickup'),
]
# Trucks, motorhomes and the high-roof ambulance are taller than they are wide; keep their glTF up axis.
TALL = {'isuzu-elf', 'triple-e', 'hiace-ambulance'}

def meshes(): return [o for o in bpy.context.scene.objects if o.type == 'MESH']
def bounds(objs):
  ps = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
  return (Vector([min(p[i] for p in ps) for i in range(3)]), Vector([max(p[i] for p in ps) for i in range(3)]))
def triangles(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def prepare(id, source, length, yaw, target, keep=None):
  bpy.ops.wm.read_factory_settings(use_empty=True)
  bpy.ops.import_scene.gltf(filepath=str((DOWNLOADS / source).resolve()))
  bpy.context.view_layer.update()
  if keep:
    # Packs hold several vehicles side by side; keep only the meshes under the named node.
    def under(o):
      while o:
        if keep in o.name: return True
        o = o.parent
      return False
    for o in meshes():
      if not under(o): bpy.data.objects.remove(o, do_unlink=True)
    if not meshes(): raise RuntimeError(f'no meshes under {keep}')
  objs = meshes()
  low, high = bounds(objs); size = high - low
  # Drop flat showroom/ground planes covering most of the footprint.
  dropped = []
  for o in objs:
    a, b = bounds([o]); s = b - a
    if s.z < .02 * max(s.x, s.y) and s.x * s.y > .6 * size.x * size.y and a.z <= low.z + .05 * size.z:
      dropped.append(o.name); bpy.data.objects.remove(o, do_unlink=True)
  objs = meshes()
  # Bake world transforms, detach from empties and merge into one object.
  for o in objs:
    world = o.matrix_world.copy()
    o.data = o.data.copy(); o.data.transform(world)
    o.parent = None; o.matrix_world = Matrix.Identity(4)
  for o in list(bpy.context.scene.objects):
    if o.type != 'MESH': bpy.data.objects.remove(o, do_unlink=True)
  objs = meshes()
  bpy.ops.object.select_all(action='DESELECT')
  for o in objs: o.select_set(True)
  bpy.context.view_layer.objects.active = objs[0]
  if len(objs) > 1: bpy.ops.object.join()
  car = bpy.context.view_layer.objects.active; car.name = 'Car'
  low, high = bounds([car]); size = high - low
  # Upright: the smallest extent should be height (Blender Z).
  if id in TALL: pass
  elif size.y < size.z and size.y < size.x: car.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
  elif size.x < size.z and size.x < size.y: car.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
  # Extent alone cannot tell nose-up from nose-down sources; reviewed previews flip these.
  if id in {'m2-cs'}: car.data.transform(Matrix.Rotation(math.pi, 4, 'X'))
  # Packs park cars at an angle; turn the footprint to its tightest axis-aligned box first.
  co = np.empty(len(car.data.vertices) * 3, dtype=np.float32); car.data.vertices.foreach_get('co', co)
  xy = co.reshape(-1, 3)[:, :2]
  def area(a):
    c, s = math.cos(a), math.sin(a); r = xy @ np.array([[c, s], [-s, c]], dtype=np.float32)
    e = r.max(0) - r.min(0); return float(e[0] * e[1])
  best = min((math.radians(d / 2) for d in range(-90, 90)), key=area)
  if area(best) < .97 * area(0): car.data.transform(Matrix.Rotation(best, 4, 'Z'))
  low, high = bounds([car]); size = high - low
  # Long axis along Blender Y (glTF Z).
  if size.x > size.y: car.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
  if yaw: car.data.transform(Matrix.Rotation(math.radians(yaw), 4, 'Z'))
  low, high = bounds([car]); size = high - low
  s = length / size.y
  centre = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
  car.data.transform(Matrix.Diagonal((s, s, s, 1)) @ Matrix.Translation(-centre))
  before = triangles(car)
  if before > target:
    mod = car.modifiers.new('Decimate', 'DECIMATE'); mod.ratio = target / before
    bpy.ops.object.modifier_apply(modifier=mod.name)
  after = triangles(car)
  for im in bpy.data.images:
    if im.size[0] and max(im.size) > 1024:
      f = 1024 / max(im.size); im.scale(round(im.size[0] * f), round(im.size[1] * f))
  low, high = bounds([car]); size = high - low
  print('PREPARED_CAR', id, 'size %.2fx%.2fx%.2f' % tuple(size), 'tris', before, '->', after,
    'dropped', dropped, flush=True)
  bpy.ops.object.select_all(action='SELECT')
  bpy.ops.export_scene.gltf(filepath=str(OUT / (id + '.glb')), export_format='GLB',
    export_animations=False, export_cameras=False, export_lights=False, export_yup=True, export_apply=True)
  # Preview from the front-right three-quarter: glTF +Z front = Blender -Y.
  scene = bpy.context.scene
  scene.render.engine = 'BLENDER_WORKBENCH'
  scene.display.shading.color_type = 'TEXTURE'; scene.display.shading.light = 'STUDIO'
  scene.render.resolution_x, scene.render.resolution_y = 480, 300
  cam_data = bpy.data.cameras.new('Preview'); cam = bpy.data.objects.new('Preview', cam_data)
  scene.collection.objects.link(cam); scene.camera = cam
  cam.location = (4.5, -7.5, 2.6)
  cam.rotation_euler = (Vector((0, 0, .6)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
  scene.render.filepath = str(PREVIEW / (id + '.png'))
  bpy.ops.render.render(write_still=True)

for row in CARS:
  if wanted and row[0] not in wanted: continue
  try: prepare(*row)
  except Exception as error: print('PREPARE_FAILED', row[0], repr(error), flush=True)
