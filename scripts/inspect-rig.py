import bpy, json, bmesh
from mathutils import Vector
body = bpy.data.objects['BMW_E30_M3_BODY']
for o in bpy.context.scene.objects:
    if o.type == 'MESH' and o.name != 'SCENE':
        print('TRANSFORM', o.name, 'location', list(o.location), 'rotation', list(o.rotation_euler), 'scale', list(o.scale), 'parent', o.parent.name if o.parent else None)
for slot in ['BMW_E30_M3_WINDOWS', 'BMW_E30_M3_BLACKOUT', 'BMW_E30_M3_HEADLIGHT_REFLECTOR']:
    idx = next(i for i,m in enumerate(body.data.materials) if m.name == slot)
    bm=bmesh.new(); bm.from_mesh(body.data)
    faces=set(f for f in bm.faces if f.material_index == idx)
    while faces:
        pending=[faces.pop()]; component=[]
        while pending:
            f=pending.pop(); component.append(f)
            for e in f.edges:
                for other in e.link_faces:
                    if other in faces:
                        faces.remove(other); pending.append(other)
        pts=[body.matrix_world @ v.co for f in component for v in f.verts]
        print('COMPONENT',slot,'faces',len(component),'bounds',[[round(fn(p[i] for p in pts),4) for i in range(3)] for fn in [min,max]])
    bm.free()
