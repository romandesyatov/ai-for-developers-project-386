import { readFileSync } from 'node:fs';
import type { NextConfig } from 'next';

const readRootPackageVersion = (): string => {
  const packageJson = JSON.parse(
    readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
  ) as { version?: unknown };

  return typeof packageJson.version === 'string' ? packageJson.version : '0.0.0';
};

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL ?? '',
    NEXT_PUBLIC_APP_VERSION: readRootPackageVersion(),
  },
};

export default nextConfig;
