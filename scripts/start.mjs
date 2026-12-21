import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { resolveStartConfig } from './start-config.mjs';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const backendDir = join(rootDir, 'apps', 'backend');
const frontendDir = join(rootDir, 'apps', 'frontend');
const backendEntry = join(backendDir, 'dist', 'index.js');
const frontendBuildId = join(frontendDir, '.next', 'BUILD_ID');

let startConfig;

try {
  startConfig = resolveStartConfig(process.env);
} catch (error) {
  console.error(`[start] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

const { frontendPort, frontendEnv, backendEnv } = startConfig;

if (!existsSync(backendEntry)) {
  console.error('[start] Сборка бекенда не найдена. Сначала выполните: npm run build');
  process.exit(1);
}

if (!existsSync(frontendBuildId)) {
  console.error('[start] Сборка фронтенда не найдена. Сначала выполните: npm run build');
  process.exit(1);
}

const frontendRequire = createRequire(join(frontendDir, 'package.json'));
const nextBin = frontendRequire.resolve('next/dist/bin/next');

const children = new Set();
let shuttingDown = false;
let exitCode = 0;

const shutdown = (code, signal = 'SIGTERM') => {
  exitCode = Math.max(exitCode, code);

  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill(signal);
    }
  }

  const forceKillTimer = setTimeout(() => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
      }
    }
  }, 5000);

  forceKillTimer.unref();
};

const start = (name, args, cwd, env) => {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: 'inherit',
  });

  children.add(child);

  child.once('error', (error) => {
    console.error(`[start] Не удалось запустить ${name}: ${error.message}`);
    shutdown(1);
  });

  child.once('exit', (code, signal) => {
    children.delete(child);

    if (!shuttingDown) {
      const reason = signal === null ? `код ${code ?? 1}` : `сигнал ${signal}`;
      console.error(`[start] Процесс ${name} завершился неожиданно (${reason})`);
      shutdown(code !== null && code !== 0 ? code : 1);
    }

    if (children.size === 0) {
      process.exitCode = exitCode;
    }
  });
};

process.on('SIGINT', () => shutdown(0, 'SIGTERM'));
process.on('SIGTERM', () => shutdown(0, 'SIGTERM'));

start('backend', [backendEntry], backendDir, backendEnv);
start(
  'frontend',
  [nextBin, 'start', '--port', String(frontendPort), '--hostname', '0.0.0.0'],
  frontendDir,
  frontendEnv,
);
