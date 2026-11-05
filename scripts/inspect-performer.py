"""Inspect an explicitly selected FBX candidate; does not run source scripts."""
import bpy, json, sys
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:]
source=Path(args[0]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(source),use_anim=False)
bpy.context.view_layer.update()
report={'file':source.name,'meshes':[],'armatures':[]}
for obj in bpy.context.scene.objects:
    if obj.type=='MESH':
        points=[obj.matrix_world@v.co for v in obj.data.vertices]
        report['meshes'].append({
            'name':obj.name,'vertices':len(points),'polygons':len(obj.data.polygons),
            'bounds':[[min(p[i] for p in points),max(p[i] for p in points)] for i in range(3)],
            'groups':[g.name for g in obj.vertex_groups],
            'materials':[m.name for m in obj.data.materials],
            'parent':obj.parent.name if obj.parent else None})
    if obj.type=='ARMATURE':
        report['armatures'].append({'name':obj.name,'bones':[
            {'name':b.name,'parent':b.parent.name if b.parent else None,
             'head':list(obj.matrix_world@b.head_local),'tail':list(obj.matrix_world@b.tail_local)}
            for b in obj.data.bones]})
report['images']=[{'name':i.name,'path':i.filepath} for i in bpy.data.images]
out=source.parent/(source.stem+'-inventory.json')
out.write_text(json.dumps(report,indent=2))
print('Candidate inventory:',out)
print('Meshes:',[(m['name'],m['vertices'],m['polygons']) for m in report['meshes']])
print('Skeleton:',[(a['name'],len(a['bones'])) for a in report['armatures']])
