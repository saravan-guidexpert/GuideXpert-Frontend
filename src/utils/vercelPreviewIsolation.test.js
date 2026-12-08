import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { writeVercelOutput } from '../../scripts/vercel-output.mjs';
import { getApiBaseUrl } from './apiBaseUrl.js';

test('Vercel routing only includes the production API in a production build', async () => {
  const root = await mkdtemp(join(tmpdir(), 'gx-vercel-output-'));
  const source = join(root, 'dist');
  const output = join(root, 'output');
  try {
    await mkdir(source);
    await writeFile(join(source, 'index.html'), '<!doctype html><title>Test</title>');
    for (const env of [
      {},
      { VERCEL_ENV: 'production' },
      { VERCEL: '1', VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'preview' },
      { VERCEL_ENV: 'preview', VITE_API_URL: 'https://gxp-new-backend.vercel.app/api' },
      { VERCEL_ENV: 'preview', GUIDEXPERT_PREVIEW_API: 'account-deletion-fixtures' },
    ]) {
      await writeVercelOutput({ env, source, output });
      const { routes } = JSON.parse(await readFile(join(output, 'config.json'), 'utf8'));
      assert.ok(routes.every(({ dest }) => !dest || dest.startsWith('/')));
      assert.ok(routes.some(({ headers }) => headers?.['Content-Security-Policy']?.includes("connect-src 'self'")));
      const fallback = routes.find(({ status }) => status === 503);
      assert.equal(JSON.parse(await readFile(join(output, 'static', fallback.dest), 'utf8')).code, 'preview_api_disabled');
      const fixtureRoutes = routes.filter(({ methods }) => methods);
      assert.equal(fixtureRoutes.length, env.GUIDEXPERT_PREVIEW_API ? 4 : 0);
      assert.ok(fixtureRoutes.every(({ methods }) => methods.join(',') === 'GET,HEAD'));
    }
    await writeVercelOutput({ env: { VERCEL: '1', VERCEL_ENV: 'production' }, source, output });
    const { routes } = JSON.parse(await readFile(join(output, 'config.json'), 'utf8'));
    assert.ok(routes.some(({ dest }) => dest === 'https://gxp-new-backend.vercel.app/api/$1'));
    assert.ok(routes.some(({ dest }) => dest === '/index.html'));
    assert.ok(routes.every(({ status }) => status !== 503));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('preview browser API resolution always uses the isolated same-origin path', () => {
  Object.assign(globalThis, { __GUIDEXPERT_PREVIEW_BUILD__: true });
  try {
    assert.equal(getApiBaseUrl(), '/api');
  } finally {
    Reflect.deleteProperty(globalThis, '__GUIDEXPERT_PREVIEW_BUILD__');
  }
});
