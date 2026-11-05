"""Isolate the supplied closed E34 and rig the Pandem E30, preserving source files."""
import bpy,bmesh,sys,math
from pathlib import Path
from mathutils import Matrix,Vector
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'assets-source/expansion/prepared'
car=sys.argv[sys.argv.index('--')+1]
assert car in ('e34','e30-pandem')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets-source/expansion'/car/'original.glb'))
bpy.context.view_layer.update()
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
def bounds(o):
 ps=[v.co for v in o.data.vertices]
 return Vector([min(p[i] for p in ps) for i in range(3)]),Vector([max(p[i] for p in ps) for i in range(3)])
def empty(name,parent=None,pos=(0,0,0)):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=pos;return o
for o in meshes:
 world=o.matrix_world.copy();o.data=o.data.copy();o.data.transform(world)
 o.parent=None;o.matrix_world=Matrix.Identity(4)
 if car=='e34':
  # Closed assembly is the only one centred on x=0; the others start at x>2.
  bm=bmesh.new();bm.from_mesh(o.data)
  bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x>1.3],context='VERTS')
  bm.to_mesh(o.data);bm.free()
 else:o.data.transform(Matrix.Diagonal((100,100,100,1)))
for o in list(bpy.context.scene.objects):
 if o.type!='MESH' or not len(o.data.vertices):bpy.data.objects.remove(o,do_unlink=True)
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
if car=='e34':
 # Wheelbase 3.2466 source units -> 2.761 m; front points toward -Y.
 scale=2.761/3.2465863
 for o in meshes:o.data.transform(Matrix.Diagonal((scale,scale,scale,1))@Matrix.Translation((0,.021809,.6451393)))
 # Isolate authored wheels spatially from the rubber/rim material mesh.
 wheel_source=next(o for o in meshes if o.name=='Object_2')
 wheel_parts={}
 for key,sign,y in [('FL',1,-1.645102),('FR',-1,-1.645102),('RL',1,1.601484),('RR',-1,1.601484)]:
  obj=wheel_source.copy();obj.data=wheel_source.data.copy();bpy.context.collection.objects.link(obj);obj.name='Wheel_'+key
  cy=(y+.021809)*scale
  bm=bmesh.new();bm.from_mesh(obj.data)
  bmesh.ops.delete(bm,geom=[v for v in bm.verts if v.co.x*sign<.55 or abs(v.co.y-cy)>.36],context='VERTS')
  bm.to_mesh(obj.data);bm.free()
  wheel_parts[key]=[obj]
 # Remove the copied wheel vertices from the original material mesh.
 bm=bmesh.new();bm.from_mesh(wheel_source.data)
 removed=[v for v in bm.verts if abs(v.co.x)>.55 and min(abs(v.co.y-(y+.021809)*scale) for y in [-1.645102,1.601484])<.36]
 bmesh.ops.delete(bm,geom=removed,context='VERTS');bm.to_mesh(wheel_source.data);bm.free()
 if not len(wheel_source.data.vertices):meshes.remove(wheel_source);bpy.data.objects.remove(wheel_source,do_unlink=True)
 meshes += [parts[0] for parts in wheel_parts.values()]
 # Glass panes are separate material geometry: open both front windows.
 for o in meshes:
  if o.name!='Object_3':continue
  bm=bmesh.new();bm.from_mesh(o.data)
  panes=[f for f in bm.faces if all(abs(v.co.x)>.52 and -.78<v.co.y<.48 and v.co.z>.76 for v in f.verts)]
  bmesh.ops.delete(bm,geom=panes,context='FACES');bm.to_mesh(o.data);bm.free()
 paint=bpy.data.materials['.001'];paint.name='SPIN_PAINT'
 calipers={key:[] for key in wheel_parts}
else:
 wheel_parts={key:[] for key in ['FL','FR','RL','RR']}
 calipers={key:[] for key in wheel_parts}
 for o in list(meshes):
  name=o.name.lower()
  if 'doorl_glass' in name and any('glass_windowfront' in m.name.lower() for m in o.data.materials):
   meshes.remove(o);bpy.data.objects.remove(o,do_unlink=True);continue
  if 'doorr_glass' in name and any('glass_windowfront' in m.name.lower() for m in o.data.materials):
   meshes.remove(o);bpy.data.objects.remove(o,do_unlink=True);continue
  lo,hi=bounds(o);center=(lo+hi)/2
  wheel=any(any(word in m.name.lower() for word in ['wheel1a','rim_b','rim_c','crome_rim','calliper']) for m in o.data.materials)
  if wheel and hi.z<.7 and abs(center.x)>.4:
   key=('F' if center.y<0 else 'R')+('L' if center.x>0 else 'R')
   (calipers if any('calliper' in m.name.lower() for m in o.data.materials) else wheel_parts)[key].append(o)
 paint=next(m for m in bpy.data.materials if m.name=='BMWM_CarPaint_Max1');paint.name='SPIN_PAINT'
 # Ground the authored tyre contact.
 low=min(bounds(o)[0].z for parts in wheel_parts.values() for o in parts)
 for o in meshes:o.data.transform(Matrix.Translation((0,0,-low)))
for mat in bpy.data.materials:
 if not mat.use_nodes:continue
 for n in mat.node_tree.nodes:
  if n.type!='BSDF_PRINCIPLED':continue
  if mat==paint:
   n.inputs['Metallic'].default_value=.5;n.inputs['Roughness'].default_value=.3;n.inputs['Coat Weight'].default_value=.5
  if 'glass' in mat.name.lower() or (car=='e34' and mat.name=='.002'):
   n.inputs['Alpha'].default_value=.22;n.inputs['Roughness'].default_value=.18
root=empty('Vehicle');root['vehicleId']=car
body=empty('Body',root);assigned=set()
for key,parts in wheel_parts.items():
 assert parts,f'Missing wheel {key}'
 lo=Vector([min(bounds(o)[0][i] for o in parts) for i in range(3)])
 hi=Vector([max(bounds(o)[1][i] for o in parts) for i in range(3)])
 center=(lo+hi)/2;radius=(hi.z-lo.z)/2
 steer=empty('Steer_'+key,root,center);steer['radius']=radius
 roll=empty('Roll_'+key,steer)
 for o in parts+calipers[key]:
  assigned.add(o);o.data.transform(Matrix.Translation(-center));o.parent=steer if o in calipers[key] else roll
for o in meshes:
 if o not in assigned:o.parent=body
for parent in [body]+[o for o in bpy.context.scene.objects if o.name.startswith(('Roll_','Steer_'))]:
 parts=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent==parent]
 if len(parts)>1:
  bpy.ops.object.select_all(action='DESELECT')
  for o in parts:o.select_set(True)
  bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();parts[0].name=car+'_'+parent.name
socket=empty('DriverSocket',body,(.02,.02,-.055) if car=='e34' else (-.015,0,-.06));socket.scale=(.8,)*3
empty('PerchWindow',body,(.75,0,.88) if car=='e34' else (.72,0,.80))
empty('FrontReference',root,(0,-2,.6))
for im in bpy.data.images:
 if im.size[0] and max(im.size)>2048:
  scale=2048/max(im.size);im.scale(round(im.size[0]*scale),round(im.size[1]*scale))
bpy.ops.export_scene.gltf(filepath=str(OUT/(car+'.glb')),export_format='GLB',export_animations=False,export_extras=True,export_cameras=False,export_lights=False)
print('PREPARED',car)
