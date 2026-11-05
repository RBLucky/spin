import bpy
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent.parent
for id,stem in [('manuel','rp_manuel_animated_001_dancing'),('sophia','rp_sophia_animated_003_idling'),('nathan','rp_nathan_animated_003_walking')]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.fbx(filepath=str(ROOT/'assets-source/expansion'/id/(stem+'.fbx')),use_anim=True)
 bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
 print('CAST',id)
 for o in bpy.context.scene.objects:
  if o.type not in ['MESH','ARMATURE']:continue
  print(o.name,o.type,'scale',list(o.scale),'rotation',list(o.rotation_euler),'parent',o.parent.name if o.parent else None,'world',[list(r) for r in o.matrix_world])
  if o.type=='MESH':
   ps=[o.matrix_world@v.co for v in o.data.vertices]
   ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
   pe=[ev.matrix_world@v.co for v in ev.data.vertices]
   print('raw',[[min(p[i] for p in ps),max(p[i] for p in ps)] for i in range(3)])
   print('eval',[[min(p[i] for p in pe),max(p[i] for p in pe)] for i in range(3)])
