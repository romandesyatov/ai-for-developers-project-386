import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const sdkDir = resolve(rootDir, 'apps/frontend/src/generated/api-client');

/** Paths written by TypeSpec emitters; all of them are committed to Git. */
export const generatedPaths = ['api/openapi.json', 'apps/frontend/src/generated/api-client'];

const listFiles = (absolutePath) => {
  if (!existsSync(absolutePath)) {
    return [];
  }

  if (statSync(absolutePath).isFile()) {
    return [absolutePath];
  }

  return readdirSync(absolutePath, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(absolutePath, entry.name);

    return entry.isDirectory() ? listFiles(entryPath) : [entryPath];
  });
};

// The emitter emits `.split(";")[0].trim()` which violates `noUncheckedIndexedAccess`.
// Keep the generated client compatible with the repository's strict TypeScript config.
const normalizeGeneratedSdk = () => {
  for (const file of listFiles(sdkDir)) {
    if (!file.endsWith('.ts')) {
      continue;
    }

    const source = readFileSync(file, 'utf8');
    const normalized = source
      .replaceAll(
        '?.split(";")[0].trim().toLowerCase()',
        '?.split(";")[0]?.trim().toLowerCase()',
      )
      .replace(/(from\s+["'])(\.{1,2}\/[^"']+)\.js(["'])/g, '$1$2$3');

    if (normalized !== source) {
      writeFileSync(file, normalized);
    }
  }
};

export const runTypeSpec = () => {
  const tspCli = resolve(rootDir, 'node_modules/@typespec/compiler/cmd/tsp.js');
  const result = spawnSync(process.execPath, [tspCli, 'compile', 'api'], {
    cwd: rootDir,
    stdio: 'inherit',
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }

  normalizeGeneratedSdk();
};

export const snapshotGenerated = () => {
  const snapshot = new Map();

  for (const generatedPath of generatedPaths) {
    const absolutePath = resolve(rootDir, generatedPath);

    for (const file of listFiles(absolutePath)) {
      const relativePath = relative(rootDir, file).replaceAll('\\', '/');
      snapshot.set(relativePath, readFileSync(file));
    }
  }

  return snapshot;
};
