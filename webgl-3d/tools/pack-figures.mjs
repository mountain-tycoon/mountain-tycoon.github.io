// Figurenmodelle verkleinern (nach `make-figures.py`): Normalen, UVs und Knochengewichte als kleine Ganzzahlen, dazu
// Meshopt-Kompression. Die ORTE der Ecken bleiben Gleitkommazahlen in Metern – SkiBody.js rechnet damit (Flattern,
// Muster, Aufdruck). Geladen wird mit dem Meshopt-Entpacker von three.js (`setMeshoptDecoder`).
// Aufruf (in webgl-3d/):  node tools/pack-figures.mjs public/figures/skier.glb public/figures/skier_f.glb …
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder, prune, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
for (const file of process.argv.slice(2)) {
    const before = statSync(file).size, doc = await io.read(file);
    if (doc.getRoot().listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) { console.log(file, 'ist schon gepackt'); continue; }
    await doc.transform(dedup(), prune(), reorder({ encoder: MeshoptEncoder }),
        quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|COLOR|JOINTS|WEIGHTS)(_\d+)?$/, quantizeNormal: 8, quantizeTexcoord: 12, quantizeWeight: 8 }));
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
    await io.write(file, doc);
    console.log(file, before, '→', statSync(file).size);
}
