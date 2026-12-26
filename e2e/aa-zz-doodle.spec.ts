/* TEMPORAL (solo en la rama e2e/): corre las partidas completas y las mediciones de sonido en GitHub. */
import { spawn } from 'node:child_process';
import { expect, test } from '@playwright/test';
test.describe.configure({ retries: 0 });
for (const s of ['test-soundtrack-live', 'test-youdraw', 'test-doodle']) test(s, async ({}, info) => {
  test.skip(info.project.name !== 'desktop'); test.setTimeout(600_000);
  const dir = `test-results/${s}`;
  const out = await new Promise<string>((res) => { const p = spawn(process.execPath, [`scripts/${s}.mjs`], { env: { ...process.env, YD_SHOTS: dir, DOODLE_SHOTS: dir, DD_SHOTS: dir } }); let o = ''; p.stdout.on('data', (d) => { o += d; }); p.stderr.on('data', (d) => { o += d; }); const k = setTimeout(() => { o += '\nTIEMPO AGOTADO'; p.kill('SIGKILL'); }, 270_000); p.on('exit', (c) => { clearTimeout(k); res(`${o}\nsalida ${c}`); }); });
  console.log(`===== ${s}\n${out}`);
  expect(out).toContain('salida 0');
});
