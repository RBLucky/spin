import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, Mesh } from 'three';
import { loadModelNode } from '../scripts/load-model-node.mjs';
import { districtLayout, districtTrees, MARKET_BLOCKS } from '../src/showground-district.ts';
import { YardWorld } from '../src/yard-world.ts';
import { YardWalkers } from '../src/yard-walkers.ts';

test('event parking, vendors and trees stay between the stands and traffic', () => {
  const layout = districtLayout();
  assert.deepEqual(districtLayout(), layout);
  assert.equal(layout.props.filter(p => p.kind === 'braai').length, MARKET_BLOCKS.length);
  for (const { x, z } of layout.props) {
    assert.ok(Math.abs(x) > 76 || Math.abs(z) > 46);
    assert.ok(Math.hypot(x, z) < 101);
  }
});

test('district traffic and market pedestrians move and reset', () => {
  const world = new YardWorld({ layout: districtLayout(), yardField: false });
  const walkers = new YardWalkers([new Group()], undefined, MARKET_BLOCKS, 32);
  const cars = world.vehicles(), people = walkers.people();
  assert.equal(people.length, 32);
  world.update(.1);
  walkers.update(.1);
  assert.notDeepEqual(world.vehicles(), cars);
  assert.notDeepEqual(walkers.people(), people);
  world.reset();
  walkers.reset();
  assert.deepEqual(world.vehicles(), cars);
  assert.deepEqual(walkers.people(), people);
});

test('reshaping district trunks leaves the original Yard model intact', async () => {
  const id = 'tree-common-1';
  const model = (await loadModelNode('yard-scenery/' + id)).scene;
  const trunk = model.getObjectsByProperty('isMesh', true).find((m: Mesh) => m.material.name === 'YardWood');
  const original = trunk.geometry.attributes.position.array.slice();
  const [copy] = districtTrees([{ id, model }]);
  const wood = copy.model.getObjectByName(trunk.name) as Mesh;
  assert.notEqual(wood.material, trunk.material);
  assert.notDeepEqual(wood.geometry.attributes.position.array, original);
  assert.deepEqual(trunk.geometry.attributes.position.array, original);
  assert.ok(Number.isFinite(wood.geometry.boundingSphere?.radius));
});
