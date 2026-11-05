"""Convert the selected Rocketbox FBX meshes and skins to metre-scale GLBs.
Run using Blender --background --factory-startup --disable-autoexec --python.
Source files are never modified. Runtime poses use the original weighted skeleton.
"""
import bpy, json
from pathlib import Path
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'assets-source/characters'
selection = json.loads((SOURCE / 'selection.json').read_text())
out = SOURCE / 'prepared'
out.mkdir(exist_ok=True)
inventory = []
for name in selection['characters']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    folder = SOURCE / name
    bpy.ops.import_scene.fbx(filepath=str(folder / 'Export' / (name + '.fbx')), use_anim=False)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    # Some source versions carry several LODs; retain only the authored highest LOD.
    if any('hipoly' in o.name for o in meshes):
        for o in meshes:
            if 'hipoly' not in o.name:
                bpy.data.objects.remove(o, do_unlink=True)
    meshes = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        paths = [Path(n.image.filepath).name for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image]
        base = next((p for p in paths if p.endswith('_color.tga')), None)
        if base is None:
            raise RuntimeError(f'Missing color map: {name}/{mat.name}')
        image_path = folder / 'Textures' / base
        if not image_path.exists():
            raise RuntimeError(f'Missing texture: {image_path}')
        image = bpy.data.images.load(str(image_path), check_existing=False)
        image.colorspace_settings.name = 'sRGB'
        if max(image.size) > 1024:
            factor = 1024 / max(image.size)
            image.scale(round(image.size[0] * factor), round(image.size[1] * factor))
        image.filepath_raw = str(out / (name + '_' + base.replace('.tga', '.png')))
        image.file_format = 'PNG'
        image.save()
        mat.node_tree.nodes.clear()
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        shader = nodes.new('ShaderNodeBsdfPrincipled')
        shader.inputs['Roughness'].default_value = .86
        shader.inputs['Specular IOR Level'].default_value = .25
        texture = nodes.new('ShaderNodeTexImage')
        texture.image = image
        links.new(texture.outputs['Color'], shader.inputs['Base Color'])
        if 'opacity' in base:
            links.new(texture.outputs['Alpha'], shader.inputs['Alpha'])
            mat.surface_render_method = 'DITHERED'
        output = nodes.new('ShaderNodeOutputMaterial')
        links.new(shader.outputs['BSDF'], output.inputs['Surface'])
        mat.diffuse_color = (1, 1, 1, 1)
        mat.use_backface_culling = False
    bpy.context.view_layer.update()
    points = [o.matrix_world @ Vector(v) for o in meshes for v in o.bound_box]
    low = min(p.z for p in points)
    height = max(p.z for p in points) - low
    # FBX is already in metres; use a consistent 1.72m base for varied runtime scaling.
    factor = 1.72 / height
    root = bpy.data.objects.new('Character', None)
    bpy.context.collection.objects.link(root)
    for obj in list(bpy.context.scene.objects):
        if obj != root and obj.parent is None:
            obj.parent = root
    root.scale = (factor,) * 3
    root.location.z = -low * factor
    root['sourceCharacter'] = name
    root['sourceRevision'] = selection['revision']
    root['license'] = 'MIT'
    root['height'] = 1.72
    for obj in bpy.context.scene.objects:
        obj.select_set(True)
        if obj.type == 'MESH':
            obj.hide_render = False
            obj.hide_set(False)
    path = out / (name + '.glb')
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', use_selection=True,
        export_animations=False, export_skins=True, export_extras=True,
        export_cameras=False, export_lights=False, export_yup=True)
    inventory.append(dict(name=name, sourceHeight=height,
        triangles=sum(len(o.data.polygons) for o in meshes), bytes=path.stat().st_size))
    print('PREPARED', name, path.stat().st_size)
(SOURCE / 'prepared-inventory.json').write_text(json.dumps(inventory, indent=2))
