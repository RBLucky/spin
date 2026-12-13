import { Group } from 'three';
import { loadModelNode } from './scripts/load-model-node.mjs';
import { carTops } from './scripts/car-tops.mjs';

// Height of the car's top surface across the passenger side, in socket units.
// Negative x is the passenger side; +z is the nose.
const car = (await loadModelNode(process.argv[2] ?? 'e30')).scene;
new Group().add(car);
car.updateMatrixWorld(true);
const socket = car.getObjectByName('DriverSocket')!;
const tops = carTops(socket);
const xs = [-1.2, -1.1, -1.0, -0.9, -0.8, -0.7, -0.6, -0.5, -0.4, -0.3, -0.2, 0];
console.log('  z \\ x', xs.map(x => x.toFixed(1).padStart(5)).join(' '));
for (let z = 2.8; z >= -1.0 - 1e-9; z -= .1) {
  const row = xs.map(x => { const h = tops.top(x, z); return h === undefined ? '    -' : h.toFixed(2).padStart(5); });
  console.log(z.toFixed(1).padStart(6), ' ', row.join(' '));
}
