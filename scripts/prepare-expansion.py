"""Prepare downloaded animated cast, workshop props and neighbourhood exteriors.
Original archives remain in assets-source/expansion. No source scripts execute.
"""
import bpy,sys,math,json
from pathlib import Path
from mathutils import Vector,Matrix
ROOT=Path(__file__).resolve().parent.parent
SOURCE=ROOT/'assets-source/expansion'
OUT=SOURCE/'prepared';OUT.mkdir(exist_ok=True)
wanted=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
def empty(name):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);return o
def meshes():return [o for o in bpy.context.scene.objects if o.type=='MESH']
def points():return [o.matrix_world@v.co for o in meshes() for v in o.data.vertices]
def export(id,animated=False):
 for im in bpy.data.images:
  if im.size[0] and max(im.size)>2048:
   f=2048/max(im.size);im.scale(round(im.size[0]*f),round(im.size[1]*f))
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.export_scene.gltf(filepath=str(OUT/(id+'.glb')),export_format='GLB',
  export_animations=animated,export_animation_mode='SCENE',export_frame_range=True,
  export_frame_step=1,export_force_sampling=True,export_skins=True,export_extras=True,
  export_cameras=False,export_lights=False,export_yup=True)
 print('PREPARED_EXPANSION',id,flush=True)
for id,stem,clip,frames in [
 ('manuel','rp_manuel_animated_001_dancing','Dance',(1,1341)),
 ('sophia','rp_sophia_animated_003_idling','Idle',(1,612)),
 ('nathan','rp_nathan_animated_003_walking','Walk',(1,69)),
]:
 if wanted and id not in wanted:continue
 bpy.ops.wm.read_factory_settings(use_empty=True)
 folder=SOURCE/id
 bpy.ops.import_scene.fbx(filepath=str(folder/(stem+'.fbx')),use_anim=True)
 bpy.context.scene.frame_start=frames[0];bpy.context.scene.frame_end=frames[1];bpy.context.scene.frame_set(1)
 bpy.context.view_layer.update()
 # Full FBX carries mesh + motion; _u3d companions may contain motion only.
 arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
 for o in list(bpy.context.scene.objects):
  if o.type not in ('MESH','ARMATURE') and o.parent==arm:
   # Keep end markers: their transforms can be referenced by source animation.
   pass
 base=next(folder.glob('tex/*_dif.jpg'))
 image=bpy.data.images.load(str(base))
 for o in meshes():
  # FBX bind-parent inverse rotates these two meshes away from their skeleton.
  # Their vertices and armature rest bones share the same centimetre/Y-up space.
  if id in ('manuel','sophia'):
   o.matrix_parent_inverse=Matrix.Identity(4)
   o.matrix_basis=Matrix.Identity(4)
   o.animation_data_clear()
  mat=bpy.data.materials.new(id+'_skin');mat.use_nodes=True
  n=mat.node_tree.nodes;links=mat.node_tree.links
  shader=n.get('Principled BSDF');shader.inputs['Roughness'].default_value=.85
  tex=n.new('ShaderNodeTexImage');tex.image=image;links.new(tex.outputs['Color'],shader.inputs['Base Color'])
  if id=='manuel':
   normal=n.new('ShaderNodeTexImage')
   normal.image=bpy.data.images.load(str(folder/'tex/rp_manuel_animated_001_norm.jpg'),check_existing=True)
   normal.image.colorspace_settings.name='Non-Color'
   normal_map=n.new('ShaderNodeNormalMap');normal_map.inputs['Strength'].default_value=.65
   links.new(normal.outputs['Color'],normal_map.inputs['Color'])
   links.new(normal_map.outputs['Normal'],shader.inputs['Normal'])
   gloss=n.new('ShaderNodeTexImage')
   gloss.image=bpy.data.images.load(str(folder/'tex/rp_manuel_animated_001_gloss.jpg'),check_existing=True)
   gloss.image.colorspace_settings.name='Non-Color'
   invert=n.new('ShaderNodeMath');invert.operation='SUBTRACT';invert.inputs[0].default_value=1
   links.new(gloss.outputs['Color'],invert.inputs[1]);links.new(invert.outputs[0],shader.inputs['Roughness'])
  o.data.materials.clear();o.data.materials.append(mat)
 bpy.context.view_layer.update()
 ps=points();low=min(p.z for p in ps);height=max(p.z for p in ps)-low
 factor=1.72/height
 root=empty('Character')
 for o in list(bpy.context.scene.objects):
  if o!=root and o.parent is None:o.parent=root
 root.scale=(factor,)*3;root.location.z=-low*factor
 root['sourceCharacter']=stem;root['motion']=clip
 export(id,True)
for id,path in [
 ('tool-cabinet',SOURCE/'tool-cabinet/original.glb'),
 ('compressor',SOURCE/'compressor/original.glb'),
 ('shop',SOURCE/'shop/building2/building.fbx'),
 ('apartments-low',SOURCE/'apartments/fbx/Residential Buildings 001.fbx'),
 ('apartments-mid',SOURCE/'apartments/fbx/Residential Buildings 003.fbx'),
]:
 if wanted and id not in wanted:continue
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if path.suffix=='.glb':bpy.ops.import_scene.gltf(filepath=str(path))
 else:bpy.ops.import_scene.fbx(filepath=str(path),use_anim=False)
 # FBX opacity=0 is an importer artefact in these opaque architectural materials.
 if id.startswith('apartments') or id=='shop':
  for mat in bpy.data.materials:
   if not mat.use_nodes:continue
   for node in mat.node_tree.nodes:
    if node.type=='BSDF_PRINCIPLED':
     for link in list(node.inputs['Alpha'].links):mat.node_tree.links.remove(link)
     node.inputs['Alpha'].default_value=1
 # Repair downloaded FBX texture references by basename, not source machine paths.
 image_paths={p.name.lower():p for p in path.parent.rglob('*') if p.is_file() and p.suffix.lower() in ('.jpg','.png')}
 for im in bpy.data.images:
  name=im.filepath.replace('\\','/').split('/')[-1].lower()
  if name in image_paths:im.filepath=str(image_paths[name]);im.reload()
 bpy.context.view_layer.update()
 # Bake transforms into geometry, grounding the isolated art.
 ps=points()
 low=Vector([min(p[i] for p in ps) for i in range(3)])
 high=Vector([max(p[i] for p in ps) for i in range(3)])
 scale=.95/(high.z-low.z) if id=='tool-cabinet' else 1
 if id=='shop':scale=6/(high.z-low.z)
 center=Vector(((low.x+high.x)/2,(low.y+high.y)/2,low.z))
 matrices={o:o.matrix_world.copy() for o in meshes()}
 for o,world in matrices.items():
  o.data=o.data.copy();o.data.transform(Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation(-center)@world)
  o.parent=None;o.matrix_world=Matrix.Identity(4)
 for o in list(bpy.context.scene.objects):
  if o.type!='MESH':bpy.data.objects.remove(o,do_unlink=True)
 export(id)
