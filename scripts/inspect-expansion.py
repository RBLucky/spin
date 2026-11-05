import bpy,json,zipfile,shutil,subprocess
from pathlib import Path
from mathutils import Vector
ROOT=Path(__file__).resolve().parent.parent
OUT=ROOT/'assets-source/expansion';OUT.mkdir(exist_ok=True)
downloads=Path('/Users/lucky.nkosi/Downloads')
packs={
 'manuel':'22-rp_manuel_animated_001_dancing_fbx.zip',
 'sophia':'35-rp_sophia_animated_003_idling_fbx.zip',
 'nathan':'55-rp_nathan_animated_003_walking_fbx.zip',
 'shop':'br0e6h1jamf4-building2.rar',
 'apartments':'42-fbx.rar',
}
for key,name in packs.items():
 dest=OUT/key;dest.mkdir(exist_ok=True)
 archive=dest/name
 if not archive.exists():shutil.copy2(downloads/name,archive)
 if name.endswith('.zip'):
  with zipfile.ZipFile(archive) as z:
   for item in z.infolist():
    rel=Path(item.filename.replace('\\','/'))
    if rel.is_absolute() or '..' in rel.parts or item.is_dir():continue
    if rel.suffix.lower() not in ('.fbx','.jpg','.png'):continue
    target=dest/rel;target.parent.mkdir(parents=True,exist_ok=True)
    if not target.exists():target.write_bytes(z.read(item))
 else:
  listing=subprocess.run(['/usr/bin/tar','-tf',str(archive)],capture_output=True,text=True,check=True).stdout.splitlines()
  for name in listing:
   rel=Path(name)
   if rel.is_absolute() or '..' in rel.parts or rel.suffix.lower() not in ('.fbx','.jpg','.png'):continue
   target=dest/rel;target.parent.mkdir(parents=True,exist_ok=True)
   if not target.exists():target.write_bytes(subprocess.run(['/usr/bin/tar','-xOf',str(archive),name],capture_output=True,check=True).stdout)
for key,name in [('e34','bmw_525i_e34__project_zomboid.glb'),('e30-pandem','2017_pandem_bmw_e30_v1.5_bodykit.glb'),('tool-cabinet','tool_cabinet.glb'),('compressor','patriot_wo_6-180_air_compressor.glb')]:
 dest=OUT/key;dest.mkdir(exist_ok=True)
 if not (dest/'original.glb').exists():shutil.copy2(downloads/name,dest/'original.glb')
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(dest/'original.glb'))
 bpy.context.view_layer.update()
 rows=[]
 for o in bpy.context.scene.objects:
  if o.type!='MESH':continue
  ps=[o.matrix_world@Vector(v) for v in o.bound_box]
  lo=[min(p[i] for p in ps) for i in range(3)];hi=[max(p[i] for p in ps) for i in range(3)]
  rows.append(dict(name=o.name,lo=lo,hi=hi,materials=[m.name if m else '' for m in o.data.materials],parent=o.parent.name if o.parent else None))
 (dest/'inventory.json').write_text(json.dumps(rows,indent=2))
 print('ASSET',key,'bounds',[[min(r['lo'][i] for r in rows),max(r['hi'][i] for r in rows)] for i in range(3)],'meshes',len(rows))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(OUT/'manuel/rp_manuel_animated_001_dancing.fbx'))
bpy.context.view_layer.update()
for o in bpy.context.scene.objects:
 if o.type=='ARMATURE':
  print('BONES',[(b.name,tuple(round(v,3) for v in o.matrix_world@b.head_local)) for b in o.data.bones])
print('ANIMATION',[(a.name,list(a.frame_range)) for a in bpy.data.actions],bpy.context.scene.render.fps)
