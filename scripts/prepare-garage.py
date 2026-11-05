"""Prepare the supplied E36/2002 for SPIN; originals are never saved over.
Blender --background --factory-startup --disable-autoexec --python scripts/prepare-garage.py -- e36
"""
import bpy, bmesh, json, sys
from pathlib import Path
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
car = sys.argv[sys.argv.index('--') + 1]
assert car in ('e36', 'bmw-2002')
folder = ROOT / 'assets-source' / car
if car == 'e36':
    bpy.ops.wm.open_mainfile(filepath=str(folder/'original.blend'), load_ui=False, use_scripts=False)
else:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(folder/'original.glb'))
if bpy.context.object and bpy.context.object.mode != 'OBJECT':
    bpy.ops.object.mode_set(mode='OBJECT')
bpy.context.view_layer.update()
meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']

def bounds(o):
    ps = [o.matrix_world @ Vector(v) for v in o.bound_box]
    return Vector([min(p[i] for p in ps) for i in range(3)]), Vector([max(p[i] for p in ps) for i in range(3)])

def empty(name, parent=None, position=(0,0,0)):
    o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o)
    o.parent=parent; o.location=position
    return o

def shader(mat, color, metal=0, rough=.4, alpha=1, texture=None):
    mat.use_nodes=True
    mat.node_tree.nodes.clear()
    n=mat.node_tree.nodes.new('ShaderNodeBsdfPrincipled')
    out=mat.node_tree.nodes.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(n.outputs['BSDF'],out.inputs['Surface'])
    n.inputs['Base Color'].default_value=(*color,1)
    n.inputs['Metallic'].default_value=metal
    n.inputs['Roughness'].default_value=rough
    n.inputs['Alpha'].default_value=alpha
    mat.diffuse_color=(*color,alpha)
    if texture:
        tex=mat.node_tree.nodes.new('ShaderNodeTexImage'); tex.image=bpy.data.images[texture]
        mat.node_tree.links.new(tex.outputs['Color'],n.inputs['Base Color'])
    return n

# All geometry is baked into one metre-scale, Z-up / -Y-forward coordinate system.
if car == 'e36':
    scale=2.70/8.848652
    transform=Matrix.Diagonal((scale,scale,scale,1)) @ Matrix.Translation((.0195725,7.18545,2.3492794))
else:
    transform=Matrix.Translation((.001344,.03999,.046))
source_matrices={o.name:o.matrix_world.copy() for o in meshes}
for o in meshes:
    world=source_matrices[o.name]
    o.data=o.data.copy()
    o.data.transform(transform @ world)
    o.parent=None; o.matrix_world=Matrix.Identity(4)
    o.animation_data_clear()
for o in list(bpy.context.scene.objects):
    if o.type!='MESH': bpy.data.objects.remove(o,do_unlink=True)
bpy.context.view_layer.update()

removed=[]
if car == 'e36':
    body=bpy.data.objects['BMW Body']
    bm=bmesh.new(); bm.from_mesh(body.data)
    rest=set(f for f in bm.faces if f.material_index==5)
    while rest:
        todo=[rest.pop()]; group=[]
        while todo:
            f=todo.pop(); group.append(f)
            for e in f.edges:
                for n in e.link_faces:
                    if n in rest: rest.remove(n); todo.append(n)
        ps=[v.co for f in group for v in f.verts]
        if (min(p.x for p in ps)>.5 or max(p.x for p in ps)<-.5) and min(p.y for p in ps)>-.5 and max(p.y for p in ps)<.5:
            removed.extend(group)
    assert len(removed)==182, f'Unexpected front window: {len(removed)}'
    bmesh.ops.delete(bm,geom=removed,context='FACES');bm.to_mesh(body.data);bm.free()
    paint=bpy.data.materials['CarBody'];paint.name='SPIN_PAINT'
    n=shader(paint,(.52,.54,.57),.6,.25);n.inputs['Coat Weight'].default_value=.7
    shader(bpy.data.materials['Material.005'],(.19,.26,.30),.05,.12,.24)
    shader(bpy.data.materials['HeadlightTransparent'],(.8,.8,.8),.15,.22,.65,'healight texture.jpg')
    shader(bpy.data.materials['blinker material'],(.8,.3,.04),.1,.3,1,'Blinkertexture.jpg')
    shader(bpy.data.materials['licensePLate'],(.8,.8,.8),.1,.45,1,'licensePLate.jpg')
    bpy.data.materials['Brake Light Texture'].name='SPIN_TAILLIGHT'
    wheel_names={'Tire':'FL','Tire.002':'FR','Tire.001':'RL','Tire.003':'RR'}
    wheel_parts={key:[bpy.data.objects[name]] for name,key in wheel_names.items()}
    tyre_parts={key:parts[0] for key,parts in wheel_parts.items()}
    # The source joins the red brake caliper into each wheel. Separate that material
    # so the caliper steers with the hub but never rotates with the tyre.
    calipers={}
    for key,parts in wheel_parts.items():
        wheel=parts[0]
        cal=wheel.copy(); cal.data=wheel.data.copy(); bpy.context.collection.objects.link(cal)
        for obj,keep in [(cal,True),(wheel,False)]:
            bm=bmesh.new();bm.from_mesh(obj.data)
            faces=[f for f in bm.faces if (obj.data.materials[f.material_index].name=='Material.002')!=keep]
            bmesh.ops.delete(bm,geom=faces,context='FACES');bm.to_mesh(obj.data);bm.free()
        cal.name='Caliper_'+key;calipers[key]=[cal]
else:
    # Source contains inner and outer copies of each pane. Open both front windows.
    panes=[o for o in meshes if o.name.split('.')[0] in ('Object_5','Object_7','Object_9','Object_10')
        and any(m.name=='Glass_EEVEE' for m in o.data.materials)]
    assert len(panes)==4, f'Unexpected front panes: {[o.name for o in panes]}'
    for o in panes:
        removed.append(o.name);meshes.remove(o);bpy.data.objects.remove(o,do_unlink=True)
    paint=bpy.data.materials['Vehicle_Body_Paint'];paint.name='SPIN_PAINT'
    n=next(n for n in paint.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    # Body pigment is selectable; baked detail and trim materials are kept separately.
    for link in list(n.inputs['Base Color'].links): paint.node_tree.links.remove(link)
    n.inputs['Base Color'].default_value=(.52,.54,.57,1)
    n.inputs['Metallic'].default_value=.65;n.inputs['Roughness'].default_value=.27
    n.inputs['Coat Weight'].default_value=.7
    shader(bpy.data.materials['Glass_EEVEE'],(.2,.27,.30),.05,.12,.22)
    wheel_parts={key:[] for key in ('FL','FR','RL','RR')}
    tyre_parts={};calipers={key:[] for key in wheel_parts}
    for o in meshes:
        number=int(o.name.split('_')[1].split('.')[0])
        if 115<=number<=140:
            lo,hi=bounds(o);center=(lo+hi)/2
            key=('F' if center.y<0 else 'R')+('L' if center.x>0 else 'R')
            if any(m.name=='Caliper' for m in o.data.materials): calipers[key].append(o)
            else: wheel_parts[key].append(o)
            if any(m.name=='Tyres' for m in o.data.materials): tyre_parts[key]=o

root=empty('Vehicle');root['vehicleId']=car
shell=empty('Body',root)
assigned=set()
for key,parts in wheel_parts.items():
    lo,hi=bounds(tyre_parts[key]);center=(lo+hi)/2
    radius=(hi.z-lo.z)/2
    steer=empty('Steer_'+key,root,center);steer['radius']=radius
    roll=empty('Roll_'+key,steer)
    for o in parts+calipers[key]:
        assigned.add(o)
        o.data.transform(Matrix.Translation(-center))
        o.parent=steer if o in calipers[key] else roll
        o.matrix_parent_inverse=Matrix.Identity(4);o.location=(0,0,0)
for o in meshes:
    if o not in assigned:
        o.parent=shell
# Join static submeshes per parent. glTF keeps their distinct material primitives.
for parent in [shell]+[o for o in bpy.context.scene.objects if o.name.startswith('Roll_')]:
    parts=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent==parent]
    if len(parts)>1:
        bpy.ops.object.select_all(action='DESELECT')
        for o in parts:o.select_set(True)
        bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
        parts[0].name=car+'_'+parent.name

# Positions are Blender coordinates; export converts (x,y,z) to runtime (x,z,-y).
socket=empty('DriverSocket',shell,(.07,0,-.10) if car=='e36' else (-.05,0,-.045))
socket.scale=(.8,.8,.8)
empty('PerchWindow',shell,(.73,0,.825) if car=='e36' else (.66,0,.88))
empty('FrontReference',root,(0,-2,.6))
for im in bpy.data.images:
    if im.size[0] and max(im.size)>2048:
        ratio=2048/max(im.size); im.scale(round(im.size[0]*ratio),round(im.size[1]*ratio))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(folder/'prepared.glb'),export_format='GLB',use_selection=True,
    export_apply=True,export_animations=False,export_cameras=False,export_lights=False,
    export_extras=True,export_yup=True,export_image_format='AUTO')
print('PREPARED',car,'window removal',len(removed))
