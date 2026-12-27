// Names the country or sea at a spot on Earth. Outlines are coarse: good to a few tens of kilometres.
import places from './places.json';

function inRing(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, ay, bx, by] = [ring[i], ring[i + 1], ring[j], ring[j + 1]];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}
// A shape is an outer edge followed by any holes in it.
const at = (list, x, y) => list.find((p) => p.shapes.some((rings) => rings.filter((ring) => inRing(ring, x, y)).length % 2 === 1))?.name;

export function placeAt(latitude, longitude) {
  // Rounded coastlines leave slivers between land and sea, so look around a little when nothing matches.
  for (const reach of [0, 0.5, 1, 2, 4]) {
    for (let turn = 0; turn < (reach ? 8 : 1); turn++) {
      const x = longitude + reach * Math.cos((turn * Math.PI) / 4), y = latitude + reach * Math.sin((turn * Math.PI) / 4);
      const wrapped = ((((x + 180) % 360) + 360) % 360) - 180;
      const sea = at(places.seas, wrapped, y), land = at(places.land, wrapped, y);
      if (land || sea) return land ? { name: land, near: reach > 0 } : { name: sea, near: false };
    }
  }
  return null;
}
