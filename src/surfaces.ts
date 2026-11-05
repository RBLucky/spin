import * as THREE from 'three';

/** Bundled CC0 scans. Color is sRGB; normal and roughness stay linear. */
export class Surfaces {
  readonly ready: Promise<void>;
  private textures: THREE.Texture[] = [];
  private pending: Promise<unknown>[] = [];
  readonly asphalt: THREE.MeshStandardMaterial;
  readonly concrete: THREE.MeshStandardMaterial[];

  constructor(anisotropy: number) {
    const load = (file: string, color: boolean, repeat: number) => {
      const loader = new THREE.TextureLoader();
      let resolve!: () => void;
      this.pending.push(new Promise<void>(done => { resolve = done; }));
      const texture = loader.load(`${import.meta.env.BASE_URL}assets/surfaces/${file}`, resolve, undefined, () => {
        console.warn(`Surface unavailable: ${file}`); resolve();
      });
      texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.setScalar(repeat);
      texture.anisotropy = anisotropy;
      this.textures.push(texture); return texture;
    };
    this.asphalt = new THREE.MeshStandardMaterial({
      color: 0xb4b4b4,
      map: load('asphalt-color.jpg', true, 64 / 3),
      normalMap: load('asphalt-normal.jpg', false, 64 / 3),
      roughnessMap: load('asphalt-roughness.jpg', false, 64 / 3),
      normalScale: new THREE.Vector2(0.48, 0.48), roughness: 0.92, metalness: 0,
    });
    const concrete = new THREE.MeshStandardMaterial({
      map: load('concrete-color.jpg', true, 1),
      normalMap: load('concrete-normal.jpg', false, 1),
      roughnessMap: load('concrete-roughness.jpg', false, 1),
      normalScale: new THREE.Vector2(0.35, 0.35), roughness: 1,
    });
    this.concrete = [0xd6d3ca, 0xbcbeb8, 0xe7e2d8].map(color => {
      const m = concrete.clone(); m.color.set(color); return m;
    });
    concrete.dispose();
    this.ready = Promise.all(this.pending).then(() => undefined);
  }
  setAnisotropy(value: number) {
    this.textures.forEach(t => { t.anisotropy = value; t.needsUpdate = true; });
  }
}

/** Coherent cloud lobes, rather than a single soft circle. */
export function smokeTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 18; i++) {
    const a = i * 2.39996, r = 10 + (i % 5) * 12;
    const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r;
    const radius = 34 + (i % 4) * 9;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, 'rgba(255,255,255,.22)');
    g.addColorStop(0.45, 'rgba(247,247,245,.13)');
    g.addColorStop(1, 'rgba(240,240,238,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function contactTexture() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(0.5, 'rgba(0,0,0,.30)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function tyreBump() {
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ababab'; ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#393939'; ctx.lineWidth = 3;
  for (const y of [25, 50, 78, 103]) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
  ctx.lineWidth = 2;
  for (let x = -12; x < 530; x += 16) {
    for (let row = 0; row < 5; row++) {
      const y = row * 26;
      ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + 9, y + 21); ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.anisotropy = 8;
  return texture;
}
