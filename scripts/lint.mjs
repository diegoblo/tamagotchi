import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('oxlint/package.json')), 'bin', 'oxlint');
const files = readdirSync('.').filter(path => /\.(?:[cm]?js|tsx?)$/.test(path));
const result = spawnSync(process.execPath, [
  cli, '--deny-warnings', 'src', 'scripts', 'worker', 'evals', 'e2e', ...files
], { stdio: 'inherit' });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
