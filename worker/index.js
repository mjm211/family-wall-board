/*
  The lock on the family wall board.

  Every request comes here first. A device is approved once, with a setup code
  or the owner key, and then carries a cookie. Without that cookie it gets a
  page asking for a code and none of the board's files.

  OWNER_KEY is a secret set in the Cloudflare dashboard. It approves a device
  that can also add and remove others, at /devices.
*/
import { Door, DEVICE_DAYS, sha256 } from './door.js';
import { lockedPage, devicesPage } from './pages.js';

export { Door };

const COOKIE = '__Host-board';
const MIN_OWNER_KEY = 20;

// Android fetches these without the cookie to install the board as an app.
// They hold an icon and the words "Family Wall Board", nothing else.
const OPEN = /^\/(manifest\.webmanifest|icons\/[\w-]+\.png)$/;

const json = (body, status = 200) => Response.json(body, { status });
const clean = (name) => String(name || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40);

function cookieToken(request) {
  const m = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-board=([0-9a-f]{64})(?:;|$)/);
  return m ? m[1] : null;
}
const cookieFor = (token) => `${COOKIE}=${token}; Path=/; Max-Age=${DEVICE_DAYS * 86400}; Secure; HttpOnly; SameSite=Lax`;

function newToken() {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Comparing hashes keeps the time taken from revealing how much of a guess was right.
async function isOwnerKey(guess, env) {
  const key = (env.OWNER_KEY || '').trim();
  if (key.length < MIN_OWNER_KEY) return false;
  return (await sha256(guess)) === (await sha256(key));
}

async function unlock(body, env, door) {
  const typed = String(body.code || '').trim().slice(0, 500);
  const token = newToken();
  const tokenHash = await sha256(token);
  let ok = false;
  if (await isOwnerKey(typed, env)) {
    await door.addDevice(tokenHash, clean(body.name) || 'Owner device', true);
    ok = true;
  } else {
    const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
    ok = code.length === 10 && await door.useCode(await sha256(code), tokenHash);
  }
  if (!ok) return json({ error: 'That code did not work. Codes last 15 minutes and work once.' }, 403);
  const res = json({ ok: true });
  res.headers.append('Set-Cookie', cookieFor(token));
  return res;
}

async function handle(request, env) {
  const url = new URL(request.url);
  if (url.protocol === 'http:' && url.hostname.endsWith('.workers.dev')) {
    url.protocol = 'https:';
    return new Response(null, { status: 301, headers: { Location: url.href } });
  }
  const door = env.DOOR.get(env.DOOR.idFromName('board'));

  if (request.method === 'POST') {
    // Only this site's own pages may post, so another site can't act for a device.
    if (request.headers.get('Origin') !== url.origin ||
        !(request.headers.get('Content-Type') || '').startsWith('application/json')) return json({ error: 'Not allowed.' }, 403);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Not allowed.' }, 400);
    if (url.pathname === '/_door/unlock') return unlock(body, env, door);

    const token = cookieToken(request);
    const me = token && await door.check(await sha256(token));
    if (!me) return json({ error: 'This device is not approved.' }, 401);
    if (!me.manager) return json({ error: 'This device can’t manage others.' }, 403);
    if (url.pathname === '/_door/code') {
      const name = clean(body.name);
      return name ? json(await door.makeCode(name)) : json({ error: 'Give the device a name.' }, 400);
    }
    if (url.pathname === '/_door/remove') {
      await door.remove(String(body.id || ''));
      return json({ ok: true });
    }
    return json({ error: 'Not found.' }, 404);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ error: 'Not allowed.' }, 405);

  if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n');
  if (OPEN.test(url.pathname)) return env.ASSETS.fetch(request);

  const token = cookieToken(request);
  const me = token && await door.check(await sha256(token));
  if (!me) return lockedPage();

  if (url.pathname === '/devices') {
    return me.manager ? devicesPage(await door.list(), me) : new Response('This device can’t manage others.', { status: 403 });
  }

  const home = url.pathname === '/' || url.pathname === '/index.html';
  if (url.pathname === '/') url.pathname = '/index.html';
  const res = await env.ASSETS.fetch(new Request(url, request));
  const out = new Response(res.body, res);
  // Opening the board restarts the cookie's 400 days.
  if (home) out.headers.append('Set-Cookie', cookieFor(token));
  return out;
}

export default {
  async fetch(request, env) {
    let res;
    try {
      res = await handle(request, env);
    } catch (e) {
      // Fail shut: an error never falls through to the files.
      console.error(e);
      res = new Response('Something went wrong. Try again in a minute.', { status: 500 });
    }
    const out = new Response(res.body, res);
    out.headers.set('Cache-Control', 'private, no-cache');
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    out.headers.set('X-Content-Type-Options', 'nosniff');
    out.headers.set('X-Frame-Options', 'DENY');
    out.headers.set('Referrer-Policy', 'no-referrer');
    out.headers.set('Strict-Transport-Security', 'max-age=31536000');
    return out;
  }
};
