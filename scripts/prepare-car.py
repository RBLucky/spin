"""Convert Martin Trafas' E30 source to SPIN's metre-scale vehicle contract.
Run with Blender --background --factory-startup --disable-autoexec --python.
The artist source is never saved over.
"""
import bpy, bmesh, math
from pathlib import Path
from mathutils import Matrix, Vector

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "assets-source/e30/BMW E30_Final01"
OUT = ROOT / "assets-source/e30/prepared.glb"
bpy.ops.wm.open_mainfile(filepath=str(SOURCE / "E30_Final01.blend"), use_scripts=False)
files = {p.name: p for p in SOURCE.rglob("*.png")}

def image(name, color=False):
    path = files[name]
    im = bpy.data.images.load(str(path), check_existing=True)
    im.colorspace_settings.name = 'sRGB' if color else 'Non-Color'
    if max(im.size) > 2048:
        factor=2048/max(im.size); im.scale(round(im.size[0]*factor),round(im.size[1]*factor))
    return im

def setup(name, color=(0.3,0.3,0.3,1), metal=0, rough=.5, coat=0, alpha=1,
          base=None, normal=None, metallic=None, roughness=None, ao=None, emission=None):
    mat = bpy.data.materials[name]
    mat.use_nodes=True
    mat.node_tree.nodes.clear()
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    output=nodes.new('ShaderNodeOutputMaterial')
    shader=nodes.new('ShaderNodeBsdfPrincipled')
    shader.inputs['Base Color'].default_value=color
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Coat Weight'].default_value=coat
    shader.inputs['Coat Roughness'].default_value=.12
    shader.inputs['Alpha'].default_value=alpha
    links.new(shader.outputs['BSDF'],output.inputs['Surface'])
    def tex(file,color=False):
        node=nodes.new('ShaderNodeTexImage'); node.image=image(file,color); return node
    for filename, socket, srgb in [(base,'Base Color',True),(metallic,'Metallic',False),(roughness,'Roughness',False),(emission,'Emission Color',True)]:
        if filename:
            links.new(tex(filename,srgb).outputs['Color'], shader.inputs[socket])
    if emission: shader.inputs['Emission Strength'].default_value=.22
    if normal:
        n=nodes.new('ShaderNodeNormalMap')
        links.new(tex(normal).outputs['Color'],n.inputs['Color'])
        links.new(n.outputs['Normal'],shader.inputs['Normal'])
    if ao:
        group=bpy.data.node_groups.get('glTF Material Output')
        if not group:
            group=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
            group.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
        node=nodes.new('ShaderNodeGroup'); node.node_tree=group
        links.new(tex(ao).outputs['Color'],node.inputs['Occlusion'])
    mat.diffuse_color=(*color[:3],alpha)
    mat.use_backface_culling=False
    return mat

setup('BMW_E30_M3_PAINT',(.52,.54,.57,1),.78,.26,1,ao='BMW_E30_M3_PAINT_ambient_occlusion.png')
setup('BMW_E30_M3_PLASTIC',(.018,.02,.023,1),0,.58,ao='BMW_E30_M3_PLASTIC_ambient_occlusion.png')
setup('BMW_E30_M3_CHROME',(.45,.48,.52,1),1,.2,ao='BMW_E30_M3_CHROME_ambient_occlusion.png')
setup('BMW_E30_M3_BLACKOUT',(.018,.022,.028,1),0,.87)
setup('BMW_E30_M3_WINDOWS',(.19,.27,.31,1),.05,.08,.6,alpha=.32)
setup('BMW_E30_M3_SIDE_MIRROR',(.7,.74,.78,1),1,.12)
setup('BMW_E30_M3_LENS',(.85,.85,.85,1),.15,.19,.5,base='BMW_E30_M3_LENS_COLOR.png',normal='BMW_E30_M3_LENS_NORMAL.png',alpha=.8)
setup('BMW_E30_M3_EMBLEMS',metal=.7,rough=.28,base='BMW_E30_M3_EMBLEMS_COLOR.png',metallic='BMW_E30_M3_EMBLEMS_METALLIC.png')
setup('BMW_E30_M3_HEADLIGHT_REFLECTOR',(.65,.65,.65,1),.9,.22,emission='BMW_E30_M3_HEADLIGHT_REFLECTOR_EMISSION.png')
setup('BMW_E30_M3_TAILLIGHT_REFLECTOR',(.25,.025,.015,1),.35,.24,emission='BMW_E30_M3_TAILLIGHT_REFLECTOR_EMISSION_BRAKE_LIGHTS.png')
for mat, prefix, suffix, metal in [
    ('BMW_E30_M3_RIM','BMW_E30_M3_RIM','Base_color',1),
    ('BMW_E30_M3_TIRE','BMW_E30_M3_TIRE','Base_color',0),
    ('Brake_Disc','Brake_Disc','Base_color',1),
    ('Brembo_Calipers','Caliper_Bake','Base_color_Red',.5),
]:
    setup(mat,metal=metal,base=prefix+'_'+suffix+'.png',normal=prefix+'_Normal_OpenGL.png',
          roughness=prefix+'_Roughness.png',ao=prefix+'_Mixed_AO.png',
          metallic=prefix+'_Metallic.png' if prefix+'_Metallic.png' in files else None)

# Remove only the source presentation floor/lights and tiny separate caliper decals.
for o in list(bpy.context.scene.objects):
    if o.type != 'MESH' or o.name=='SCENE' or o.name.startswith('Logo_Plane'):
        bpy.data.objects.remove(o,do_unlink=True)

body=bpy.data.objects['BMW_E30_M3_BODY']
# Both front windows are rolled down for the driver and passenger routines.
bm=bmesh.new(); bm.from_mesh(body.data)
window_index=next(i for i,m in enumerate(body.data.materials) if m.name=='BMW_E30_M3_WINDOWS')
remaining=set(f for f in bm.faces if f.material_index==window_index)
removed=[]
while remaining:
    pending=[remaining.pop()]; component=[]
    while pending:
        face=pending.pop(); component.append(face)
        for edge in face.edges:
            for neighbor in edge.link_faces:
                if neighbor in remaining:
                    remaining.remove(neighbor); pending.append(neighbor)
    points=[v.co for f in component for v in f.verts]
    if (min(p.x for p in points)>.5 or max(p.x for p in points)<-.5) and min(p.y for p in points)>-.66 and max(p.y for p in points)<.45:
        removed.extend(component)
assert len(removed)==204, f"Source window changed: {len(removed)}"
bmesh.ops.delete(bm,geom=removed,context='FACES')
bm.to_mesh(body.data); bm.free()

def empty(name, location=(0,0,0), parent=None):
    obj=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(obj)
    obj.location=location; obj.parent=parent; return obj

root=empty('Vehicle')
shell=empty('Body',parent=root)
body.parent=shell; body.name='E30_Bodywork'
body.location.z += .002
# Front wheels in the artist scene were posed at -28.7 degrees: reset before export.
for suffix, name in [('', 'FL'),('.002','FR'),('.001','RL'),('.003','RR')]:
    tire=bpy.data.objects['BMW_E30_M3_TIRE'+suffix]
    center=tire.location.copy(); center.z += .002
    steer=empty('Steer_'+name,center,root)
    roll=empty('Roll_'+name,parent=steer)
    for prefix, part in [('BMW_E30_M3_TIRE','Tyre'),('BMW_E30_M3_RIM','Rim'),('Brake_disc','Disc'),('Brembo_Calipers','Caliper')]:
        obj=bpy.data.objects[prefix+suffix]
        obj.parent=steer if part=='Caliper' else roll
        obj.location=(0,0,0); obj.rotation_euler=(0,0,0)
        obj.name=part+'_'+name
    steer['radius']=.3116
# Socket maps the existing articulated rig to the smaller authored cabin.
socket=empty('DriverSocket',(.01,.06,-.035),shell); socket.scale=(.8,.8,.8)
empty('PerchWindow',(.66,-.03,.89),shell)
empty('FrontReference',(0,-1.96,.6),root)

bpy.context.view_layer.update()
for obj in bpy.context.scene.objects: obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT),export_format='GLB',use_selection=True,
    export_apply=True,export_animations=False,export_cameras=False,export_lights=False,
    export_extras=True,export_yup=True,export_image_format='AUTO')
print("PREPARED",OUT,OUT.stat().st_size)
