// Shrinks Natural Earth's public-domain maps into src/places.json, used to name what the station is over.
// Needs, from https://github.com/nvkelso/natural-earth-vector (folder geojson):
//   source/earth/countries.geojson  (ne_110m_admin_0_countries)
//   source/earth/seas.geojson       (ne_110m_geography_marine_polys)
import { readFile, writeFile } from 'node:fs/promises';

const read = async (name) => JSON.parse(await readFile(new URL(`../source/earth/${name}.geojson`, import.meta.url), 'utf8')).features;
const NEVER_ABOVE = 53; // the station stays between about 52 degrees north and south
const THE = /^(United|Netherlands|Philippines|Bahamas|Solomon|Falkland|Czech|Dominican Republic|Central African|Democratic Republic|Republic of the|Gambia|French Southern)/;

const PLAINER = {
  'Lao PDR': 'Laos', 'Dem. Rep. Korea': 'North Korea', 'Republic of Korea': 'South Korea', 'Russian Federation': 'Russia',
  'Kingdom of eSwatini': 'Eswatini', 'Brunei Darussalam': 'Brunei', 'The Gambia': 'the Gambia',
  'Falkland Islands / Malvinas': 'Falkland Islands (Malvinas)',
};

const area = (ring) => Math.abs(ring.reduce((sum, [x, y], i) => { const [a, b] = ring[(i + 1) % ring.length]; return sum + x * b - a * y; }, 0)) / 2;
function outline({ geometry: { type, coordinates } }) {
  const shapes = type === 'Polygon' ? [coordinates] : coordinates;
  return shapes.filter(([edge]) => edge.some(([, y]) => Math.abs(y) < NEVER_ABOVE)).map((rings) => rings.map((ring) => {
    const points = ring.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    return points.filter((p, i) => i === 0 || p[0] !== points[i - 1][0] || p[1] !== points[i - 1][1]).flat();
  }).filter((ring) => ring.length >= 6));
}
const tidy = (name) => name.toLowerCase().replace(/\b(?!of\b)[a-z]/g, (c) => c.toUpperCase());

const land = (await read('countries')).map((f) => {
  const name = PLAINER[f.properties.NAME_LONG] ?? f.properties.NAME_LONG;
  return { name: THE.test(name) ? `the ${name}` : name, shapes: outline(f) };
});
const seas = (await read('seas')).map((f) => {
  const name = tidy(f.properties.name), polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  return { name: name.endsWith('Bay') ? name : `the ${name}`, size: polygons.reduce((sum, p) => sum + area(p[0]), 0), shapes: outline(f) };
}).sort((a, b) => a.size - b.size).map(({ name, shapes }) => ({ name, shapes })); // small seas win over the ocean around them

const places = { land: land.filter((p) => p.shapes.length), seas: seas.filter((p) => p.shapes.length) };
await writeFile(new URL('../src/places.json', import.meta.url), JSON.stringify(places));
console.log(`${places.land.length} countries, ${places.seas.length} seas: ${places.land.map((p) => p.name).join(', ')}\n${places.seas.map((p) => p.name).join(', ')}`);
