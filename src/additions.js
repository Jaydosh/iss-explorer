// Simplified shapes for things that are at the station but not in NASA's 3D file.
// Overall sizes come from published figures; surface detail is approximate.
// Spacecraft are drawn from the docking face outwards: `d` is the distance from it, in metres.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const material = (color, roughness, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
const M = {
  white: material(0xe4e4e0, 0.55),
  black: material(0x17181b, 0.5, 0.2),
  grey: material(0x8d9196, 0.5, 0.5),
  silver: material(0xc9ccd0, 0.35, 0.75),
  gold: material(0xb98a3c, 0.4, 0.7),
  blanket: material(0x5d6358, 0.9), // dark thermal blankets on Soyuz and Progress
  engine: material(0x4a4038, 0.5, 0.6, { side: THREE.DoubleSide }),
  cells: material(0x1b2747, 0.35, 0.3),
  cellBack: material(0x9a8f7c, 0.7),
  glass: material(0x0b1118, 0.1, 0.4),
};

// Collects shapes by material, then joins them so each ship is only a few things to draw.
class Kit {
  shapes = new Map();

  add(name, geometry, { at = [0, 0, 0], turn = [0, 0, 0] } = {}) {
    geometry.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)));
    if (!this.shapes.has(name)) this.shapes.set(name, []);
    this.shapes.get(name).push(geometry);
  }

  // A round body from [radius, d] pairs. Each step gets its own points, so edges stay crisp.
  body(name, profile, segments = 48) {
    for (let i = 1; i < profile.length; i++) {
      const [a, b] = [profile[i - 1], profile[i]];
      this.add(name, new THREE.LatheGeometry([new THREE.Vector2(...a), new THREE.Vector2(...b)], segments));
    }
  }

  // The same, but shaded as one smooth curve.
  smoothBody(name, profile, segments = 48) {
    this.add(name, new THREE.LatheGeometry(profile.map((p) => new THREE.Vector2(...p)), segments));
  }

  box(name, size, at, turn) { this.add(name, new THREE.BoxGeometry(...size), { at, turn }); }
  rod(name, radius, length, at, turn) { this.add(name, new THREE.CylinderGeometry(radius, radius, length, 12), { at, turn }); }

  finish(id) {
    const group = new THREE.Group();
    group.userData.name = id;
    for (const [name, list] of this.shapes) group.add(new THREE.Mesh(mergeGeometries(list), M[name]));
    return group;
  }
}

const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const HALF = Math.PI / 2;

// Crew Dragon: 8.1 m tall with its nose closed, 4 m across, trunk 3.7 m across.
function dragon(id) {
  const k = new Kit();
  k.body('grey', [[0.62, 0], [0.8, 0], [0.8, 0.28], [0.95, 0.34]]);
  k.body('white', [[0.95, 0.34], [1.12, 0.62], [1.98, 3.3], [2.0, 3.5]], 64);
  k.body('black', [[2.0, 3.5], [1.86, 3.78]], 64);
  k.body('white', [[1.85, 3.78], [1.85, 7.4]], 64);
  k.body('grey', [[1.85, 7.4], [0, 7.4]], 64);
  // Solar cells wrap half of the trunk; the other half is white radiator.
  k.add('cells', new THREE.CylinderGeometry(1.87, 1.87, 3.3, 40, 1, true, 0, Math.PI), { at: [0, 5.6, 0] });
  for (let i = 0; i < 4; i++) {
    const a = i * HALF;
    const fin = new THREE.Shape([[0, 0], [0.62, 0.55], [0.62, 1.55], [0, 2.5]].map((p) => new THREE.Vector2(...p)));
    const blade = new THREE.ExtrudeGeometry(fin, { depth: 0.08, bevelEnabled: false });
    blade.translate(1.84, 4.85, -0.04);
    k.add(i % 2 ? 'white' : 'black', withIndex(blade), { turn: [0, a, 0] });
    // Escape engine pods between the fins
    const p = a + Math.PI / 4;
    const pod = new THREE.CapsuleGeometry(0.46, 1.25, 8, 20).scale(0.5, 1, 1).rotateZ(-0.31).translate(1.7, 2.4, 0);
    k.add('white', pod, { turn: [0, p, 0] });
    if (i % 2 === 0) { // a window on each side
      k.add('glass', new THREE.CircleGeometry(0.2, 24).rotateY(HALF).rotateZ(-0.31).translate(1.63, 2.1, 0), { turn: [0, a, 0] });
    }
  }
  // Nose cone, hinged open beside the docking ring
  const nose = new THREE.SphereGeometry(1.0, 36, 12, 0, Math.PI * 2, 0, HALF).scale(1, 0.95, 1);
  k.add('white', nose, { at: [-1.98, 0.5, 0], turn: [0, 0, 1.75] });
  k.add('black', new THREE.CircleGeometry(0.98, 36).rotateX(HALF), { at: [-1.98, 0.5, 0], turn: [0, 0, 1.75] });
  k.box('grey', [0.5, 0.12, 0.3], [-1.18, 0.55, 0]);
  return k.finish(id);
}

// Three.js makes extruded shapes without an index; joining needs every shape to have one.
function withIndex(geometry) {
  const n = geometry.attributes.position.count;
  geometry.setIndex(Array.from({ length: n }, (_, i) => i));
  return geometry;
}

// Cygnus XL: 7.89 m long, 3.07 m across, with two round UltraFlex solar arrays.
function cygnus(id) {
  const k = new Kit();
  k.body('grey', [[0.9, 0], [1.02, 0], [1.02, 0.3]]);
  k.body('silver', [[1.02, 0.3], [1.5, 0.55], [1.535, 0.62], [1.535, 6.25], [1.5, 6.32], [1.3, 6.5]], 64);
  for (let d = 1.2; d < 6.2; d += 0.98) k.add('grey', new THREE.TorusGeometry(1.535, 0.018, 6, 64).rotateX(HALF), { at: [0, d, 0] });
  k.body('gold', [[1.3, 6.5], [1.4, 6.55], [1.4, 7.35], [1.1, 7.42], [0, 7.42]], 12);
  k.body('engine', [[0.12, 7.4], [0.2, 7.55], [0.36, 7.89]], 28);
  for (const side of [1, -1]) {
    const reach = 1.4 + 0.75 + 1.85;
    k.rod('grey', 0.05, 0.85, [0, 6.95, side * 1.78], [HALF, 0, 0]);
    k.add('cells', new THREE.CylinderGeometry(1.85, 1.85, 0.03, 10), { at: [0, 6.95, side * reach] });
    k.add('cellBack', new THREE.CylinderGeometry(1.84, 1.84, 0.02, 10), { at: [0, 6.92, side * reach] });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.box('grey', [0.025, 0.05, 1.83], [Math.sin(a) * 0.915, 6.95, side * reach + Math.cos(a) * 0.915], [0, a, 0]);
    }
    k.add('grey', new THREE.CylinderGeometry(0.14, 0.14, 0.1, 16), { at: [0, 6.95, side * reach] });
  }
  return k.finish(id);
}

// Soyuz and Progress share their rear half: engine section and two solar wings, 10.7 m tip to tip.
function russianShip(id, isSoyuz) {
  const k = new Kit(), length = isSoyuz ? 7.48 : 7.4;
  k.body('grey', [[0.4, 0], [0.66, 0], [0.66, 0.22], [0.7, 0.25]]);
  // Front cabin: 2.26 m wide on Soyuz, 2.2 m on Progress
  const r = isSoyuz ? 1.13 : 1.1, from = 0.25, to = 2.75;
  k.smoothBody('blanket', curve(28, (t) => {
    const x = t * 2 - 1; // rounded ends with a short straight middle
    return [Math.max(0.68, r * Math.sqrt(Math.max(0, 1 - Math.max(0, (Math.abs(x) - 0.12) / 0.88) ** 2.6))), from + t * (to - from)];
  }));
  if (isSoyuz) {
    k.smoothBody('blanket', [[0.68, 2.75], [0.72, 2.85], ...curve(16, (t) => [0.72 + 0.38 * Math.sin(t * HALF) ** 0.85, 2.85 + t * 1.9]), [1.1, 4.9]]);
    k.add('glass', new THREE.CircleGeometry(0.17, 20).rotateY(HALF).translate(1.06, 3.9, 0));
    k.rod('black', 0.07, 0.4, [0, 3.7, 1.15], [HALF, 0, 0]); // periscope
  } else {
    k.body('blanket', [[0.68, 2.75], [0.9, 2.85], [1.1, 3.2], [1.1, 4.9]]); // fuel section in place of a cabin
  }
  k.body('grey', [[1.1, 4.9], [1.02, 4.92], [1.02, 5.12], [1.1, 5.14]]);
  k.body('blanket', [[1.1, 5.14], [1.1, 6.35], [1.36, 6.95], [1.36, 7.1]]);
  k.body('white', [[1.112, 5.3], [1.112, 6.2]]); // radiator band
  k.body('grey', [[1.36, 7.1], [1.2, 7.14], [0, 7.14]]);
  k.body('engine', [[0.16, 7.1], [0.24, 7.2], [0.36, length]], 28);
  for (const side of [1, -1]) {
    k.rod('grey', 0.05, 0.6, [0, 6.35, side * 1.35], [HALF, 0, 0]);
    for (let i = 0; i < 4; i++) {
      const z = side * (1.6 + 0.47 + i * 0.945);
      k.box('cells', [0.02, 1.4, 0.91], [0.012, 6.35, z]);
      k.box('cellBack', [0.02, 1.4, 0.91], [-0.012, 6.35, z]);
    }
  }
  // Rendezvous antennas
  k.rod('grey', 0.03, 1.0, [0.95, 1.0, 0.6], [0.35, 0, -0.9]);
  k.add('white', new THREE.CylinderGeometry(0.26, 0.1, 0.12, 20), { at: [1.4, 0.75, 0.72], turn: [0, 0, 0.3] });
  k.rod('grey', 0.03, 0.8, [-1.2, 5.6, 0.5], [0, 0, 1.1]);
  k.add('white', new THREE.CylinderGeometry(0.2, 0.08, 0.1, 20), { at: [-1.6, 5.4, 0.5], turn: [0, 0, 0.3] });
  return k.finish(id);
}

// Newer experiments: plain boxes of about the right size, on the mounting plates they use.
function experiment(id, size, top) {
  const k = new Kit(), [x, y, z] = size;
  k.box('grey', [x, 0.08, z], [0, 0.04, 0]);
  k.box('white', [x * 0.92, y - 0.08, z * 0.92], [0, 0.08 + (y - 0.08) / 2, 0]);
  k.box(top, [x * 0.5, 0.14, z * 0.5], [x * 0.1, y + 0.07, z * 0.08]);
  k.add('black', new THREE.CylinderGeometry(0.12, 0.12, 0.12, 20), { at: [-x * 0.28, y + 0.06, -z * 0.26] });
  return k.finish(id);
}

// Where each one goes: `at` is the docking face or mounting plate, `out` points away from the
// station, and `roll` turns it about that line. Rolls are chosen to clear their neighbours.
const PLACES = [
  { make: () => dragon('Ship_Dragon'), at: [11.7, 0.32, 0], out: [0, 1, 0], roll: 0 },
  { make: () => cygnus('Ship_Cygnus'), at: [-4.5, -7.05, 0], out: [0, -1, 0], roll: 0 },
  { make: () => russianShip('Ship_Soyuz', true), at: [-23.69, -21.7, 0], out: [0, -1, 0], roll: 0 },
  { make: () => russianShip('Ship_Progress_97', false), at: [-11.13, -11.25, 0], out: [0, -1, 0], roll: 0 },
  { make: () => russianShip('Ship_Progress_96', false), at: [-23.69, 0.95, 0], out: [0, 1, 0], roll: 0 },
  { make: () => russianShip('Ship_Progress_95', false), at: [-35.75, -4.35, 0], out: [-1, 0, 0], roll: 0 },
  { make: () => experiment('Payload_ACES', [1.17, 0.9, 1.1], 'gold'), at: [10.95, -6.83, 8.91], out: [0, -1, 0], roll: 0 },
  { make: () => experiment('Payload_STP_H10', [1.15, 0.9, 1.1], 'silver'), at: [10.95, -3.46, 9.47], out: [0, 0, 1], roll: 0 },
  { make: () => experiment('Payload_STP_H11', [1.15, 0.9, 1.1], 'silver'), at: [10.95, -2.89, 8.91], out: [0, 1, 0], roll: 0 },
  { make: () => experiment('Payload_CLARREO', [1.1, 0.8, 1.15], 'gold'), at: [0.26, -6.58, -24.45], out: [0, 0, -1], roll: 0 },
];

export function addMissingPieces(station) {
  for (const { make, at, out, roll } of PLACES) {
    const piece = make();
    piece.position.set(...at);
    piece.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...out))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), roll));
    station.add(piece);
  }
}
