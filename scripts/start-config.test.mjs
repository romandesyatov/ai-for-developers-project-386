import assert from 'node:assert/strict';
import { test } from 'node:test';

import { resolveStartConfig } from './start-config.mjs';

test('uses defaults when PORT and API_PORT are not set', () => {
  const config = resolveStartConfig({});

  assert.equal(config.frontendPort, 3000);
  assert.equal(config.apiPort, 3001);
  assert.equal(config.backendEnv.PORT, '3001');
  assert.equal(config.frontendEnv.NEXT_PUBLIC_API_URL, 'http://localhost:3001');
});

test('gives the platform PORT to the frontend and keeps the API internal', () => {
  const config = resolveStartConfig({ PORT: '8080' });

  assert.equal(config.frontendPort, 8080);
  assert.equal(config.apiPort, 3001);
  assert.equal(config.backendEnv.PORT, '3001');
  assert.equal(config.frontendEnv.NEXT_PUBLIC_API_URL, 'http://localhost:3001');
});

test('uses API_PORT for the backend and points the frontend at it', () => {
  const config = resolveStartConfig({ PORT: '3000', API_PORT: '4000' });

  assert.equal(config.frontendPort, 3000);
  assert.equal(config.apiPort, 4000);
  assert.equal(config.backendEnv.PORT, '4000');
  assert.equal(config.frontendEnv.NEXT_PUBLIC_API_URL, 'http://localhost:4000');
});

test('keeps an explicitly configured NEXT_PUBLIC_API_URL', () => {
  const config = resolveStartConfig({
    API_PORT: '4000',
    NEXT_PUBLIC_API_URL: 'https://api.example.com/',
  });

  assert.equal(config.frontendEnv.NEXT_PUBLIC_API_URL, 'https://api.example.com/');
});

test('falls back to default ports for invalid values', () => {
  const config = resolveStartConfig({ PORT: 'abc', API_PORT: '70000' });

  assert.equal(config.frontendPort, 3000);
  assert.equal(config.apiPort, 3001);
});

test('fails when the frontend and API ports collide', () => {
  assert.throws(
    () => resolveStartConfig({ PORT: '3001', API_PORT: '3001' }),
    /совпадает с внутренним портом API/,
  );
});
