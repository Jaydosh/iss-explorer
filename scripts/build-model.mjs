// Turns NASA's 96 MB ISS model into a web-sized one.
// Node names and hierarchy are kept, because the viewer uses them to know what was clicked.
//
//   npm run model                       default settings
//   npm run model -- --tolerance 0.03   let surfaces move by up to about 3 cm (default 1.5 cm)
import { statSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { NodeIO, Logger } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import { Matrix3, Matrix4, Vector3 } from 'three';
import { PARTS } from '../src/parts.js';
import { applyCorrections } from './corrections.mjs';

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const input = arg('in', 'source/nasa-model/iss-igoal.glb');
const output = arg('out', 'public/models/iss.glb');
const tolerance = Number(arg('tolerance', 0.015)); // metres
const hullTolerance = Number(arg('hull-tolerance', 0.0002)); // metres, for hulls and stickers
const unitsPerMetre = 39.3701 * 0.0025816829875; // NASA's file is in inches, shrunk by its root node
const textureStrictness = Number(arg('texture-strictness', 1));
const textureSize = Number(arg('texture', 1024)); // colour textures
const detailTextureSize = Number(arg('detail-texture', 512)); // bump and shine textures

const started = Date.now();
const log = (msg) => console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s] ${msg}`);
const mb = (file) => `${(statSync(file).size / 1e6).toFixed(1)} MB`;
const prims = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives());
const triangles = (doc) => Math.round(prims(doc)
  .reduce((n, p) => n + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0));
const worldScale = (node) => Math.max(...node.getWorldScale().map(Math.abs));

// Size of every named part in metres, counting only vertices that are actually drawn.
function partSizes(doc) {
  const sizes = new Map();
  for (const node of doc.getRoot().listNodes()) {
    if (!node.getMesh()) continue;
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], v = [];
    for (const p of node.getMesh().listPrimitives()) {
      const pos = p.getAttribute('POSITION'), idx = p.getIndices();
      for (let i = 0, n = (idx ?? pos).getCount(); i < n; i++) {
        pos.getElement(idx ? idx.getScalar(i) : i, v);
        for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], v[a]); hi[a] = Math.max(hi[a], v[a]); }
      }
    }
    sizes.set(node.getName(), hi.map((h, a) => ((h - lo[a]) * worldScale(node)) / unitsPerMetre));
  }
  return sizes;
}

// NASA's file stores each facet separately, so facets have to be allowed to merge.
// Texture position and surface direction count as error too, converted to real distances:
// a texture may slide about as far as a surface may move, so logos and labels stay readable.
function surfaceDetail(index, P, nrm, uv, unit) {
  const n = P.length / 3, stride = uv ? 5 : 3, v = [], t = [];
  const attributes = new Float32Array(n * stride);
  for (let i = 0; i < n; i++) {
    attributes.set(nrm.getElement(i, v), i * stride);
    if (uv) attributes.set(uv.getElement(i, t), i * stride + 3);
  }
  const { lo, hi, area } = shape(index, P);
  const extent = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); // the simplifier's own yardstick
  const normalWeight = (0.03 * unit) / extent;
  const weights = [normalWeight, normalWeight, normalWeight];
  if (uv) {
    let uvArea = 0;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map((k) => k * stride + 3);
      uvArea += Math.abs((attributes[b] - attributes[a]) * (attributes[c + 1] - attributes[a + 1])
        - (attributes[c] - attributes[a]) * (attributes[b + 1] - attributes[a + 1])) / 2;
    }
    const distancePerUv = uvArea > 1e-9 ? Math.sqrt(area / uvArea) : 0;
    const uvWeight = (textureStrictness * distancePerUv) / extent;
    weights.push(uvWeight, uvWeight);
  }
  return { attributes, stride, weights };
}

// Drops extra colour and texture-coordinate layers that no material uses.
function dropUnusedLayers(doc) {
  for (const p of prims(doc)) {
    const m = p.getMaterial();
    const used = new Set(['COLOR_0', 'TEXCOORD_0']);
    for (const slot of ['BaseColor', 'Normal', 'MetallicRoughness', 'Occlusion', 'Emissive']) {
      const info = m?.[`get${slot}TextureInfo`]();
      if (info) used.add(`TEXCOORD_${info.getTexCoord()}`);
    }
    for (const s of p.listSemantics()) if (/^(COLOR|TEXCOORD)_/.test(s) && !used.has(s)) p.setAttribute(s, null);
  }
}

// NASA's file has a negative scale on its root node, which mirrors the whole station: port and
// starboard swap and the "Canada" lettering on the arm reads backwards. A half turn about the
// long axis with a positive scale gives the true layout: +X forward, +Y away from Earth, +Z starboard.
function undoMirroring(doc) {
  const [root] = doc.getRoot().listScenes()[0].listChildren();
  const scale = root.getScale();
  if (!scale.every((s) => s < 0)) throw new Error('Root node is not mirrored as expected; check the orientation.');
  root.setScale(scale.map(Math.abs)).setRotation([1, 0, 0, 0]);
}

// Many solid materials are tagged as see-through, which draws them twice and in the wrong order.
async function fixTransparency(doc) {
  const notes = [];
  for (const m of doc.getRoot().listMaterials().filter((m) => m.getAlphaMode() === 'BLEND')) {
    const image = m.getBaseColorTexture()?.getImage();
    let clear = 0, partial = 0;
    if (image) {
      const { data, info } = await sharp(image).ensureAlpha().resize(512, 512, { fit: 'fill', kernel: 'nearest' }).raw().toBuffer({ resolveWithObject: true });
      for (let i = 3; i < data.length; i += info.channels) { if (data[i] < 16) clear++; else if (data[i] < 240) partial++; }
      clear /= info.width * info.height; partial /= info.width * info.height;
    }
    const mode = m.getBaseColorFactor()[3] < 0.95 || partial > 0.2 ? 'BLEND' : clear + partial > 0.0005 ? 'MASK' : 'OPAQUE';
    m.setAlphaMode(mode);
    if (mode === 'MASK') m.setAlphaCutoff(0.5);
    notes.push(`${m.getName()}: ${mode} (clear ${(clear * 100).toFixed(1)}%, partial ${(partial * 100).toFixed(1)}%)`);
  }
  return notes;
}

// Joins pieces that share a clickable part and a material, so browsers have ~250 things to load
// and draw instead of ~840. Positions stay relative to the part, so a part can still be moved.
// Also switches the file to metres and notes a box around each part's main body, for framing it.
function combineParts(doc) {
  const [root] = doc.getRoot().listScenes()[0].listChildren();
  const buffer = doc.getRoot().listBuffers()[0];
  root.setScale(root.getScale().map((s) => s / unitsPerMetre));
  const ancestor = (node, test) => { for (let n = node; n?.getName; n = n.getParentNode()) if (test(n)) return n; return null; };
  const isPart = (n) => PARTS.has(n.getName());
  const groups = new Map(), bodies = {};
  const nodes = doc.getRoot().listNodes();
  const v = new Vector3(), e = [];
  for (const node of nodes.filter((n) => n.getMesh())) {
    const part = ancestor(node, isPart);
    const world = new Matrix4().fromArray(node.getWorldMatrix());
    const isBody = part && ancestor(node, (n) => n.getName()) === part;
    for (const p of node.getMesh().listPrimitives()) {
      const names = p.listSemantics().sort();
      const materials = doc.getRoot().listMaterials();
      const key = [part?.getName(), materials.indexOf(p.getMaterial()), ...names].join('|');
      if (!groups.has(key)) groups.set(key, { target: part ?? root, material: p.getMaterial(), names, pieces: [] });
      groups.get(key).pieces.push({ p, world });
      if (!isBody) continue;
      const box = (bodies[part.getName()] ??= [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]);
      const pos = p.getAttribute('POSITION');
      for (const i of p.getIndices().getArray()) {
        v.fromArray(pos.getElement(i, e)).applyMatrix4(world).toArray(e);
        for (let a = 0; a < 3; a++) { box[a] = Math.min(box[a], e[a]); box[a + 3] = Math.max(box[a + 3], e[a]); }
      }
    }
  }
  const meshes = new Map();
  for (const { target, material, names, pieces } of groups.values()) {
    const toTarget = new Matrix4().fromArray(target.getWorldMatrix()).invert();
    const values = Object.fromEntries(names.map((n) => [n, []]));
    const index = [];
    let count = 0;
    for (const { p, world } of pieces) {
      const matrix = new Matrix4().multiplyMatrices(toTarget, world), normal = new Matrix3().getNormalMatrix(matrix);
      const flip = matrix.determinant() < 0; // mirrored piece: reverse its triangles
      const remap = new Map(), from = p.getIndices().getArray();
      for (let i = 0; i < from.length; i++) {
        const j = from[flip && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i];
        if (!remap.has(j)) {
          remap.set(j, count++);
          for (const n of names) {
            const el = p.getAttribute(n).getElement(j, []);
            if (n === 'POSITION') v.fromArray(el).applyMatrix4(matrix).toArray(el);
            if (n === 'NORMAL') v.fromArray(el).applyMatrix3(normal).normalize().toArray(el);
            for (const x of el) values[n].push(x);
          }
        }
        index.push(remap.get(j));
      }
    }
    const piece = doc.createPrimitive().setMaterial(material)
      .setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(new Uint32Array(index)));
    for (const n of names) {
      piece.setAttribute(n, doc.createAccessor().setType(pieces[0].p.getAttribute(n).getType()).setBuffer(buffer).setArray(new Float32Array(values[n])));
    }
    if (!meshes.has(target)) meshes.set(target, doc.createMesh(target.getName()));
    meshes.get(target).addPrimitive(piece);
  }
  for (const m of doc.getRoot().listMeshes()) if (![...meshes.values()].includes(m)) m.dispose();
  for (const [target, mesh] of meshes) target.setMesh(mesh);
  // Drop nodes that are now empty and have no part beneath them.
  const holdsPart = (n) => isPart(n) || n === root || n.listChildren().some(holdsPart);
  for (const n of nodes.filter((n) => !holdsPart(n))) n.dispose();
  root.setExtras({ bodies: Object.fromEntries(Object.entries(bodies).map(([k, b]) => [k, b.map((x) => Math.round(x * 1000) / 1000)])) });
  return groups.size;
}

// Only touches oversized textures; the rest are already compact WebP files.
async function shrinkTextures(doc) {
  const colour = new Set(doc.getRoot().listMaterials().map((m) => m.getBaseColorTexture()));
  const limit = (t) => (colour.has(t) ? textureSize : detailTextureSize);
  const big = doc.getRoot().listTextures().filter((t) => Math.max(...(t.getSize() ?? [0])) > limit(t));
  await Promise.all(big.map(async (t) => {
    const image = await sharp(t.getImage()).resize(limit(t), limit(t), { fit: 'inside' }).webp({ quality: 88 }).toBuffer();
    t.setImage(new Uint8Array(image)).setMimeType('image/webp');
  }));
  return big.length;
}

// Extent and surface area of the triangles actually drawn, to notice when something thin has vanished.
function shape(index, P) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  let area = 0;
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) {
      if (P[v + k] < lo[k]) lo[k] = P[v + k];
      if (P[v + k] > hi[k]) hi[k] = P[v + k];
    }
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return { lo, hi, area };
}

function simplifyToTolerance(doc) {
  const scaleOf = new Map();
  // Logos sit millimetres above the hull, so hulls and stickers get a much tighter limit than small hardware.
  const precise = new Set();
  for (const node of doc.getRoot().listNodes()) {
    if (node.getMesh() && (!/_Details/i.test(node.getName()) || /Decal|Sticker|Logo|Label/i.test(node.getName()))) precise.add(node.getMesh());
    if (node.getMesh()) scaleOf.set(node.getMesh(), Math.max(scaleOf.get(node.getMesh()) ?? 0, worldScale(node)));
  }
  const result = { full: 0, gentler: 0, untouched: 0 };
  for (const [mesh, scale] of scaleOf) {
    const limit = precise.has(mesh) ? Math.min(hullTolerance, tolerance) : tolerance;
    const unit = unitsPerMetre / scale; // one metre in this mesh's own units
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'), nrm = p.getAttribute('NORMAL'), idx = p.getIndices();
      if (!idx || !nrm || p.getMode() !== 4 || idx.getCount() < 36) continue;
      const index = new Uint32Array(idx.getArray()), P = new Float32Array(pos.getArray());
      const { attributes, stride, weights } = surfaceDetail(index, P, nrm, p.getAttribute('TEXCOORD_0'), unit);
      const was = shape(index, P);
      let best = null;
      for (const share of [1, 0.4, 0.15]) {
        const [next] = MeshoptSimplifier.simplifyWithAttributes(
          index, P, 3, attributes, stride, weights, null, 0, limit * share * unit, ['ErrorAbsolute', 'Permissive']);
        const now = shape(next, P);
        const moved = Math.max(...[0, 1, 2].flatMap((k) => [Math.abs(now.lo[k] - was.lo[k]), Math.abs(now.hi[k] - was.hi[k])]));
        if (moved <= 0.05 * unit && Math.abs(now.area / was.area - 1) <= 0.08) {
          best = next;
          result[share === 1 ? 'full' : 'gentler']++;
          break;
        }
      }
      if (!best) { result.untouched++; continue; }
      p.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(idx.getBuffer()).setArray(new Uint32Array(best)));
    }
  }
  return result;
}

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.encoder': MeshoptEncoder,
  'meshopt.decoder': MeshoptDecoder,
});
const doc = await io.read(input);
doc.setLogger(new Logger(Logger.Verbosity.WARN));
undoMirroring(doc);
applyCorrections(doc, unitsPerMetre);
const before = partSizes(doc);
log(`read ${input}: ${mb(input)}, ${triangles(doc).toLocaleString()} triangles, ${prims(doc).length} pieces, ` +
  `${prims(doc).filter((p) => p.getIndices()?.getCount() === 0).length} already empty`);

// The source is Draco-compressed; drop that so the output uses only meshopt.
doc.getRoot().listExtensionsUsed()
  .filter((e) => e.extensionName === 'KHR_draco_mesh_compression').forEach((e) => e.dispose());

log(`transparency: ${(await fixTransparency(doc)).join('; ')}`);
dropUnusedLayers(doc);
await doc.transform(dedup(), prune({ keepLeaves: true }), weld({ tolerance: 0 }));
log(`tidied: ${prims(doc).length} pieces, ${doc.getRoot().listTextures().length} textures`);
const pieces = simplifyToTolerance(doc);
log(`simplified to ${triangles(doc).toLocaleString()} triangles (${pieces.full} pieces at full strength, ${pieces.gentler} gentler, ${pieces.untouched} left alone)`);

const after = partSizes(doc);
const lost = [...before.keys()].filter((n) => !after.has(n));
if (lost.length) throw new Error(`Lost visible parts: ${lost.join(', ')}`);
const change = [...before].map(([n, s]) => [n, Math.max(...s.map((x, a) => Math.abs(x - after.get(n)[a])))])
  .sort((a, b) => b[1] - a[1]);
log(`size check on ${before.size} parts, biggest changes: ` +
  change.slice(0, 4).map(([n, d]) => `${n} ${(d * 100).toFixed(1)} cm`).join(', '));

log(`joined pieces into ${combineParts(doc)} groups`);
log(`shrank ${await shrinkTextures(doc)} oversized textures`);
doc.setLogger(new Logger(Logger.Verbosity.ERROR)); // repeating textures trigger harmless warnings
await doc.transform(
  reorder({ encoder: MeshoptEncoder }), prune({ keepLeaves: true }), quantize({ quantizePosition: 16 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
mkdirSync(dirname(output), { recursive: true });
await io.write(output, doc);
log(`wrote ${output}: ${mb(output)}, ${triangles(doc).toLocaleString()} triangles, ${prims(doc).length} pieces`);
