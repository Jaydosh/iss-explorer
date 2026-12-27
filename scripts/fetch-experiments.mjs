// Gets NASA's list of experiments and research equipment for the current crew, and saves it as
// src/nasa-list.json. Says what is new or gone, so src/experiments.js can be updated by hand.
import { readFile, writeFile } from 'node:fs/promises';

const SERVICE = 'https://api-g.iss.nasa.gov/PST4-api-public/';
const OUT = new URL('../src/nasa-list.json', import.meta.url);

async function get(path) {
  const response = await fetch(SERVICE + path, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`NASA's list answered ${response.status} for ${path}`);
  return response.json();
}
const ENTITIES = { nbsp: ' ', amp: '&', ndash: '–', mdash: '–', '#8217': '’' };
const clean = (html) => (html ?? '').replace(/<[^>]+>/g, '').replace(/&(#?\w+);/g, (all, name) => ENTITIES[name] ?? all).replace(/\s+/g, ' ').trim();

const crew = (await get('Increments')).find((i) => i.CurrentIncrement === 'Y').Name;
const found = await get(`SearchInvestigationsFTS?searchstring=${crew}`);
const current = found.filter((r) => (r.Increments ?? '').split(/\D+/).includes(crew));
if (current.length < 100) throw new Error(`Only ${current.length} entries came back, so the saved list was left alone.`);

const list = Object.fromEntries(current.sort((a, b) => a.ID - b.ID).map((r) => [r.ID, {
  code: clean(r.Name),
  title: clean(r.Title),
  topic: r.ProjectType === 'Facility' ? 'Research equipment' : r.CategoryName || 'Other',
  agency: r.SponsoringAgency?.match(/\(([^)]+)\)$/)?.[1] ?? r.SponsoringAgency ?? '',
  updated: r.LastModifiedDate?.slice(0, 10) ?? null,
}]));

const before = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{"list":{}}')).list;
for (const id in list) if (!before[id]) console.log(`New: ${id} ${list[id].code}`);
for (const id in before) if (!list[id]) console.log(`Gone: ${id} ${before[id].code}`);

const fetched = new Date().toLocaleDateString('sv-SE');
await writeFile(OUT, `${JSON.stringify({ crew: Number(crew), fetched, list }, null, 1)}\n`);
console.log(`Saved ${current.length} entries for Expedition ${crew}.`);
