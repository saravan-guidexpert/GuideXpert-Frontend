import process from 'node:process';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const noCache = 'no-cache, no-store, must-revalidate';
const fixtures = {
  '/api/admin/ugc/account-lifecycle/dashboard': { success: true, counts: { activeAccounts: 0, archivedAccounts: 0, pendingDeletions: 0, permanentlyDeleted: 0 } },
  '/api/admin/ugc/account-lifecycle/pending': { success: true, deletions: [] },
  '/api/admin/ugc/account-lifecycle/deletions': { success: true, deletions: [], total: 0, page: 1, limit: 20 },
  '/api/admin/ugc/account-lifecycle/accounts': { success: true, accounts: [], total: 0, page: 1, pages: 0 },
};

export function isProductionVercelBuild(env) {
  return env.VERCEL === '1' && env.VERCEL_ENV === 'production'
    && (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === 'production');
}

export async function writeVercelOutput({ env = process.env, source = 'dist', output = '.vercel/output' } = {}) {
  const production = isProductionVercelBuild(env);
  const staticDirectory = join(output, 'static');
  await rm(output, { recursive: true, force: true });
  await cp(source, staticDirectory, { recursive: true });

  const routes = [
    { src: '^/assets/.*$', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '^/(?!assets/).*$', headers: { 'Cache-Control': noCache }, continue: true },
  ];

  if (production) {
    routes.push({ src: '^/api(?:/(.*))?$', dest: 'https://gxp-new-backend.vercel.app/api/$1' });
  } else {
    routes.unshift({
      src: '^/.*$',
      headers: { 'Content-Security-Policy': "connect-src 'self'; form-action 'self'; base-uri 'self'" },
      continue: true,
    });
    const directory = join(staticDirectory, '_preview-api');
    await mkdir(directory, { recursive: true });
    if (env.GUIDEXPERT_PREVIEW_API === 'account-deletion-fixtures') {
      for (const [apiPath, body] of Object.entries(fixtures)) {
        const name = apiPath.split('/').at(-1);
        await writeFile(join(directory, `${name}.json`), JSON.stringify(body));
        routes.push({ src: `^${apiPath}$`, methods: ['GET', 'HEAD'], dest: `/_preview-api/${name}.json` });
      }
    }
    await writeFile(join(directory, 'unavailable.json'), JSON.stringify({
      success: false,
      code: 'preview_api_disabled',
      message: 'This preview has no live API connection.',
    }));
    routes.push({ src: '^/api(?:/.*)?$', status: 503, dest: '/_preview-api/unavailable.json' });
  }
  routes.push(
    { handle: 'filesystem' },
    { src: '^/(?!assets/|api(?:/|$)|_vercel/|_preview-api/|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$).*$', dest: '/index.html' },
  );
  await writeFile(join(output, 'config.json'), JSON.stringify({ version: 3, routes }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await writeVercelOutput();
}
