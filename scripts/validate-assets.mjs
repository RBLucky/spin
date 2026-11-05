import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { validateBytes } from 'gltf-validator';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const reports = [];
for (const manifestPath of ['public/assets/models/manifest.json', 'public/assets/models/people/manifest.json']) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  for (const entry of manifest.assets) {
    const bytes = await readFile(`public/${entry.path}`);
    if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error(`Checksum mismatch: ${entry.id}`);
    const raw = await validateBytes(new Uint8Array(bytes), { uri: entry.path, maxIssues: 1000 });
    // The validator cannot inspect Meshopt data; decode it first and validate ordinary accessors too.
    const doc = await io.readBinary(bytes);
    for (const extension of doc.getRoot().listExtensionsUsed()) {
      if (extension.extensionName === 'EXT_meshopt_compression') extension.dispose();
    }
    const decoded = await validateBytes(await io.writeBinary(doc), { uri: entry.path, maxIssues: 1000 });
    const report = { id: entry.id, raw: raw.issues, decoded: decoded.issues };
    reports.push(report);
    console.log(`${entry.id}: raw ${raw.issues.numErrors} errors / ${raw.issues.numWarnings} warnings; decoded ${decoded.issues.numErrors} errors / ${decoded.issues.numWarnings} warnings`);
  }
}
await mkdir('assets-source/validation', { recursive: true });
await writeFile('assets-source/validation/report.json', JSON.stringify(reports, null, 2));
if (reports.some(r => r.raw.numErrors || r.decoded.numErrors)) process.exitCode = 1;
