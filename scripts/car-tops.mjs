import { Matrix4, Vector3 } from 'three';

const CELL = .02;
const key = (x, z) => (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096;

/** Highest point of any car triangle in each socket-local X/Z cell: the body
 * seen from above, including steep bumpers and grilles that the upward-facing
 * contact surfaces leave out. `top` erodes the silhouette by one cell, so a
 * point merely touching an edge of the body is not counted as inside it. */
export function carTops(socket) {
  const body = socket.parent;
  body.updateWorldMatrix(true, true);
  const inverse = socket.matrixWorld.clone().invert(), grid = new Map();
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  const add = (mesh, m) => {
    const pos = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    if (!pos) return;
    const count = index ? index.count : pos.count;
    for (let i = 0; i + 2 < count; i += 3) {
      a.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(m);
      b.fromBufferAttribute(pos, index ? index.getX(i + 1) : i + 1).applyMatrix4(m);
      c.fromBufferAttribute(pos, index ? index.getX(i + 2) : i + 2).applyMatrix4(m);
      const n = Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (CELL / 2)));
      for (let u = 0; u <= n; u++) for (let v = 0; u + v <= n; v++) {
        const bu = u / n, cv = v / n, aw = 1 - bu - cv;
        const x = a.x * aw + b.x * bu + c.x * cv, y = a.y * aw + b.y * bu + c.y * cv, z = a.z * aw + b.z * bu + c.z * cv;
        const k = key(x, z), h = grid.get(k);
        if (h === undefined || y > h) grid.set(k, y);
      }
    }
  };
  body.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    const m = inverse.clone().multiply(o.matrixWorld);
    if (o.isInstancedMesh) {
      const instance = new Matrix4();
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, instance); add(o, m.clone().multiply(instance)); }
    } else add(o, m);
  });
  return {
    raw: (x, z) => grid.get(key(x, z)),
    top(x, z) {
      let h = Infinity;
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        const v = grid.get(key(x + dx * CELL, z + dz * CELL));
        if (v === undefined) return undefined;
        h = Math.min(h, v);
      }
      return h;
    },
  };
}
