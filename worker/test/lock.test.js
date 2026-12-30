import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { unstable_dev } from 'wrangler';

const KEY = 'test-owner-key-1234567890-abcdef';
let worker, origin;

before(async () => {
  worker = await unstable_dev('worker/index.js', {
    config: 'wrangler.jsonc', vars: { OWNER_KEY: KEY }, persist: false,
    experimental: { disableExperimentalWarning: true }
  });
  origin = `http://${worker.address}:${worker.port}`;
});
after(() => worker?.stop());

const get = (path, cookie) => fetch(origin + path, { redirect: 'manual', headers: cookie ? { Cookie: cookie } : {} });
const post = (path, body, cookie, headers = {}) => fetch(origin + path, {
  method: 'POST', body: JSON.stringify(body),
  headers: { 'Content-Type': 'application/json', Origin: origin, ...(cookie ? { Cookie: cookie } : {}), ...headers }
});
const unlock = async (code, name) => {
  const r = await post('/_door/unlock', { code, name });
  return { status: r.status, header: r.headers.get('set-cookie'), cookie: (r.headers.get('set-cookie') || '').split(';')[0] };
};
const SECRET = /briggs|lark|PARC|chili|wall board/i;

test('a device that is not approved gets none of the board', async () => {
  for (const p of ['/', '/index.html', '/app.js', '/data.js', '/DATA.js', '//data.js', '/./data.js', '/%64ata.js', '/data.js?x=1', '/characters.js', '/styles.css',
    '/sw.js', '/photos/family-1.jpg', '/devices', '/README.md', '/icons/../data.js', '/icons/..%2fdata.js', '/icons/%2e%2e/data.js', '/nope']) {
    const r = await get(p);
    assert.equal(r.status, 401, p);
    const body = await r.text();
    assert.doesNotMatch(body, SECRET, p);
    assert.equal(r.headers.get('set-cookie'), null, p);
  }
  for (const cookie of ['__Host-board=', '__Host-board=' + '0'.repeat(64), '__Host-board=x', 'board=' + '0'.repeat(64)]) {
    assert.equal((await get('/data.js', cookie)).status, 401, cookie);
  }
  assert.equal((await fetch(origin + '/data.js', { method: 'HEAD' })).status, 401);
  assert.equal((await fetch(origin + '/data.js', { method: 'OPTIONS' })).status, 405);
});

test('only the icon and app name are open', async () => {
  assert.equal((await get('/icons/icon-192.png')).status, 200);
  const m = await get('/manifest.webmanifest');
  assert.equal(m.status, 200);
  assert.doesNotMatch(await m.text(), /briggs|lark|PARC|chili/i);
});

test('wrong codes and other sites are turned away', async () => {
  assert.equal((await unlock('wrong')).status, 403);
  assert.equal((await unlock('')).status, 403);
  assert.equal((await unlock('ABCDE-FGHJK')).status, 403);
  assert.equal((await post('/_door/unlock', { code: KEY }, null, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await post('/_door/unlock', { code: KEY }, null, { 'Content-Type': 'text/plain' })).status, 403);
  assert.equal((await post('/_door/code', { name: 'x' })).status, 401);
});

test('the owner key approves a device, which can add and remove another', async () => {
  const owner = await unlock(KEY, 'Test phone');
  assert.equal(owner.status, 200);
  for (const part of ['Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/', 'Max-Age=34560000']) assert.ok(owner.header.includes(part), part);

  const home = await get('/', owner.cookie);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Family Wall Board/);
  assert.ok(home.headers.get('set-cookie').startsWith(owner.cookie));
  assert.match(home.headers.get('cache-control'), /private/);
  assert.equal((await get('/data.js', owner.cookie)).status, 200);
  assert.equal((await get('/photos/family-1.jpg', owner.cookie)).status, 200);
  for (const p of ['/README.md', '/worker/index.js', '/wrangler.jsonc', '/package.json', '/.dev.vars', '/calendar-script/Code.gs']) {
    assert.equal((await get(p, owner.cookie)).status, 404, p);
  }

  const { code } = await (await post('/_door/code', { name: '<b>Tablet</b>' }, owner.cookie)).json();
  assert.match(code, /^[A-Z2-9]{10}$/);
  const tablet = await unlock(' ' + code.slice(0, 5).toLowerCase() + '-' + code.slice(5));
  assert.equal(tablet.status, 200);
  assert.equal((await unlock(code)).status, 403, 'a code works once');
  assert.equal((await get('/data.js', tablet.cookie)).status, 200);

  assert.equal((await get('/devices', tablet.cookie)).status, 403);
  assert.equal((await post('/_door/code', { name: 'x' }, tablet.cookie)).status, 403);
  assert.equal((await post('/_door/remove', { id: 'x' }, tablet.cookie)).status, 403);

  const page = await (await get('/devices', owner.cookie)).text();
  assert.ok(page.includes('&lt;b&gt;Tablet') && !page.includes('<b>Tablet'));
  const id = page.match(/data-remove="([^"]+)"/)[1];
  assert.equal((await post('/_door/remove', { id }, owner.cookie)).status, 200);
  assert.equal((await get('/data.js', tablet.cookie)).status, 401);
  assert.equal((await get('/data.js', owner.cookie)).status, 200);
});
