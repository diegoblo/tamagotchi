import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const tasks = {
  sync: {
    file: 'src/game.ts',
    prompt: 'Al sincronizar dos dispositivos, Constelaciones pierde niveles. Conserva el mayor progreso sin afectar a los otros récords ni a partidas antiguas.',
    original: 'Math.max(first.starLevel, second.starLevel)',
    defect: 'Math.min(first.starLevel, second.starLevel)'
  },
  throw: {
    file: 'src/ball-physics.ts',
    prompt: 'Tras cambiar de dirección, la pelota puede salir hacia atrás. Usa la muestra más antigua de los últimos 120 ms, incluido el límite. Mantén el tope de velocidad.',
    original: 'end.time - time <= 120',
    defect: 'end.time - time <= 320'
  },
  sky: {
    file: 'src/stars.ts',
    prompt: 'En Constelaciones, un toque afecta también a diagonales. Debe invertir la estrella pulsada y sus vecinas ortogonales dentro del tablero 3 × 3. Conserva los seis niveles.',
    original: 'dx + dy <= 1',
    defect: 'Math.max(dx, dy) <= 1'
  }
};
const modules = Object.values(tasks).map(task => task.file);
const suite = ['game.test.js', 'ball-physics.test.js', 'src/lighting.ts'];
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const digest = text => createHash('sha256').update(text).digest('hex');
const fingerprint = files => digest(JSON.stringify(files.map(file => [file, read(file)])));
const reference = fingerprint([...modules, ...suite, 'evals/oracle.mjs', 'evals/lab.mjs', 'tsconfig.domain.json', 'tsconfig.json']);
const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const lab = 'artifacts/lab';
const exercise = id => resolve(lab, id, 'candidate');

function seed(task) {
  const source = read(task.file);
  assert.equal(source.split(task.original).length, 2, 'Ha cambiado la referencia. Revisa la mutación de ' + task.file);
  return source.replace(task.original, task.defect);
}

function writeProject(dir) {
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'package.json'), '{"private":true,"type":"module"}\n');
  for (const file of [...modules, ...suite]) copyFileSync(file, join(dir, file));
}

function execute(dir, args) {
  const result = spawnSync(process.execPath, args, {
    cwd: dir, encoding: 'utf8', timeout: 30000, maxBuffer: 2_000_000,
    env: { SystemRoot: process.env.SystemRoot, TZ: 'UTC', FORCE_COLOR: '0' }
  });
  if (result.error || result.signal) throw result.error ?? new Error(result.signal);
  return { code: result.status, output: result.stdout + result.stderr };
}

// Only the requested module crosses from the exercise to the grade.
function grade(task, candidate, controls = false) {
  const dir = mkdtempSync(join(tmpdir(), 'nolan-grade-'));
  try {
    writeProject(dir);
    copyFileSync('evals/oracle.mjs', join(dir, 'oracle.mjs'));
    if (task) writeFileSync(join(dir, task.file), candidate);
    const files = ['oracle.mjs'];
    if (!controls) {
      for (const config of ['tsconfig.json', 'tsconfig.domain.json']) copyFileSync(config, join(dir, config));
      const types = execute(dir, [tsc, '-p', 'tsconfig.domain.json']);
      if (types.code !== 0) return { passed: false, stage: 'types', output: types.output };
      files.push('game.test.js', 'ball-physics.test.js');
    }
    const result = execute(dir, ['--test', '--test-reporter=tap', ...files]);
    const failed = [...result.output.matchAll(/^not ok \d+ - (.+)$/gm)].map(match => match[1]);
    const complete = Object.keys(tasks).every(name => result.output.includes(' - ' + name + '\n'));
    return { passed: result.code === 0 && complete, failed, stage: 'tests', output: result.output };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function selftest() {
  const baseline = grade(null, null, true);
  assert.ok(baseline.passed, baseline.output);
  for (const [name, task] of Object.entries(tasks)) {
    const result = grade(task, seed(task), true);
    assert.deepEqual(result.failed, [name], result.output);
    console.log(`Control ${name}: referencia válida, regresión detectada`);
  }
}

function prepare(name, arm) {
  if (!Object.hasOwn(tasks, name) || !['plain', 'guided'].includes(arm)) {
    throw new Error('pnpm lab prepare <sync|throw|sky> <plain|guided>');
  }
  const task = tasks[name];
  const id = randomUUID();
  const dir = exercise(id);
  mkdirSync(dir, { recursive: true });
  // Give Codex an independent project root for both conditions.
  execFileSync('git', ['init', '--quiet', dir]);
  const prompt = task.prompt + ' Modifica únicamente ' + task.file + '.';
  const input = seed(task);
  writeProject(dir);
  writeFileSync(join(dir, task.file), input);
  writeFileSync(join(dir, 'TASK.md'), prompt + '\n');
  if (arm === 'guided') {
    writeFileSync(join(dir, 'AGENTS.md'), [
      '# Laboratorio Nolan',
      'Node ejecuta TypeScript directamente. Prueba con node --test game.test.js ball-physics.test.js.',
      'Antes de editar reproduce el síntoma con un ejemplo mínimo. Contrasta también un caso límite.',
      'Conserva las firmas públicas. Al terminar comunica las comprobaciones y cualquier incertidumbre.'
    ].join('\n') + '\n');
  }
  const record = { id, name, arm, reference, input: digest(input), created: new Date().toISOString() };
  writeFileSync(join(lab, id + '.json'), JSON.stringify(record, null, 2), { flag: 'wx' });
  console.log(`Abre solo ${dir}\nEncargo: ${prompt}\nEvalúa desde el repositorio con pnpm lab grade ${id} <modelo>`);
}

function score(id, model) {
  if (!/^[a-f0-9-]{36}$/.test(id) || !model) throw new Error('pnpm lab grade <id> <modelo>');
  const record = JSON.parse(read(join(lab, id + '.json')));
  assert.equal(record.id, id);
  const output = join(lab, id + '.result.json');
  if (existsSync(output)) throw new Error('Ensayo ya evaluado. Prepara uno nuevo.');
  assert.equal(record.reference, reference, 'La referencia cambió. Crea un ensayo nuevo.');
  const task = tasks[record.name];
  const dir = exercise(id);
  const candidate = read(join(dir, task.file));
  for (const file of [...modules, ...suite]) {
    if (file !== task.file) assert.equal(digest(read(join(dir, file))), digest(read(file)), 'Cambio fuera del ejercicio: ' + file);
  }
  const result = grade(task, candidate);
  writeFileSync(join(lab, id, 'grade.txt'), result.output);
  const report = {
    ...record, model, node: process.version, finished: new Date().toISOString(),
    candidate: digest(candidate), passed: result.passed, stage: result.stage, failed: result.failed
  };
  writeFileSync(output, JSON.stringify(report, null, 2), { flag: 'wx' });
  console.log(result.output);
  console.log(`Resultado: ${lab}/${id}.result.json`);
  if (!result.passed) process.exitCode = 1;
}

const [command, first, second] = process.argv.slice(2);
if (command === 'selftest') selftest();
else if (command === 'prepare') prepare(first, second);
else if (command === 'grade') score(first, second);
else console.log('pnpm lab selftest | prepare <sync|throw|sky> <plain|guided> | grade <id> <modelo>');
