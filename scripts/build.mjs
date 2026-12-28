// Production build used by Hostinger: install server deps, then build the static web app.
import { execSync } from 'node:child_process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });

run('npm ci --prefix server --omit=dev');
run('npm ci --prefix web');
run('npm run build --prefix web');
