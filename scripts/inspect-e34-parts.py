import bpy,json
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent.parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(ROOT/'assets-source/expansion/e34/original.glb'))
bpy.context.view_layer.update()
rows=[]
for o in bpy.context.scene.objects:
 if o.type!='MESH':continue
 # Source assemblies are disconnected islands packed into material meshes.
 parent=list(range(len(o.data.vertices)))
 def find(i):
  while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
  return i
 for e in o.data.edges:
  a,b=map(find,e.vertices);parent[a]=b
 groups={}
 for v in o.data.vertices:groups.setdefault(find(v.index),[]).append(o.matrix_world@v.co)
 for ps in groups.values():
  if len(ps)<30:continue
  lo=[min(p[i] for p in ps) for i in range(3)];hi=[max(p[i] for p in ps) for i in range(3)]
  rows.append(dict(mesh=o.name,n=len(ps),lo=lo,hi=hi,center=[(a+b)/2 for a,b in zip(lo,hi)]))
rows.sort(key=lambda r:-r['n'])
(ROOT/'assets-source/expansion/e34/islands.json').write_text(json.dumps(rows,indent=2))
for r in rows[:35]:print(r)
