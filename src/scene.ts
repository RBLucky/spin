import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { box, cylinder, material } from './geometry';
import { Surfaces, smokeTexture, contactTexture } from './surfaces';
import { loadModel, setTextureQuality, type AssetProgress } from './models';
import { Vehicle } from './vehicle';
import type { CarId } from './garage';
import { loadArenaAssets } from './arena-assets';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PIT_RADIUS, type CarState } from './physics';
import { DriverRig } from './driver';
import { withTimeout } from './loading';
import { CHARACTER_IDS, DRIVER_ID, DRIVER_MODEL } from './characters';
import { Crowd } from './crowd';
import { inGate } from './crowd-life';
import { FriendRig } from './friend';
import { specialBurnout } from './crew-special';
import { BurnoutCloud } from './burnout-cloud';
import { YardLife } from './yard-life';
import { YardWorld, paintYardEarth, YARD_CAR_MODELS, YARD_SCENERY_MODELS, type YardCarModel, type YardSceneryModel } from './yard-world';
import { YardWalkers, splitCitizens } from './yard-walkers';
import { FallMotion } from './fall-motion';
import { boundaryExtents, solidClearance, type Obstacle } from './collision';
import { LiveBoard, paintRing } from './madbull';
import { districtLayout, districtTrees, marketGround, MARKET_BLOCKS, addApartments } from './showground-district';
import { EventCrew } from './event-crew';
import { buildBillsAndSmoke } from './venue-scene';
import { streamWallDetail } from './venue-tyres';
import { venueObstacles, venueById, type VenueId } from './venues';

const TAU = Math.PI * 2;
/** Seconds between ground re-uploads. Each one sends the full 2048² canvas and rebuilds its mipmaps. */
const GROUND_UPLOAD_INTERVAL = 0.25;
/** Longest the menu waits for scenery after the car is ready. Slower assets then stream in as before. */
const SETTLE_CAP_MS = 12_000;
let seed = 725;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function groundTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;
  // A separate transparent rubber layer leaves the tiled PBR scan sharp at every distance.
  ctx.clearRect(0, 0, 2048, 2048);
  for (let i = 0; i < 90; i++) {
    const x = random() * 2048, y = random() * 2048, r = 45 + random() * 260;
    ctx.strokeStyle = `rgba(19,23,22,${0.035 + random() * 0.08})`;
    for (let track = 0; track < 2; track++) {
      ctx.lineWidth = 3 + random() * 3;
      ctx.beginPath(); ctx.arc(x, y, r + track * 25, random() * 3, TAU); ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(24,27,25,.18)'; ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    let x = random() * 2048, y = random() * 2048; ctx.beginPath(); ctx.moveTo(x, y);
    for (let j = 0; j < 7; j++) { x += random() * 50; y += (random() - 0.5) * 90; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture, canvas, ctx };
}

export class World {
  renderer: THREE.WebGLRenderer;
  readonly ready: Promise<void>;
  /** Everything the opening shot shows: scenery, cast, lighting and compiled shaders. Capped, so it always resolves once `ready` does. */
  readonly settled: Promise<void>;
  private backgroundLoads: Promise<unknown>[] = [];
  private surfaces: Surfaces;
  private sky = new Sky();
  private sun = new THREE.DirectionalLight(0xffebd2, 3.1);
  private sunOffset = new THREE.Vector3(-35, 26, 28);
  private environmentTarget?: THREE.WebGLRenderTarget;
  private maxAnisotropy = 8;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(42, 1, 0.1, 800);
  car = new THREE.Group();
  private driver?: DriverRig;
  private burnoutCloud = new BurnoutCloud();
  private falls: FallMotion[] = [];
  private failureStarted = false;
  private obstacles: Obstacle[] = [];
  private sharedObstacles: Obstacle[] = [];
  private yardVenue = new THREE.Group();
  private billsVenue?: THREE.Group;
  private board?: LiveBoard;
  private wallDetail?: ReturnType<typeof streamWallDetail>;
  private eventCrew?: EventCrew;
  private crewSource?: THREE.Object3D;
  selectedVenue: VenueId = 'the-yard';
  private friend?: FriendRig;
  private yard?: YardLife;
  private yardWorld?: YardWorld;
  private district?: YardWorld;
  private marketWalkers?: YardWalkers;
  private sceneryModels: YardSceneryModel[]=[];
  private trafficModels: YardCarModel[]=[];
  private citizens: THREE.Object3D[]=[];
  private earth = paintYardEarth();
  private yardWalkers?: YardWalkers;
  friendStatus: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
  private crowd = new Crowd();
  private vehicle?: Vehicle;
  private vehicles = new Map<CarId, Vehicle>();
  private carRequest = 0;
  selectedCar: CarId = 'e30';
  private paintColor = '#bebdb0';
  smoke: { sprite: THREE.Sprite; life: number; maxLife: number; vx: number; vz: number }[] = [];
  ground = groundTexture();
  private venueGrounds = new Map<VenueId, ReturnType<typeof groundTexture>>([['the-yard', this.ground]]);
  smokeCursor = 0;
  smokeDebt = 0;
  trackDebt = 0;
  private groundDirty = false;
  private groundUploadDebt = 0;
  private rearScratch = new THREE.Vector3();
  previousTracks: (THREE.Vector2 | null)[] = [null, null];
  look = new THREE.Vector3();
  desired = new THREE.Vector3();
  frameTarget = new THREE.Vector3();
  cameraMode = 0;
  elapsed = 0;
  quality = true;
  /** Canvas size from the last resize; reading clientWidth every frame forces a layout. */
  private viewWidth = 1;
  private viewHeight = 1;
  constructor(container: HTMLElement, progress?: AssetProgress) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.95;
    this.renderer.domElement.setAttribute('aria-label', '3D spinning arena with detailed rear-wheel-drive sedan');
    container.append(this.renderer.domElement);
    this.maxAnisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    this.surfaces = new Surfaces(this.maxAnisotropy);
    this.ground.texture.anisotropy = this.maxAnisotropy;
    this.scene.fog = new THREE.Fog(0xb9c4ca, 95, 370);
    this.scene.environmentIntensity = 0.65;
    this.scene.add(new THREE.HemisphereLight(0xddeaff, 0x9a8063, 0.55));
    this.sun.position.copy(this.sunOffset); this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(Math.min(4096, this.renderer.capabilities.maxTextureSize));
    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 135 });
    this.sun.shadow.bias = -0.00008; this.sun.shadow.normalBias = 0.018;
    this.scene.add(this.sun, this.sun.target);
    this.buildSky();
    const shared = new Set(this.scene.children);
    this.buildArena();
    this.yardVenue.name = 'The Yard / original venue';
    for(const child of [...this.scene.children])
      if(!shared.has(child) && child!==this.crowd.root)this.yardVenue.add(child);
    this.scene.add(this.yardVenue);
    this.batchArena(this.yardVenue); this.buildSmoke();
    // Added after batching so its township chunks stay separately cullable.
    const earth = this.earth; earth.anisotropy = this.maxAnisotropy;
    this.yardWorld = new YardWorld({ earth, smoke: smokeTexture() });
    this.yardVenue.add(this.yardWorld.root);
    this.scene.add(this.car); this.car.visible = false;
    const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 4.9),
      new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    contact.rotation.x = -Math.PI / 2; contact.position.y = 0.015; this.car.add(contact);
    // Only the playable vehicle gates entry. Scenery must not strand players in the menu.
    this.ready = withTimeout(this.loadCar(progress), 'The car and driver').then(() => {
      setTextureQuality(this.car, this.quality ? this.maxAnisotropy : Math.min(4, this.maxAnisotropy));
      this.car.visible = true;
      this.warmCloud();
    });
    this.backgroundLoads.push(this.surfaces.ready, this.loadEnvironment());
    this.backgroundLoads.push(loadArenaAssets(this.maxAnisotropy).then(props => {
      setTextureQuality(props, this.quality ? this.maxAnisotropy : Math.min(4, this.maxAnisotropy));
      this.yardVenue.add(props);
      this.sharedObstacles.push(...(props.userData.colliders ?? []));
      if(this.selectedVenue==='the-yard')this.obstacles = [...this.sharedObstacles, ...venueObstacles('the-yard')];
      this.warmCloud();
    }).catch(error => console.warn('Arena props unavailable; driving remains available.', error)));
    // loadCar queues the cast and scenery before `ready` resolves, so the list is complete here.
    this.settled = this.ready.then(async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        Promise.allSettled(this.backgroundLoads),
        new Promise<void>(resolve => { timer = setTimeout(resolve, SETTLE_CAP_MS); }),
      ]);
      clearTimeout(timer);
      if (this.renderer.getContext().isContextLost()) return;
      // Link every material now, so the first visible frames do not hitch.
      await this.renderer.compileAsync(this.scene, this.camera).catch(() => {});
    });
    this.resize();
  }
  /** Precompile the smoke pass for the current scene so Smoke & Mirrors starts without a stall. */
  private warmCloud() {
    if(this.renderer.getContext().isContextLost())return;
    try {
      // On-screen variants too: otherwise each new material links synchronously on its first visible frame.
      void this.renderer.compileAsync(this.scene,this.camera).catch(()=>{});
      void this.burnoutCloud.warm(this.renderer,this.scene,this.camera);
    }
    catch(error) { console.warn('Smoke pass warm-up failed; it will compile on first use.',error); }
  }
  private buildSky() {
    this.sky.scale.setScalar(5000);
    const uniforms = this.sky.material.uniforms;
    uniforms.turbidity.value = 2.4;
    uniforms.rayleigh.value = 1.5;
    uniforms.mieCoefficient.value = 0.003;
    uniforms.mieDirectionalG.value = 0.8;
    uniforms.sunPosition.value.copy(this.sunOffset);
    uniforms.cloudCoverage.value = 0.28;
    uniforms.cloudDensity.value = 0.3;
    uniforms.cloudSpeed.value = 0;
    this.scene.add(this.sky);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const environmentScene = new THREE.Scene();
    uniforms.showSunDisc.value = false;
    environmentScene.add(this.sky);
    this.environmentTarget = pmrem.fromScene(environmentScene, 0.025, 0.1, 6000);
    this.scene.environment = this.environmentTarget.texture;
    this.scene.add(this.sky); uniforms.showSunDisc.value = true;
    pmrem.dispose();
  }
  private async loadEnvironment() {
    try {
      const hdr = await new HDRLoader().loadAsync(`${import.meta.env.BASE_URL}assets/surfaces/afternoon.hdr`);
      if (this.renderer.getContext().isContextLost()) { hdr.dispose(); return; }
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      const target = pmrem.fromEquirectangular(hdr);
      hdr.dispose(); pmrem.dispose();
      this.scene.environment = target.texture;
      this.environmentTarget?.dispose(); this.environmentTarget = target;
      this.warmCloud();
    } catch (error) {
      console.warn('Outdoor reflection map unavailable; using the procedural sky.', error);
    }
  }
  private buildArena() {
    // The earth, township and event field come from YardWorld, added after batching.
    const asphalt = new THREE.Mesh(new THREE.CircleGeometry(PIT_RADIUS, 160), this.surfaces.asphalt);
    asphalt.rotation.x = -Math.PI / 2; asphalt.receiveShadow = true; this.scene.add(asphalt);
    const rubber = new THREE.Mesh(new THREE.CircleGeometry(PIT_RADIUS, 160),
      new THREE.MeshStandardMaterial({ map: this.ground.texture, transparent: true, roughness: 0.96,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
    rubber.rotation.x = -Math.PI / 2; rubber.position.y = 0.007; rubber.receiveShadow = true;
    this.scene.add(rubber);
    for (const radius of [PIT_RADIUS - 1.7, 10]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(radius, radius + 0.12, 160),
        new THREE.MeshBasicMaterial({ color: 0xc6bdaa, transparent: true, opacity: radius === 10 ? 0.25 : 0.7, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; this.scene.add(ring);
    }
    const concrete = this.surfaces.concrete;
    // Scanned concrete perimeter and tyre stacks load through the asset pipeline.
    const steel = material(0x4c5551, 0.55, 0.65);
    for (let i = 0; i < 80; i++) {
      const a = i / 80 * TAU, r = PIT_RADIUS + 0.55;
      if (inGate(a, .14)) continue;
      const group = new THREE.Group(); group.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); group.rotation.y = a;
      // Rails remain independent from the scanned barrier mesh.
      if (i % 2 === 0) {
        box(group, [0.06, 1.8, 0.06], [0, 1.8, 0.3], steel);
        box(group, [5.1, 0.04, 0.04], [0, 2.5, 0.3], steel);
        box(group, [5.1, 0.035, 0.035], [0, 1.8, 0.3], steel);
      }
      this.scene.add(group);
    }
    // Three stepped grandstands around the far edge of the pit.
    for (const angle of [2.2, 3.05, 3.9]) {
      const group = new THREE.Group(); group.position.set(Math.sin(angle) * 40, 0, Math.cos(angle) * 40); group.rotation.y = angle;
      for (let row = 0; row < 4; row++) {
        box(group, [19, 0.24, 1.7], [0, 0.45 + row * 0.5, row * 1.6], concrete[1]);
        for (const x of [-8, 0, 8]) box(group, [0.16, 1.2 + row * 0.5, 0.16], [x, row * 0.25, row * 1.6], steel);
      }
      this.scene.add(group);
    }
    this.scene.add(this.crowd.root);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU, x = Math.sin(a) * 43, z = Math.cos(a) * 43;
      cylinder(this.scene, 0.09, 0.16, 10, steel, [x, 5, z], 8);
      box(this.scene, [2.4, 0.16, 0.18], [x, 9.7, z], steel);
      for (const offset of [-0.8, 0.8]) box(this.scene, [0.7, 0.4, 0.25], [x + offset, 9.7, z], new THREE.MeshStandardMaterial({ color: 0xffdfb7, emissive: 0xffb774, emissiveIntensity: 1.5 }));
    }
    for (let i = 0; i < 2; i++) {
      const points: THREE.Vector2[] = [];
      for (let j = 0; j <= 20; j++) {
        const h = j / 20;
        points.push(new THREE.Vector2(5.6 + 5.6 * Math.pow((h - 0.65) / 0.65, 2), h * 38));
      }
      const tower = new THREE.Mesh(new THREE.LatheGeometry(points, 48), concrete[0]);
      tower.position.set(-80 + i * 28, 0, -160); this.scene.add(tower);
      for (let band = 0; band < 3; band++) {
        const h = 10 + band * 6, f = h / 38;
        const radius = 5.6 + 5.6 * Math.pow((f - 0.65) / 0.65, 2) + 0.02;
        const ring = cylinder(this.scene, radius, radius + 0.12, 2.2,
          material([0x956142, 0x6f8578, 0xb89e69][band]), [-80 + i * 28, h, -160], 48);
        ring.castShadow = false;
      }
    }
    // Shipping-container pit building and parked minibus silhouette.
    const container = new THREE.Group(); container.position.set(40, 0, -28); container.rotation.y = -0.8;
    box(container, [11, 3, 3.8], [0, 1.5, 0], material(0x7b5541));
    for (let x = -5.2; x < 5.3; x += 0.45) box(container, [0.05, 2.85, 0.04], [x, 1.5, 1.92], material(0x604937));
    this.scene.add(container);
    const taxi = new THREE.Group(); taxi.position.set(-39, 0, -28); taxi.rotation.y = 1.3;
    box(taxi, [2.1, 1.9, 5], [0, 1.3, 0], material(0xc5c6b6), 0.12);
    box(taxi, [2.14, 0.62, 3.9], [0, 1.7, 0.1], material(0x233e43, 0.2, 0.3), 0.04);
    box(taxi, [2.15, 0.13, 4.8], [0, 1, 0], material(0xc69a39));
    this.scene.add(taxi);
  }
  private batchArena(root: THREE.Object3D = this.scene) {
    // Merge in root-local space so steering, wheel roll and body roll retain their pivots.
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    const batches = new Map<string, THREE.Mesh[]>();
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh) || object instanceof THREE.InstancedMesh) return;
      if (!(object.material instanceof THREE.MeshStandardMaterial) || object.material.transparent) return;
      const key = `${object.material.uuid}:${object.castShadow}:${object.receiveShadow}`;
      const batch = batches.get(key) ?? [];
      batch.push(object); batches.set(key, batch);
    });
    for (const meshes of batches.values()) {
      if (meshes.length < 2) continue;
      const geometries = meshes.map(mesh => {
        const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        geometry.applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
        return geometry;
      });
      const geometry = mergeGeometries(geometries);
      geometries.forEach(g => g.dispose());
      if (!geometry) continue;
      const merged = new THREE.Mesh(geometry, meshes[0].material);
      merged.castShadow = meshes[0].castShadow; merged.receiveShadow = meshes[0].receiveShadow;
      geometry.computeBoundingSphere();
      meshes.forEach(mesh => { mesh.removeFromParent(); });
      root.add(merged);
    }
  }
  private async loadCar(progress?: AssetProgress) {
    const [model, person] = await Promise.all([
      loadModel('e30', this.maxAnisotropy, progress),
      loadModel(DRIVER_MODEL, this.maxAnisotropy),
    ]);
    this.vehicle = new Vehicle(model);
    this.vehicles.set('e30', this.vehicle);
    this.driver = new DriverRig(person);
    this.vehicle.setPaint(this.paintColor);
    this.vehicle.driverSocket.add(this.driver.root);
    this.car.add(model);
    this.crowd.setQuality(this.quality);
    // Stream the remaining cast after the essential car/driver have arrived.
    this.backgroundLoads.push(
      this.loadCrowd(),
      this.loadFriend(),
      YardLife.load(this.maxAnisotropy).then(yard => {
        this.yard=yard;
        if(this.district)addApartments(this.district.root,yard.apartments);
        yard.root.visible=this.selectedVenue==='the-yard';
        this.scene.add(yard.root);
        setTextureQuality(yard.root,this.quality?this.maxAnisotropy:4);
        this.warmCloud();
      })
        .catch(error => console.warn('Neighbourhood unavailable.',error)),
      this.loadYardCars(),
      this.loadYardScenery(),
      this.loadYardWalkers(),
    );
  }
  /** Swap the Yard's stand-in houses and trees for real models. Any failure keeps the stand-ins. */
  private async loadYardScenery() {
    const world = this.yardWorld; if (!world) return;
    const results = await Promise.allSettled(YARD_SCENERY_MODELS.map(async (id): Promise<YardSceneryModel> =>
      ({ id, model: await withTimeout(loadModel(`yard-scenery/${id}`, this.maxAnisotropy), `Yard scenery ${id}`) })));
    const models = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    if (models.length < results.length)
      console.warn(`${results.length - models.length} Yard scenery models unavailable; using the rest.`,
        results.flatMap(r => r.status === 'rejected' ? [r.reason] : []));
    if (this.renderer.getContext().isContextLost()) return;
    this.sceneryModels=models;
    this.district?.useScenery(districtTrees(models));
    const group = world.useScenery(models);
    if (!group) return;
    setTextureQuality(group, this.quality ? this.maxAnisotropy : 4);
    this.warmCloud();
  }
  /** Township pedestrians from the citizen pack. Any failure leaves the streets empty. */
  private async loadYardWalkers() {
    try {
      const scene = await withTimeout(loadModel('yard-people/citizens', this.maxAnisotropy), 'Yard pedestrians');
      if (this.renderer.getContext().isContextLost()) return;
      const people = splitCitizens(scene);
      if (!people.length) return;
      this.citizens=people;
      this.installMarketWalkers();
      this.yardWalkers = new YardWalkers(people);
      this.yardVenue.add(this.yardWalkers.root);
      setTextureQuality(this.yardWalkers.root, this.quality ? this.maxAnisotropy : 4);
    } catch (error) { console.warn('Yard pedestrians unavailable.', error); }
  }
  /** Swap the Yard's box stand-in cars for real models as they stream in. Any failure keeps the boxes. */
  private async loadYardCars() {
    const world = this.yardWorld; if (!world) return;
    const results = await Promise.allSettled(YARD_CAR_MODELS.map(async (id): Promise<YardCarModel> => {
      const [mid, far] = await withTimeout(Promise.all([
        loadModel(`yard-cars/${id}-mid`, this.maxAnisotropy),
        loadModel(`yard-cars/${id}-far`, this.maxAnisotropy),
      ]), `Yard car ${id}`);
      return { id, mid, far };
    }));
    const models = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
    if (models.length < results.length)
      console.warn(`${results.length - models.length} Yard car models unavailable; using the rest.`,
        results.flatMap(r => r.status === 'rejected' ? [r.reason] : []));
    if (this.renderer.getContext().isContextLost()) return;
    this.trafficModels=models;
    this.district?.useCarModels(this.districtCars());
    const group = world.useCarModels(models);
    if (!group) return;
    setTextureQuality(group, this.quality ? this.maxAnisotropy : 4);
    this.warmCloud();
  }
  async selectCar(id: CarId, progress?: AssetProgress) {
    await this.ready;
    const request = ++this.carRequest;
    let vehicle = this.vehicles.get(id);
    if (!vehicle) {
      const model = await withTimeout(loadModel(id, this.maxAnisotropy, progress), 'The selected car');
      vehicle = new Vehicle(model);
      this.vehicles.set(id, vehicle);
    }
    if (request !== this.carRequest) return;
    setTextureQuality(vehicle.root, this.quality ? this.maxAnisotropy : Math.min(4, this.maxAnisotropy));
    vehicle.setPaint(this.paintColor);
    vehicle.reset();
    this.driver!.reset();
    vehicle.driverSocket.add(this.driver!.root);
    this.vehicle?.root.removeFromParent();
    this.vehicle = vehicle;
    this.selectedCar = id;
    this.friend?.attach(vehicle.driverSocket);this.friend?.reset();
    this.car.add(vehicle.root);
    this.previousTracks = [null, null];
    this.warmCloud();
  }
  async loadFriend() {
    if(this.friendStatus==='loading'||this.friendStatus==='ready')return;
    this.friendStatus='loading';
    try {
      const [model,dance]=await withTimeout(Promise.all([
        loadModel('performer-manuel',this.maxAnisotropy),loadModel('manuel',this.maxAnisotropy),
      ]),'Your crew');
      const friend=new FriendRig(model,dance);
      friend.attach(this.vehicle!.driverSocket);
      this.friend=friend;this.scene.add(friend.root,friend.rings);
      setTextureQuality(friend.root,this.quality?this.maxAnisotropy:4);
      this.friendStatus='ready';
      this.warmCloud();
    } catch(error) {
      this.friendStatus='error';console.warn('Crew unavailable; use the crew card to retry.',error);
    }
  }
  private async loadCrowd() {
    for (const id of [DRIVER_ID,...CHARACTER_IDS.filter(id=>id!==DRIVER_ID)]) {
      try {
        const model = await loadModel(`people/${id}`, this.maxAnisotropy);
        this.crowd.addCharacter(id, model);
        if(id===DRIVER_ID){
          this.crowd.addSecurity(model);
          this.crewSource=model;
          this.installEventCrew();
        }
        setTextureQuality(this.crowd.root, this.quality ? this.maxAnisotropy : Math.min(4, this.maxAnisotropy));
        this.crowd.setQuality(this.quality);
        this.warmCloud();
      } catch (error) {
        console.warn(`Spectator ${id} unavailable; driving remains available.`, error);
      }
    }
  }
  private buildSmoke() {
    const map = smokeTexture();
    for(let i=0;i<160;i++) {
      const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map, transparent:true, depthWrite:false, opacity:0, color:0xdad9d0}));
      sprite.visible=false; this.scene.add(sprite);
      this.smoke.push({sprite,life:0,maxLife:1,vx:0,vz:0});
    }
  }
  private districtCars(){
    const local=new Set(['hiace-2013','hiace-h100','golf-mk1','hilux','lowpoly-wagon','corolla-e80','crafter','isuzu-elf']);
    return this.trafficModels.filter(m=>m.id && local.has(m.id));
  }
  private installMarketWalkers(){
    if(!this.district || !this.citizens.length || this.marketWalkers)return;
    this.marketWalkers=new YardWalkers(this.citizens.slice(0,6),undefined,MARKET_BLOCKS,32);
    this.district.root.add(this.marketWalkers.root);
  }
  private installEventCrew(){
    if(!this.crewSource || !this.billsVenue || this.eventCrew)return;
    this.eventCrew=new EventCrew(this.crewSource);
    this.billsVenue.add(this.eventCrew.root);
  }
  selectVenue(id: VenueId) {
    const sponsored=id==='bills-smoke';
    if(sponsored && !this.billsVenue) {
      const ground=groundTexture();
      ground.texture.anisotropy=this.quality?this.maxAnisotropy:4;
      paintRing(ground.ctx);
      this.board=new LiveBoard();
      const root=buildBillsAndSmoke(this.surfaces,ground.texture,undefined,this.board.map);
      this.batchArena(root);
      // Add after static batching to keep instancing, visibility chunks and motion intact.
      const layout=districtLayout();
      this.district=new YardWorld({earth:this.earth,smoke:smokeTexture(),layout,yardField:false});
      this.district.root.add(marketGround(layout.props));
      if(this.yard)addApartments(this.district.root,this.yard.apartments);
      this.district.root.name='Bill$ N Smoke / neighbourhood';
      root.add(this.district.root);
      if(this.sceneryModels.length)this.district.useScenery(districtTrees(this.sceneryModels));
      if(this.trafficModels.length)this.district.useCarModels(this.districtCars());
      this.installMarketWalkers();
      setTextureQuality(root,this.quality?this.maxAnisotropy:4);
      this.venueGrounds.set(id,ground);
      this.billsVenue=root;this.installEventCrew();this.scene.add(root);this.warmCloud();
      void loadModel('old-tyre',this.maxAnisotropy).then(tyre=>{
        this.wallDetail=streamWallDetail(root,tyre);
        setTextureQuality(root,this.quality?this.maxAnisotropy:4);
        this.warmCloud();
      }).catch(error=>console.warn('Scanned tyres unavailable; fitted tyre walls remain visible.',error));
    }
    this.reset();
    this.selectedVenue=id;
    this.yardVenue.visible=!sponsored;
    if(this.billsVenue)this.billsVenue.visible=sponsored;
    if(this.yard)this.yard.root.visible=!sponsored;
    this.ground=this.venueGrounds.get(id)!;
    this.obstacles=[...(sponsored?[]:this.sharedObstacles),...venueObstacles(id)];
    this.crowd.setVenue(id);
    this.sun.target.position.set(0,0,0);
    this.sunOffset.set(-35,sponsored?14:26,28);
    this.sun.position.copy(this.sunOffset);
    this.sun.color.set(sponsored?0xffbc87:0xffebd2);
    this.sun.intensity=sponsored?4.5:3.1;
    this.sky.material.uniforms.sunPosition.value.copy(this.sunOffset);
    this.sky.material.uniforms.turbidity.value=sponsored?6:2.4;
    this.scene.fog=new THREE.Fog(sponsored?0xc5ad98:0xb9c4ca,95,370);
    this.scene.environmentIntensity=sponsored?.68:.65;
    this.renderer.domElement.setAttribute('aria-label',`${venueById(id).name} — 3D spinning arena`);
    this.renderer.shadowMap.needsUpdate=true;
  }
  setPaint(color: string) { this.paintColor = color; this.vehicle?.setPaint(color); }
  setQuality(high: boolean) {
    this.quality=high;
    this.crowd.setQuality(high);
    // Both presets keep grounded lighting; low reduces shadow resolution and pixel cost.
    // A new shadow target needs no shader change. Texture anisotropy is deliberately left alone:
    // changing it re-uploads every texture and recompiles every material, a 1.4 s freeze.
    const size = Math.min(high ? 4096 : 2048, this.renderer.capabilities.maxTextureSize);
    this.sun.shadow.mapSize.setScalar(size);
    this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    this.renderer.shadowMap.needsUpdate = true;
    this.resize();
  }
  resize() {
    const width=Math.max(1,this.renderer.domElement.parentElement!.clientWidth);
    const height=Math.max(1,this.renderer.domElement.parentElement!.clientHeight);
    this.viewWidth=width;this.viewHeight=height;
    // Up to native 2x Retina detail, with a bounded framebuffer on very large displays.
    const budget = this.quality ? 8_294_400 : 2_073_600;
    const ratio = Math.min(window.devicePixelRatio || 1, this.quality ? 2 : 1, Math.sqrt(budget / (width * height)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width,height); this.camera.aspect=width/height; this.camera.updateProjectionMatrix();
  }
  configureSimulation(state: CarState) {
    if(this.vehicle)state.footprint={...this.vehicle.footprint};
    state.obstacles=this.obstacles;
    state.boundary=venueById(this.selectedVenue).boundary;
    state.duo.available=this.friendStatus==='ready';
  }
  reset() {
    for(const fall of this.falls)fall.reset();
    this.falls=[];this.failureStarted=false;
    this.district?.reset();this.marketWalkers?.reset();
    this.eventCrew?.reset();this.board?.update(0,0,1);
    this.vehicle?.reset(); this.driver?.reset(); this.friend?.reset(); this.yard?.reset(); this.yardWorld?.reset(); this.yardWalkers?.reset(); this.crowd.reset();
    this.smokeDebt=0; this.trackDebt=0;
    // Flush pending skid marks before a venue switch replaces this.ground.
    if(this.groundDirty){this.ground.texture.needsUpdate=true;this.groundDirty=false;}
    this.groundUploadDebt=0;
    this.previousTracks=[null,null];
    this.smoke.forEach(p=>{p.life=0;p.sprite.visible=false;});
  }
  /** Writes into a shared scratch vector: copy or read it before the next call. */
  private rearPosition(state: CarState, side: number) {
    const contact = this.vehicle?.rearContacts[side > 0 ? 0 : 1];
    const x = contact?.x ?? side * 0.71, z = contact?.z ?? -1.24;
    return this.rearScratch.set(state.x + Math.cos(state.yaw) * x + Math.sin(state.yaw) * z, 0.16,
      state.z - Math.sin(state.yaw) * x + Math.cos(state.yaw) * z);
  }
  update(state: CarState, dt: number, menu: boolean, reducedMotion: boolean) {
    this.elapsed+=dt;
    this.car.position.set(state.x,0,state.z); this.car.rotation.y=state.yaw;
    if(this.selectedVenue==='bills-smoke'){
      this.board?.update(state.time,state.score,state.combo);
      this.district?.update(dt);this.marketWalkers?.update(dt);
      this.eventCrew?.update(dt,state);
      this.sun.target.position.set(state.x,0,state.z);
      this.sun.position.copy(this.sun.target.position).add(this.sunOffset);
    }
    this.vehicle?.update(state, dt);
    if(!this.failureStarted)this.driver?.update(state.perch, reducedMotion, state.perch.routine);
    this.crowd.update(dt, state, !menu);
    this.car.updateMatrixWorld(true);
    if(!this.failureStarted)this.friend?.update(state,dt,menu);
    if(state.failure.active&&!this.failureStarted){
      this.failureStarted=true;
      const f=state.failure;
      if(f.driver&&this.driver)this.falls.push(new FallMotion(this.driver.rig,this.scene,f.vx,f.vz,1,f.yaw));
      if(f.friend&&this.friend)this.falls.push(new FallMotion(this.friend.performer.rig,this.scene,f.vx,f.vz,-1,f.yaw));
    }
    for(const fall of this.falls)fall.update(state.failure.elapsed);
    if(this.selectedVenue==='the-yard'){this.yard?.update(dt);this.yardWorld?.update(dt);this.yardWalkers?.update(dt);}
    const burnout=specialBurnout(state);
    const emission=!menu&&(burnout||(state.speed>3&&state.slip>0.18&&Math.abs(state.yawRate)>0.4));
    this.smokeDebt+=emission?dt*(burnout?(this.quality?70:42):(this.quality?32:16)):0;
    while(this.smokeDebt>=1) {
      this.smokeDebt--;
      const side=this.smokeCursor%2?1:-1, p=this.smoke[this.smokeCursor++%this.smoke.length];
      p.sprite.position.copy(this.rearPosition(state,side)); p.life=p.maxLife=2.4+random()*1.5;
      p.sprite.visible=true; p.sprite.material.rotation=random()*TAU;
      p.vx=state.vx*0.13+(random()-.5)*0.8; p.vz=state.vz*0.13+0.5;
    }
    for(const p of this.smoke) if(p.life>0) {
      p.life-=dt; const age=1-p.life/p.maxLife;
      p.sprite.visible=p.life>0;
      p.sprite.position.x+=p.vx*dt; p.sprite.position.z+=p.vz*dt; p.sprite.position.y+=dt*0.55;
      p.sprite.scale.setScalar(0.6+age*5);
      p.sprite.material.opacity=Math.sin(Math.min(1,age)*Math.PI)*0.54;
    }
    this.trackDebt+=dt;
    if(this.trackDebt>1/15) {
      this.trackDebt=0;
      const extent=boundaryExtents(venueById(this.selectedVenue).boundary);
      for(let i=0;i<2;i++) {
        const p=this.rearPosition(state,i?1:-1);
        const cx=(p.x/extent.halfWidth+1)*1024, cy=(p.z/extent.halfLength+1)*1024;
        const last=this.previousTracks[i];
        if(emission&&last&&Math.hypot(last.x-cx,last.y-cy)<80) {
          const ctx=this.ground.ctx;
          ctx.strokeStyle='rgba(20,23,21,.24)';ctx.lineWidth=7;ctx.lineCap='round';
          ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(cx,cy);ctx.stroke();
          this.groundDirty=true;
        }
        if(last)last.set(cx,cy);else this.previousTracks[i]=new THREE.Vector2(cx,cy);
      }
    }
    // Strokes land on the canvas at 15 Hz; the GPU copy is batched so it does not stall frames.
    this.groundUploadDebt+=dt;
    if(this.groundDirty&&this.groundUploadDebt>=GROUND_UPLOAD_INTERVAL) {
      this.ground.texture.needsUpdate=true;this.groundDirty=false;this.groundUploadDebt=0;
    }
    const width=this.viewWidth, height=this.viewHeight;
    if(menu) {
      const angle=this.selectedVenue==='bills-smoke'
        ? .29+(reducedMotion?0:Math.sin(this.elapsed*.08)*.06)
        : .67+(reducedMotion?0:Math.sin(this.elapsed*.08)*.11);
      const narrow=width<760;
      this.camera.setViewOffset(width,height,0,narrow?-height*.12:-height*.06,width,height);
      this.desired.set(Math.sin(angle)*9.8,2.3,Math.cos(angle)*9.8);
      this.frameTarget.set(0,.78,0);
    } else {
      this.camera.clearViewOffset();
      // Show the broadcast skyline across the open apron, then lift the camera
      // to keep tyres and staff visible when threading the infield passages.
      const stadium=this.selectedVenue==='bills-smoke' && this.cameraMode===0;
      const open=stadium?THREE.MathUtils.smoothstep(
        solidClearance(state,state.footprint,state.obstacles,state.boundary),3,15):0;
      if(stadium){
        this.desired.set(state.x+4.2,7.8-open*3.8,state.z+12.2);
      } else if(this.cameraMode===0) {
        // Stable arena-side follow view keeps doughnuts readable without camera whiplash.
        this.desired.set(state.x+8.2,6.5,state.z+10.5);
      } else if(this.cameraMode===1) {
        // A low chase view lets the road's lateral motion convey the slide.
        this.desired.set(state.x-Math.sin(state.yaw)*7.8,3.3,state.z-Math.cos(state.yaw)*7.8);
      } else this.desired.set(state.x+.01,29,state.z+7);
      const anticipation=reducedMotion?0:.16;
      this.frameTarget.set(state.x+state.vx*anticipation,.6+open*1.03,state.z+state.vz*anticipation);
      if(state.special.active && state.special.index===4) {
        const yaw=state.yaw;
        this.desired.set(state.x-Math.cos(yaw)*9+Math.sin(yaw)*8,5,state.z+Math.sin(yaw)*9+Math.cos(yaw)*8);
        this.frameTarget.set(state.x,.9,state.z);
      }
    }
    if(state.failure.active&&this.falls.length){
      const target=this.falls[this.falls.length-1].pivot.position;
      this.frameTarget.copy(target);this.frameTarget.y=.45;
      const yaw=state.failure.yaw+(reducedMotion?0:Math.min(state.failure.elapsed,3)*.07);
      this.desired.set(target.x+Math.cos(yaw)*6,4.5,target.z-Math.sin(yaw)*6);
    }
    const speedLens=!menu&&!reducedMotion&&!state.failure.active&&
      !(state.special.active&&state.special.index===4)&&this.cameraMode!==2;
    const wide=this.selectedVenue==='bills-smoke' && !menu && this.cameraMode===0;
    const targetFov=(wide?47:42)+(speedLens?THREE.MathUtils.smoothstep(state.speed,3,24)*10:0);
    const nextFov=THREE.MathUtils.lerp(this.camera.fov,targetFov,1-Math.exp(-dt*3));
    if(Math.abs(nextFov-this.camera.fov)>.001){this.camera.fov=nextFov;this.camera.updateProjectionMatrix();}
    if(this.elapsed<0.1) {this.camera.position.copy(this.desired);this.look.copy(this.frameTarget);}
    this.camera.position.lerp(this.desired,1-Math.exp(-dt*(menu?3:4)));
    this.look.lerp(this.frameTarget,1-Math.exp(-dt*7));
    this.camera.lookAt(this.look);
    if(this.selectedVenue==='bills-smoke')this.wallDetail?.(this.camera.position,this.quality);
    this.burnoutCloud.render(this.renderer,this.scene,this.camera,state,this.quality);
  }
}
