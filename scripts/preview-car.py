"""Offline art inspection of the prepared glTF; not a browser/game screenshot."""
import bpy, math
from pathlib import Path
from mathutils import Vector

root=Path(__file__).resolve().parent.parent
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(root/'assets-source/e30/prepared.glb'))
scene=bpy.context.scene
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=1200
scene.render.resolution_y=800
scene.render.resolution_percentage=100
world=bpy.data.worlds.new('Preview HDR')
world.use_nodes=True
nodes=world.node_tree.nodes
env=nodes.new('ShaderNodeTexEnvironment')
env.image=bpy.data.images.load(str(root/'public/assets/surfaces/afternoon.hdr'))
world.node_tree.links.new(env.outputs['Color'],nodes['Background'].inputs['Color'])
nodes['Background'].inputs['Strength'].default_value=.7
scene.world=world
bpy.ops.mesh.primitive_plane_add(size=200)
floor=bpy.context.object
floor.location.z=-.005
mat=bpy.data.materials.new('Preview floor')
mat.diffuse_color=(.12,.13,.14,1)
floor.data.materials.append(mat)
bpy.ops.object.light_add(type='AREA',location=(0,-2,6))
bpy.context.object.data.energy=700
bpy.context.object.data.shape='DISK'
bpy.context.object.data.size=5
bpy.ops.object.camera_add()
camera=bpy.context.object
camera.data.lens=52
scene.camera=camera
for name,location,target in [
    ('front',(5,-7,3),(0,0,.7)),
    ('window',(3.5,-.25,1.6),(.4,-.05,1)),
    ('rear',(-5,7,2.7),(0,0,.7)),
]:
    camera.location=location
    camera.rotation_euler=(Vector(target)-camera.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(root/f'assets-source/e30/preview-{name}.png')
    bpy.ops.render.render(write_still=True)
