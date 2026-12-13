import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { YARD, yardLayout, inStand, stepTop, STAND, STAND_ANGLES, RING_ROAD } from '../src/yard-layout.ts';
import { inGate } from '../src/gates.ts';
import { YardWorld, NO_PARK } from '../src/yard-world.ts';

test('the Yard layout is seeded, repeatable and populated', () => {
  assert.deepEqual(yardLayout(), YARD);
  assert.ok(YARD.plots.length > 400, `${YARD.plots.length} plots`);
  const count = (kind: string) => YARD.props.filter(p => p.kind === kind).length;
  assert.ok(count('gazebo') >= 10, `${count('gazebo')} gazebos`);
  assert.ok(count('braai') >= 6, `${count('braai')} braais`);
  assert.ok(count('car') > 60, `${count('car')} parked cars`);
  assert.ok(count('loo') >= 2 && count('speakers') === 1);
  assert.ok(YARD.streets.length > 200 && YARD.lines.length > 2);
});

test('Yard set dressing stays clear of the pit, grandstands, ring road and itself', () => {
  for (const p of YARD.props) {
    assert.ok(Math.hypot(p.x, p.z) - p.r >= 41, `${p.kind} too close to the pit`);
    assert.ok(!inStand(p.x, p.z, p.r), `${p.kind} inside a grandstand`);
    assert.ok(Math.abs(Math.hypot(p.x, p.z) - RING_ROAD.radius) > RING_ROAD.width / 2 + p.r, `${p.kind} on the ring road`);
  }
  YARD.props.forEach((a, i) => YARD.props.slice(i + 1).forEach(b => {
    if (a.kind === 'car' && b.kind === 'car') return;
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= a.r + b.r - 1e-9, `${a.kind} overlaps ${b.kind}`);
  }));
  for (const p of YARD.plots) assert.ok(Math.hypot(p.x, p.z) > RING_ROAD.radius + RING_ROAD.width / 2, 'plot on the ring road');
});

test('grandstand spectators stand on step tops and braai crowds stay at ground level', () => {
  const stand = YARD.spots.filter(s => s.kind === 'stand'), mingle = YARD.spots.filter(s => s.kind === 'mingle');
  assert.equal(stand.length, STAND_ANGLES.length * STAND.rows * 8);
  const tops = new Set(Array.from({ length: STAND.rows }, (_, row) => stepTop(row)));
  for (const s of stand) {
    assert.ok(tops.has(s.y), `stand height ${s.y}`);
    assert.ok(inStand(s.x, s.z), 'spot on a grandstand');
  }
  assert.ok(mingle.length >= 24 && mingle.every(s => s.y === 0));
  for (const s of YARD.spots) assert.ok(Math.hypot(s.x, s.z) > 35 && !inGate(Math.atan2(s.x, s.z)));
});

test('the lived-in Yard bakes into a few draw calls and its traffic loops on the ring road', () => {
  const world = new YardWorld();
  const baked: Mesh[] = [];
  world.root.traverse(o => { if (o instanceof Mesh && !(o instanceof InstancedMesh)) baked.push(o); });
  // Parked cars, houses and trees each bake into a separate stand-in mesh, hidden once their real models load.
  const standIns = ['Yard parked cars (stand-ins)', 'Yard houses (stand-ins)', 'Yard trees (stand-ins)'];
  for (const name of standIns) assert.equal(baked.filter(m => m.name === name).length, 1, name);
  assert.ok(baked.filter(m => !standIns.includes(m.name)).length <= 8, `${baked.length} static meshes`);
  assert.ok(world.vertices > 50_000 && world.vertices < 1_500_000, `${world.vertices} vertices`);
  for (const mesh of baked) {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
    if ((mesh.material as MeshStandardMaterial).vertexColors) assert.ok(mesh.geometry.getAttribute('color'));
  }
  const start = world.vehicles();
  assert.ok(start.length >= 10);
  const gaps = () => {
    const now = world.vehicles();
    for (const [i, a] of now.entries()) {
      assert.ok(Math.abs(Math.hypot(a.x, a.z) - RING_ROAD.radius) < RING_ROAD.width / 2, 'vehicle on the road');
      for (const b of now.slice(i + 1)) if (a.lane === b.lane) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 8, 'lane spacing');
    }
  };
  gaps();
  for (let i = 0; i < 50; i++) world.update(.1);
  gaps();
  const moved = world.vehicles();
  moved.forEach((v, i) => {
    const distance = Math.hypot(v.x - start[i].x, v.z - start[i].z);
    assert.ok(distance > 20 && distance < 40, `vehicle ${i} moved ${distance}`);
  });
  world.reset();
  assert.deepEqual(world.vehicles(), start);
});

test('ring-road drivers keep their own pace and brake behind slower traffic', () => {
  const world = new YardWorld();
  // Cars start about 50 m apart; faster ones catch up and settle in behind a slower car.
  let bunched = false;
  for (let i = 0; i < 12000; i++) {
    world.update(.1);
    const now = world.vehicles();
    for (const [k, a] of now.entries()) {
      assert.ok(a.speed >= 0 && a.speed < 8, `speed ${a.speed}`);
      for (const b of now.slice(k + 1)) if (a.lane === b.lane) {
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(d > 8, `lane spacing at ${i}`);
        if (d < 25) bunched = true;
      }
    }
  }
  assert.ok(bunched, 'faster cars bunch up behind slower ones');
  for (const lane of [0, 1]) {
    const speeds = world.vehicles().filter(v => v.lane === lane).map(v => v.speed);
    assert.ok(Math.max(...speeds) - Math.min(...speeds) > .1, `lane ${lane} is not a rigid wheel: ${speeds}`);
  }
});

test('real car models replace the box stand-ins, parked and on the ring road', () => {
  const world = new YardWorld();
  // Two sub-meshes per model, like the baked paint/chrome groups.
  const model = (length: number) => {
    const g = new Group(), body = new Mesh(new BoxGeometry(1.8, 1.4, length), new MeshStandardMaterial());
    body.position.y = .7; g.add(body);
    g.add(new Mesh(new BoxGeometry(1.6, .5, length / 2), new MeshStandardMaterial({ metalness: 1 })));
    return g;
  };
  const models = [{ mid: model(4.3), far: model(4.3) }, { mid: model(5.9), far: model(5.9) }];
  const start = world.vehicles();
  const boxTraffic = world.root.children.find(o => o.name === 'Ring-road cars') as InstancedMesh;
  const taxis = world.root.children.find(o => o.name === 'Ring-road taxis') as InstancedMesh;
  assert.equal(world.useCarModels([]), null, 'no models keeps the boxes');
  const group = world.useCarModels(models);
  assert.ok(group);
  assert.equal(world.useCarModels(models), null, 'swaps only once');
  assert.equal(world.root.getObjectByName('Yard parked cars (stand-ins)')?.visible, false);
  assert.equal(boxTraffic.visible, false);
  assert.equal(taxis.visible, true, 'taxis stay boxes when no HiAce model loads');

  const parked = { mid: 0, far: 0 };
  let riders = 0;
  const onRoad = () => group.traverse(o => {
    if (!(o instanceof InstancedMesh) || o.name !== 'Ring-road cars') return;
    const m = new Matrix4(), p = new Vector3();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); p.setFromMatrixPosition(m);
      assert.ok(Math.abs(Math.hypot(p.x, p.z) - RING_ROAD.radius) < RING_ROAD.width / 2, 'model car on the road');
    }
  });
  group.traverse(o => {
    if (!(o instanceof InstancedMesh)) return;
    if (o.name === 'Parked cars (mid)') parked.mid += o.count;
    else if (o.name === 'Parked cars (far)') parked.far += o.count;
    else if (o.name === 'Ring-road cars') riders += o.count;
  });
  // Each synthetic model has two parts, so every car is counted twice.
  assert.equal(parked.mid / 2, YARD.props.filter(p => p.kind === 'car').length);
  // Empty plots draw no car (box or model), so only built plots count.
  assert.equal(parked.far / 2, YARD.plots.filter(p => p.car && p.kind !== 'empty').length);
  assert.equal(riders / 2, boxTraffic.count);
  assert.deepEqual(world.vehicles(), start, 'swapping models does not move traffic');
  onRoad();
  for (let i = 0; i < 50; i++) world.update(.1);
  onRoad();
  const now = world.vehicles();
  for (const [i, a] of now.entries())
    for (const b of now.slice(i + 1)) if (a.lane === b.lane) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 8, 'lane spacing');
  world.reset();
  assert.deepEqual(world.vehicles(), start);
});

test('real house and tree models replace their stand-ins, tinted per plot', () => {
  const part = (name: string, w: number, h: number, d: number, y: number) => {
    const m = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ name }));
    m.position.y = y; return m;
  };
  const house = () => { const g = new Group(); g.add(part('YardWall', 6, 3, 8, 1.5), part('YardRoof', 6.4, 1, 8.4, 3.5), part('YardTrim', 1, 2, .1, 1)); return g; };
  const tree = () => { const g = new Group(); g.add(part('YardWood', .3, 2, .3, 1), part('YardLeaves', 3, 3, 3, 3.5)); return g; };
  const homes = ['house-c', 'house-h'].map(id => ({ id, model: house() }));
  const trees = ['tree-common-1', 'tree-common-2'].map(id => ({ id, model: tree() }));
  const acacia = { id: 'acacia', model: tree() };

  const partial = new YardWorld();
  assert.equal(partial.useScenery([]), null, 'no models keeps the stand-ins');
  assert.ok(partial.useScenery(homes));
  assert.equal(partial.root.getObjectByName('Yard houses (stand-ins)')?.visible, false);
  assert.equal(partial.root.getObjectByName('Yard trees (stand-ins)')?.visible, true, 'trees stay stand-ins without tree models');

  const world = new YardWorld();
  const group = world.useScenery([...homes, ...trees, acacia])!;
  assert.ok(group);
  assert.equal(world.useScenery([...homes, ...trees, acacia]), null, 'swaps only once');
  assert.equal(world.root.getObjectByName('Yard trees (stand-ins)')?.visible, false);

  const count: Record<string, number> = {};
  const walls = new Set(YARD.plots.filter(p => p.kind === 'house').map(p => p.wall));
  const acaciaLeaves = (acacia.model.children[1] as Mesh).geometry, colour = new Color();
  let acacias = 0;
  group.traverse(o => {
    if (!(o instanceof InstancedMesh)) return;
    const name = (o.material as MeshStandardMaterial).name;
    count[name] = (count[name] ?? 0) + o.count;
    if (o.geometry === acaciaLeaves) acacias += o.count;
    if (name === 'YardTrim' || name === 'YardWood') assert.equal(o.instanceColor, null, `${name} keeps its own colour`);
    if (name === 'YardWall') for (let i = 0; i < o.count; i++) assert.ok(walls.has(o.getColorAt(i, colour).getHex()), 'wall takes the plot colour');
  });
  assert.equal(count.YardWall, YARD.plots.filter(p => p.kind === 'house').length, 'one model per house plot');
  assert.equal(count.YardRoof, count.YardWall);
  assert.equal(count.YardTrim, count.YardWall);
  assert.ok(count.YardLeaves > 0 && count.YardLeaves === count.YardWood, 'every tree has a trunk and crown');
  assert.ok(acacias > 0 && acacias < count.YardLeaves, 'wide trees are acacias, the rest broadleaf');
});

test('trucks and motorhomes too big for a parking bay only drive the ring road', () => {
  const world = new YardWorld();
  const body = (w: number, l: number) => {
    const g = new Group(), m = new Mesh(new BoxGeometry(w, 2, l), new MeshStandardMaterial());
    m.position.y = 1; g.add(m); return g;
  };
  const car = body(1.8, 4.3), rv = body(2.8, 9.5);
  const group = world.useCarModels([{ id: 'car', mid: car, far: body(1.8, 4.3) }, { id: 'rv', mid: rv, far: body(2.8, 9.5) }])!;
  let parkedRv = 0, drivingRv = 0;
  group.traverse(o => {
    if (!(o instanceof InstancedMesh) || o.geometry !== (rv.children[0] as Mesh).geometry) return;
    if (o.name.startsWith('Parked')) parkedRv += o.count; else if (o.name === 'Ring-road cars') drivingRv += o.count;
  });
  assert.equal(parkedRv, 0, 'the motorhome never parks');
  assert.ok(drivingRv > 0, 'the motorhome drives');
  for (let i = 0; i < 100; i++) world.update(.1);
  const now = world.vehicles();
  for (const [i, a] of now.entries())
    for (const b of now.slice(i + 1)) if (a.lane === b.lane) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 7.5, 'long vehicles keep their gap');
});

test('BMW models stay out of the parking bays and only drive the ring road', () => {
  const world = new YardWorld();
  const body = () => {
    const g = new Group(), m = new Mesh(new BoxGeometry(1.8, 1.4, 4.4), new MeshStandardMaterial());
    m.position.y = .7; g.add(m); return g;
  };
  const mid = body(), far = body();
  const bmw = new Set([mid, far].map(g => (g.children[0] as Mesh).geometry));
  assert.ok(NO_PARK.has('e30-1986'));
  const group = world.useCarModels([{ id: 'e30-1986', mid, far }, { id: 'corolla-e80', mid: body(), far: body() }])!;
  let parked = 0, driving = 0, otherParked = 0;
  group.traverse(o => {
    if (!(o instanceof InstancedMesh)) return;
    if (bmw.has(o.geometry)) { if (o.name.startsWith('Parked')) parked += o.count; else if (o.name === 'Ring-road cars') driving += o.count; }
    else if (o.name.startsWith('Parked')) otherParked += o.count;
  });
  assert.equal(parked, 0, 'no BMW parks');
  assert.ok(driving > 0, 'BMWs still drive the ring road');
  assert.ok(otherParked > 0, 'the other cars fill the bays');
});

test('HiAce models take over the ring-road taxis with a gold stripe', () => {
  const world = new YardWorld();
  const van = () => {
    const g = new Group(), body = new Mesh(new BoxGeometry(1.9, 1.9, 4.7), new MeshStandardMaterial());
    body.position.y = .95; g.add(body); return g;
  };
  const boxTaxis = world.root.children.find(o => o.name === 'Ring-road taxis') as InstancedMesh;
  const group = world.useCarModels([{ id: 'e30', mid: van(), far: van() }, { id: 'hiace-2005', mid: van(), far: van() }])!;
  assert.equal(boxTaxis.visible, false, 'box taxis hide once a HiAce loads');
  let taxis = 0, stripes = 0;
  group.traverse(o => {
    if (!(o instanceof InstancedMesh)) return;
    if (o.name === 'Ring-road taxis') taxis += o.count;
    if (o.name === 'Ring-road taxi stripes') stripes += o.count;
  });
  assert.equal(taxis, boxTaxis.count);
  assert.equal(stripes, boxTaxis.count);
  for (let i = 0; i < 30; i++) world.update(.1);
  group.traverse(o => {
    if (!(o instanceof InstancedMesh) || !o.name.startsWith('Ring-road taxi')) return;
    const m = new Matrix4(), p = new Vector3();
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); p.setFromMatrixPosition(m);
      assert.ok(Math.abs(Math.hypot(p.x, p.z) - RING_ROAD.radius) < RING_ROAD.width / 2, 'taxi on the road');
    }
  });
});
