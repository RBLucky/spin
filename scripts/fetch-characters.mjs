import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';

const root = 'assets-source/characters';
await mkdir(root, { recursive: true });
const get = async url => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status}: ${url}`);
  return Buffer.from(await r.arrayBuffer());
};
let tree;
try { tree = JSON.parse(await readFile(`${root}/tree.json`, 'utf8')); }
catch {
  tree = JSON.parse(await get('https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/0943055db6ec570bcef9f2c8b41c9e5467c808f9?recursive=1'));
  if (!tree.sha || tree.truncated) throw new Error('Incomplete source inventory');
  await writeFile(`${root}/tree.json`, JSON.stringify(tree));
}
const base = `https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/${tree.sha}/`;
async function download(file) {
  const path = `${root}/${file.path.replace('Assets/Avatars/Adults/', '')}`;
  try { await access(path); }
  catch {
    await mkdir(path.slice(0, path.lastIndexOf('/')), { recursive: true });
    const bytes = await get(base + encodeURI(file.path));
    if (file.size && bytes.length !== file.size) throw new Error(`Size mismatch: ${file.path}`);
    const gitHash = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    if (gitHash !== file.sha) throw new Error(`Source checksum mismatch: ${file.path}`);
    await writeFile(path, bytes);
  }
  const cached = await readFile(path);
  const hash = createHash('sha1').update(`blob ${cached.length}\0`).update(cached).digest('hex');
  if (hash !== file.sha) throw new Error(`Cached source checksum mismatch: ${file.path}`);
  return path;
}
const selected = process.argv.slice(2);
if (!selected.length) {
  const previews = tree.tree.filter(x => /^Assets\/Avatars\/Adults\/[^/]+\/[^/]+\.png$/.test(x.path));
  const cells = [];
  for (let i = 0; i < previews.length; i++) {
    const path = await download(previews[i]);
    const name = path.split('/').at(-1).replace('.png', '');
    const image = await sharp(path).resize(170, 220, { fit: 'contain', background: '#ddd' }).toBuffer();
    const label = Buffer.from(`<svg width="170" height="28"><rect width="170" height="28" fill="#fff"/><text x="5" y="19" font-size="13">${name}</text></svg>`);
    cells.push({ input: image, left: i % 8 * 170, top: Math.floor(i / 8) * 248 },
      { input: label, left: i % 8 * 170, top: Math.floor(i / 8) * 248 + 220 });
  }
  await sharp({ create: { width: 1360, height: Math.ceil(previews.length / 8) * 248, channels: 3, background: '#ddd' } })
    .composite(cells).png().toFile(`${root}/catalog.png`);
  console.log(`Source ${tree.sha}; ${previews.length} previews: ${root}/catalog.png`);
} else {
  for (const name of selected) {
    const files = tree.tree.filter(x => x.path.startsWith(`Assets/Avatars/Adults/${name}/`)
      && (x.path.endsWith(`/${name}.fbx`) || /_(color|normal)\.tga$/.test(x.path)));
    if (!files.length) throw new Error(`Unknown character ${name}`);
    for (const file of files) await download(file);
    console.log(`${name}: ${files.length} source files verified`);
  }
  await mkdir('public/assets/licenses', { recursive: true });
  const license = tree.tree.find(x => x.path === 'LICENSE.md');
  const licensePath = await download(license);
  await writeFile('public/assets/licenses/Microsoft-Rocketbox-MIT.txt', await readFile(licensePath));
  await writeFile(`${root}/selection.json`, JSON.stringify({ repository: 'https://github.com/microsoft/Microsoft-Rocketbox', revision: tree.sha, characters: selected }, null, 2) + '\n');
}
