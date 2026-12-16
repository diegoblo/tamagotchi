import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'artifacts/lab';
const groups = new Map();
let controls = 0;
for (const file of existsSync(dir) ? readdirSync(dir).sort() : []) {
  if (!file.endsWith('.result.json')) continue;
  const trial = JSON.parse(readFileSync(join(dir, file), 'utf8'));
  if (trial.model.startsWith('control-')) {
    controls++;
    continue;
  }
  const { reference, node, model, name, input, arm } = trial;
  const key = JSON.stringify([reference, node, model, name, input]);
  if (!groups.has(key)) {
    groups.set(key, { reference, node, model, name, input,
      plain: { passes: 0, trials: 0 }, guided: { passes: 0, trials: 0 } });
  }
  const bucket = groups.get(key)[arm];
  bucket.trials++;
  if (trial.passed) bucket.passes++;
}

const comparisons = [...groups.values()].map(group => {
  const { plain, guided } = group;
  const difference = plain.trials && guided.trials
    ? guided.passes / guided.trials - plain.passes / plain.trials
    : null;
  return { ...group, difference };
});
console.log(JSON.stringify({ controlsExcluded: controls, comparisons }, null, 2));
