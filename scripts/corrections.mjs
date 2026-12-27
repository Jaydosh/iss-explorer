// Brings NASA's snapshot up to date with the station as it was on December 26, 2026.
// Everything here moves, copies or removes pieces already in NASA's file.
// Things NASA's file lacks (spacecraft, newer experiments) are drawn in src/additions.js.
import { Matrix4, Quaternion, Vector3 } from 'three';

export function applyCorrections(doc, unitsPerMetre) {
  const [root] = doc.getRoot().listScenes()[0].listChildren();
  const find = (name) => {
    const node = doc.getRoot().listNodes().find((n) => n.getName() === name);
    if (!node) throw new Error(`"${name}" is missing from the NASA file, so a correction can't be applied.`);
    return node;
  };
  const place = (node, { t, r, s }) => node.setTranslation(t).setRotation(r).setScale(s);
  const placeOf = (n) => ({ t: n.getTranslation(), r: n.getRotation(), s: n.getScale() });
  const copy = (node, rename) => {
    const twin = doc.createNode(rename(node.getName())).setMesh(node.getMesh());
    place(twin, placeOf(node));
    for (const child of node.listChildren()) twin.addChild(copy(child, rename));
    return twin;
  };
  const remove = (name) => {
    const pieces = [];
    find(name).traverse((n) => pieces.push(n)); // listed first, because removing one detaches its children
    for (const n of pieces) n.dispose();
  };

  // Puts a node where a change in the finished station (in metres) would leave it.
  const move = (node, from, change, parent) => {
    const scale = new Matrix4().makeScale(unitsPerMetre, unitsPerMetre, unitsPerMetre);
    const local = new Matrix4().fromArray(parent.getWorldMatrix()).invert()
      .multiply(scale).multiply(change).multiply(scale.clone().invert()).multiply(from);
    const t = new Vector3(), r = new Quaternion(), s = new Vector3();
    local.decompose(t, r, s);
    node.getParentNode()?.removeChild(node);
    parent.addChild(node);
    place(node, { t: t.toArray(), r: r.toArray(), s: s.toArray() });
  };
  const worldOf = (n) => new Matrix4().fromArray(n.getWorldMatrix());

  // Roll-out solar arrays 7 and 8, installed October 29 and November 5, 2026. Each is copied from
  // the neighbouring wing that points the same way, 15 m along the backbone.
  for (const [from, to, wing, along] of [['P64B', 'P42A', 'P4_Array_2A', 15.01], ['S41A', 'S63B', 'S6_3B_Array', 15.08]]) {
    const original = find(`IROSA_Deployed_${from}`);
    move(copy(original, (n) => n.replace(from, to)), worldOf(original), new Matrix4().makeTranslation(0, 0, along), find(wing));
  }

  // ASIM went back to its first position when STP-H7 left.
  place(find('Payload_ASIM'), placeOf(find('Payload_STP_H7')));
  remove('Payload_STP_H7');
  remove('Payload_AWE'); // replaced by CLARREO Pathfinder in May 2026

  // STP-H8 and STP-H9 traded slots in September 2025.
  const h8 = find('STP-H8_Body'), h9 = find('STP-H9'), slot = placeOf(h8);
  place(h8, placeOf(h9));
  place(h9, slot);

  // NICER left its carrier on December 15, 2026 and is stowed on the outside of the Cygnus XL cargo
  // ship. Its exact spot there isn't public, so it is laid on the forward side.
  const nicer = find('Payload_NICER');
  const foot = [0.61, 5.6, 25.86]; // of the telescope on its old carrier, in metres
  const side = [-2.98, -11, 0]; // of Cygnus
  move(nicer, worldOf(nicer), new Matrix4().makeTranslation(...side)
    .multiply(new Matrix4().makeRotationZ(-Math.PI / 2))
    .multiply(new Matrix4().makeTranslation(...foot.map((x) => -x))), root);
}
