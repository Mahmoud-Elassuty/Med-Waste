import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vitest = path.join(root, 'node_modules', 'vitest', 'vitest.mjs');
const testFile = path.join(root, 'client', 'src', 'lib', 'dateMatrix.test.ts');
const matrix = [
  { now: '2026-12-31T22:30:00.000Z', tz: 'UTC' },
  { now: '2027-01-01T00:30:00.000Z', tz: 'America/Los_Angeles' },
  { now: '2026-11-28T09:00:00.000Z', tz: 'Africa/Cairo' },
  { now: '2026-11-27T18:00:00.000Z', tz: 'Africa/Cairo' },
  { now: '2028-02-29T09:00:00.000Z', tz: 'Africa/Cairo' },
];

for (const { now, tz } of matrix) {
  console.log(`\nDate matrix: TEST_NOW=${now} TZ=${tz}`);
  const result = spawnSync(process.execPath, [vitest, 'run', '--maxWorkers=2', testFile], {
    cwd: root,
    env: { ...process.env, TEST_NOW: now, TZ: tz },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
