import { createHash, randomUUID } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const mode = process.argv[2];
if (!['quick', 'full'].includes(mode)) throw new Error('Usa pnpm check o pnpm verify.');
const require = createRequire(import.meta.url);
const tsc = require.resolve('typescript/bin/tsc');
const run = randomUUID();
const dir = resolve('artifacts', run);
mkdirSync(dir, { recursive: true });

function revision() {
  const result = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
  return result.status === 0 ? result.stdout.trim() : null;
}

// A commit alone does not identify a working tree with pending changes.
function fingerprint() {
  const hash = createHash('sha256');
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    encoding: 'utf8'
  }).split('\0').filter(Boolean).sort();
  for (const file of files) {
    try {
      const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
      hash.update(file + '\0' + digest);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
  }
  return hash.digest('hex');
}

const report = {
  schema: 1, run, mode, started: new Date().toISOString(), revision: revision(),
  node: process.version, os: process.platform, arch: process.arch,
  browser: mode === 'full' ? process.env.BROWSER_CHANNEL || 'chromium' : null,
  status: 'running', steps: []
};
const save = () => writeFileSync(dir + '/summary.json', JSON.stringify(report, null, 2) + '\n');

function step(name, args, hint) {
  console.log(`\n[verification] ${name}`);
  const start = performance.now();
  const result = spawnSync(process.execPath, args, {
    stdio: 'inherit',
    env: { ...process.env, NOLAN_REPORT_DIR: dir }
  });
  const ok = result.status === 0;
  report.steps.push({
    name, ok, durationMs: Math.round(performance.now() - start),
    exit: result.status, signal: result.signal, hint: ok ? undefined : hint
  });
  save();
  if (!ok) throw new Error(`${name} — ${result.error?.message ?? hint}`);
}

console.log(`Informe: artifacts/${run}/summary.json`);
try {
  report.source = report.revision ? fingerprint() : null;
  save();
  step('lint', ['scripts/lint.mjs'], 'Reproduce con pnpm lint.');
  step('domain', [tsc, '-p', 'tsconfig.domain.json'], 'Mantén DOM, almacenamiento y red fuera de las reglas compartidas.');
  step('types', [tsc, '--noEmit'], 'Reproduce con pnpm typecheck.');
  const tests = readdirSync('.').filter(path => path.endsWith('.test.js')).sort();
  if (!tests.length) throw new Error('Faltan las pruebas unitarias.');
  step('unit', ['--test', ...tests], 'Reproduce con pnpm test.');
  if (mode === 'full') {
    step('controls', ['evals/lab.mjs', 'selftest'], 'Revisa la referencia y cada mutación de evals/.');
    step('build', ['scripts/build.mjs'], 'Reproduce con pnpm build.');
    step('distribution', ['scripts/check-distribution.mjs'], 'Revisa el manifiesto, la caché y los recursos del Worker.');
    step('browser', [require.resolve('@playwright/test/cli'), 'test'], 'Consulta browser.json y las trazas de test-results/.');
  }
  if (report.source && fingerprint() !== report.source) throw new Error('El código cambió durante la prueba. Repite la ejecución.');
  report.status = 'passed';
} catch (error) {
  report.status = 'failed';
  report.error = error.message;
  console.error(error.message);
  process.exitCode = 1;
} finally {
  report.finished = new Date().toISOString();
  save();
  console.log(`\n${mode}: ${report.status} · artifacts/${run}/summary.json`);
}
