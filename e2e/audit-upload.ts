import { execSync } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';

/** Al terminar: sube capturas e informes a la rama claude/auditoria-capturas (no se despliega). Nunca falla. */
export default function upload() {
  const OUT = path.resolve('audit-out');
  if (!process.env.CI || !fs.existsSync(OUT)) return;
  try {
    const header = execSync('git config --get-all http.https://github.com/.extraheader || true').toString().trim();
    const remote = execSync('git remote get-url origin').toString().trim();
    const run = (c: string) => execSync(c, { cwd: OUT, stdio: 'inherit' });
    run('git init -q -b main');
    run('git add -A');
    run('git -c user.name=ci -c user.email=ci@example.com commit -q -m "capturas de auditoría"');
    execSync(`git -c http.extraheader="${header}" push -f ${remote} HEAD:refs/heads/claude/auditoria-capturas`, { cwd: OUT, stdio: 'inherit' });
  } catch (e) {
    console.log('no se pudieron subir las capturas:', String(e));
  }
}
