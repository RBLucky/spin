"""Inventory artist source data without executing embedded scripts."""
import bpy
import json
from mathutils import Vector

def bounds(obj):
    points = [obj.matrix_world @ Vector(corner) for corner in obj.bound_box]
    return [[round(f(p[i] for p in points), 4) for i in range(3)] for f in [min, max]]

report = {
    "objects": [{
        "name": o.name, "type": o.type, "bounds": bounds(o),
        "location": list(o.location), "scale": list(o.scale),
        "parent": o.parent.name if o.parent else None,
        "vertices": len(o.data.vertices) if o.type == 'MESH' else None,
        "materials": [s.material.name if s.material else None for s in o.material_slots],
        "modifiers": [{"name": m.name, "type": m.type} for m in o.modifiers],
        "hidden": o.hide_render,
    } for o in bpy.context.scene.objects],
    "materials": [{
        "name": m.name,
        "nodes": [{
            "name": n.name, "type": n.type,
            "image": n.image.name if n.type == 'TEX_IMAGE' and n.image else None,
            "inputs": {i.name: list(i.default_value) if hasattr(i.default_value, "__len__") and not isinstance(i.default_value, str) else i.default_value for i in n.inputs if hasattr(i, 'default_value') and not i.is_linked and isinstance(i.default_value, (int, float, str, bpy.types.bpy_prop_array))},
        } for n in m.node_tree.nodes] if m.use_nodes else [],
        "links": [[l.from_node.name, l.from_socket.name, l.to_node.name, l.to_socket.name] for l in m.node_tree.links] if m.use_nodes else [],
    } for m in bpy.data.materials],
    "images": [{"name": i.name, "path": i.filepath, "size": list(i.size), "packed": bool(i.packed_file)} for i in bpy.data.images],
}
print("SOURCE_INVENTORY")
print(json.dumps(report, indent=2))
