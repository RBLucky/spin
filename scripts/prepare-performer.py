"""Prepare an explicitly selected neutral-pose scanned performer with PBR maps.
Keep source FBX, topology, weights and twist bones; never save over the original.
Usage: Blender -b --disable-autoexec --python-exit-code 1 --python ... -- source.fbx id
"""
import bpy, sys, json
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
args=sys.argv[sys.argv.index('--')+1:]
source=Path(args[0]).resolve()
identifier=args[1]
if not identifier.replace('-','').isalnum():raise ValueError('Invalid asset ID')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(source),use_anim=False)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
for obj in bpy.context.scene.objects:obj.animation_data_clear()
arm.data.pose_position='REST'
textures=source.parent/'tex'
stem=source.stem.split('_zup')[0].split('_yup')[0]
def image(suffix, color=False):
    path=textures/(stem+suffix+'.jpg')
    if not path.exists():raise FileNotFoundError(path)
    im=bpy.data.images.load(str(path),check_existing=True)
    im.colorspace_settings.name='sRGB' if color else 'Non-Color'
    if max(im.size)>2048:
        f=2048/max(im.size);im.scale(round(im.size[0]*f),round(im.size[1]*f))
    return im
mat=bpy.data.materials.new(identifier+'_PBR')
mat.use_nodes=True
n=mat.node_tree.nodes;links=mat.node_tree.links
shader=n.get('Principled BSDF')
shader.inputs['Specular IOR Level'].default_value=.3
base=n.new('ShaderNodeTexImage');base.image=image('_dif',True)
links.new(base.outputs['Color'],shader.inputs['Base Color'])
normal=n.new('ShaderNodeTexImage');normal.image=image('_norm')
nm=n.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.65
links.new(normal.outputs['Color'],nm.inputs['Color'])
links.new(nm.outputs['Normal'],shader.inputs['Normal'])
gloss=n.new('ShaderNodeTexImage');gloss.image=image('_gloss')
invert=n.new('ShaderNodeMath');invert.operation='SUBTRACT';invert.inputs[0].default_value=1
links.new(gloss.outputs['Color'],invert.inputs[1]);links.new(invert.outputs[0],shader.inputs['Roughness'])
for obj in meshes:
    obj.data.materials.clear();obj.data.materials.append(mat)
    for poly in obj.data.polygons:poly.use_smooth=True
bpy.context.view_layer.update()
pts=[o.matrix_world@v.co for o in meshes for v in o.data.vertices]
low=min(v.z for v in pts);high=max(v.z for v in pts)
factor=1.72/(high-low)
root=bpy.data.objects.new('Character',None);bpy.context.collection.objects.link(root)
for obj in list(bpy.context.scene.objects):
    if obj!=root and obj.parent is None:obj.parent=root
root.scale=(factor,)*3;root.location.z=-low*factor
root['sourceCharacter']=stem
root['performerProfile']='neutral-pose-pbr'
root['referenceHeight']=1.72
out=ROOT/'assets-source/performers/prepared';out.mkdir(exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(out/(identifier+'.glb')),export_format='GLB',
    export_animations=False,export_skins=True,export_extras=True,
    export_cameras=False,export_lights=False,export_yup=True,export_tangents=True)
print('Prepared performer',identifier,len(arm.data.bones),'bones',sum(len(m.data.vertices) for m in meshes),'vertices')
