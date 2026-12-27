// Runs independent checks side by side and prints each result in one piece.
//   node tests/check.mjs                 types and logic tests
//   node tests/check.mjs types logic build
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const bin = (path) => [process.execPath, `node_modules/${path}`];
const CHECKS = {
  types: [...bin('typescript/bin/tsc'), '--noEmit'],
  logic: [...bin('vitest/vitest.mjs'), 'run', '--reporter=dot'],
  build: [...bin('vite/bin/vite.js'), 'build', '--logLevel=warn'],
};

const wanted = process.argv.slice(2).length ? process.argv.slice(2) : ['types', 'logic'];
const results = await Promise.all(
  wanted.map(
    (name) =>
      new Promise((resolve) => {
        const started = Date.now();
        const [cmd, ...args] = CHECKS[name];
        let out = '';
        const child = spawn(cmd, args, { cwd: root, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } });
        child.stdout.on('data', (d) => (out += d));
        child.stderr.on('data', (d) => (out += d));
        child.on('close', (code) => resolve({ name, code, out, seconds: ((Date.now() - started) / 1000).toFixed(1) }));
      }),
  ),
);
for (const r of results) {
  console.log(`${r.code === 0 ? 'PASS' : 'FAIL'}  ${r.name} (${r.seconds}s)`);
  // On failure show everything; on success only the summary lines.
  const text = r.out.trim();
  if (r.code !== 0) console.log(text.slice(0, 12000));
  else if (r.name === 'logic') console.log(text.split('\n').filter((l) => /Tests|Test Files/.test(l)).join('\n'));
}
process.exit(results.some((r) => r.code) ? 1 : 0);
