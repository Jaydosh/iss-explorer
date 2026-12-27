// Stops a broken NASA list from being published: loads the site's data and checks every entry.
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error' });
try {
  const { EXPERIMENTS, CREW, LIST_UPDATED } = await vite.ssrLoadModule('/src/experiments.js');
  const { PARTS } = await vite.ssrLoadModule('/src/parts.js');
  const problems = [];
  if (!Number.isInteger(CREW)) problems.push(`The crew number is ${CREW}`);
  if (LIST_UPDATED.includes('Invalid')) problems.push('The list has no valid date');
  for (const e of EXPERIMENTS.values()) {
    if (!e.name || !e.code || !e.topic || !e.why) problems.push(`${e.id}: something is missing`);
    if (/undefined|Invalid Date/.test(JSON.stringify(e))) problems.push(`${e.id}: broken text`);
    if (e.where.some((part) => !PARTS.has(part))) problems.push(`${e.id}: unknown place`);
  }
  if (problems.length) throw new Error(`Not safe to publish:\n${problems.join('\n')}`);
  console.log(`All ${EXPERIMENTS.size} entries for Expedition ${CREW} are complete.`);
} finally {
  await vite.close();
}
