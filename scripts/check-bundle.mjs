import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'client', 'dist');
const assets = path.join(dist, 'assets');
const entryLimit = 250 * 1024;
const chunkLimit = 500 * 1024;
const forbiddenProductionMarkers = [
  'DemoAdmin123!',
  'DemoCustomer123!',
  'mariam@nileclinic.medwaste.test',
  'resetMedwasteMockDb',
  'setupWorker',
  'Mock Service Worker',
];

const html = await readFile(path.join(dist, 'index.html'), 'utf8').catch(() => {
  throw new Error('Production client output is missing. Run `npm run build` first.');
});
const entrySource = html.match(/<script\b[^>]*\bsrc="([^"]+\.js)"/i)?.[1];
if (!entrySource) throw new Error('Could not find the production entry script in client/dist/index.html.');
const entryName = path.basename(new URL(entrySource, 'https://medwaste.invalid').pathname);
const javascript = (await readdir(assets)).filter((file) => file.endsWith('.js'));
const measurements = await Promise.all(javascript.map(async (name) => {
  const file = path.join(assets, name);
  const [details, source] = await Promise.all([stat(file), readFile(file, 'utf8')]);
  return { name, size: details.size, gzip: gzipSync(source).byteLength, source };
}));
const failures = [];
const entry = measurements.find(({ name }) => name === entryName);
if (!entry) failures.push(`Entry chunk ${entryName} was not found in client/dist/assets.`);
else if (entry.size > entryLimit) failures.push(`Entry ${entry.name} is ${(entry.size / 1024).toFixed(1)} kB; budget is 250 kB.`);

for (const chunk of measurements) {
  if (chunk.size > chunkLimit) failures.push(`Chunk ${chunk.name} is ${(chunk.size / 1024).toFixed(1)} kB; budget is 500 kB.`);
  const marker = forbiddenProductionMarkers.find((value) => chunk.source.includes(value));
  if (marker) failures.push(`Production chunk ${chunk.name} contains mock-only marker "${marker}".`);
}

console.log(`Entry: ${entry?.name ?? 'missing'} ${(entry?.size / 1024).toFixed(1)} kB (${(entry?.gzip / 1024).toFixed(1)} kB gzip); limit 250 kB.`);
console.log(`JavaScript chunks checked: ${measurements.length}; largest: ${[...measurements].sort((a, b) => b.size - a.size).slice(0, 5).map(({ name, size }) => `${name} ${(size / 1024).toFixed(1)} kB`).join(', ')}.`);
if (failures.length) {
  console.error(failures.map((failure) => `FAIL: ${failure}`).join('\n'));
  process.exitCode = 1;
} else {
  console.log('Bundle limits pass; no mock-only markers found in production JavaScript.');
}
