import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let stopping = false;
const processes = [];

function shutdown(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of processes) {
    if (!child.pid || child.exitCode !== null) continue;
    if (process.platform === 'win32') {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
        stdio: 'ignore', windowsHide: true,
      });
      killer.on('error', () => child.kill());
    } else {
      child.kill('SIGTERM');
    }
  }
  process.exitCode = code;
}

for (const { name, directory, script, args } of [
  { name: 'backend', directory: 'backend', script: 'node_modules/@nestjs/cli/bin/nest.js', args: ['start', '--watch'] },
  { name: 'frontend', directory: 'frontend', script: 'node_modules/next/dist/bin/next', args: ['dev'] },
]) {
  console.log(`Starting ${name}...`);
  const child = spawn(process.execPath, [script, ...args], {
    cwd: path.join(root, directory), stdio: 'inherit', windowsHide: true,
  });
  processes.push(child);
  child.on('error', (error) => {
    console.error(`Could not start ${name}: ${error.message}`);
    shutdown(1);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`${name} stopped${signal ? ` (${signal})` : ` (exit ${code})`}.`);
      shutdown(code || 1);
    }
  });
}
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
