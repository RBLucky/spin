import bpy
from mathutils import Vector
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets-source/expansion/e34/original.glb'))
bpy.context.view_layer.update()
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
ps=[o.matrix_world@v.co for o in meshes for v in o.data.vertices]
lo=Vector([min(p[i] for p in ps) for i in range(3)]);hi=Vector([max(p[i] for p in ps) for i in range(3)])
print('VERTEX_BOUNDS',list(lo),list(hi))
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH';sc.display.shading.color_type='TEXTURE';sc.display.shading.show_cavity=True
camdata=bpy.data.cameras.new('Camera');cam=bpy.data.objects.new('Camera',camdata);sc.collection.objects.link(cam)
center=(lo+hi)/2;extent=max(hi-lo)
cam.location=center+Vector((1.3,-1.6,1.7))*extent
cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
camdata.type='ORTHO';camdata.ortho_scale=extent*1.4;sc.camera=cam
sc.render.resolution_x=1000;sc.render.resolution_y=800;sc.render.resolution_percentage=100
sc.render.filepath=str(ROOT/'assets-source/expansion/e34/inspection.png');bpy.ops.render.render(write_still=True)
