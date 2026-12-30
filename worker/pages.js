const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CSS = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; padding: 2rem 1rem; background: #eef1f6; color: #22304a;
         font: 1.1rem/1.45 system-ui, sans-serif; display: flex; justify-content: center; align-items: center; }
  main { width: 100%; max-width: 32rem; background: #fff; border-radius: 1rem; padding: 1.6rem; box-shadow: 0 .3rem 1.2rem rgba(34,48,74,.15); }
  h1 { margin: 0 0 .6rem; font-size: 1.6rem; color: #1f3a6e; }
  h2 { margin: 1.8rem 0 .4rem; font-size: 1.15rem; color: #1f3a6e; }
  label { display: block; margin: 1rem 0 .3rem; font-weight: 700; }
  input { width: 100%; padding: .8rem; font: inherit; border: 2px solid #c8d0de; border-radius: .6rem; }
  button { margin-top: 1rem; padding: .8rem 1.4rem; font: inherit; font-weight: 700; color: #fff; background: #1f3a6e; border: 0; border-radius: .6rem; }
  button.quiet { margin: 0; padding: .5rem .9rem; color: #b02a2a; background: #fbeaea; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; justify-content: space-between; align-items: center; gap: 1rem; padding: .7rem 0; border-bottom: 1px solid #e3e7ef; }
  small { display: block; color: #5c6780; }
  output { display: block; margin-top: 1rem; }
  .code { font: 700 2rem/1.3 ui-monospace, monospace; letter-spacing: .12em; color: #1f3a6e; }
  .bad { color: #b02a2a; }
`;

export function html(title, body, script, status = 200) {
  const nonce = crypto.randomUUID();
  return new Response(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><style nonce="${nonce}">${CSS}</style></head>
<body><main>${body}</main><script nonce="${nonce}">${script}</script></body></html>`, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
    }
  });
}

const POST = `
  const post = async (path, body) => {
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.error || 'That did not work. Try again.');
    return data;
  };
`;

// Shown to any device that is not approved. It says nothing about what is behind it.
export const lockedPage = () => html('Private', `
  <h1>This page is private</h1>
  <p>To use it on this device, type a setup code.</p>
  <form id="f">
    <label for="code">Setup code</label>
    <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" required>
    <div id="named" hidden>
      <label for="name">Name for this device</label>
      <input id="name" maxlength="40" placeholder="My phone">
    </div>
    <button>Unlock</button>
    <output id="out" class="bad"></output>
  </form>`, `${POST}
  const $ = (id) => document.getElementById(id);
  // Setup codes are 10 letters and already carry a name. The owner key is longer.
  $('code').addEventListener('input', () => { $('named').hidden = $('code').value.replace(/[\\s-]/g, '').length <= 10; });
  $('f').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('out').textContent = '';
    try {
      await post('/_door/unlock', { code: $('code').value, name: $('name').value });
      location.reload(); // keeps anything after the # for the board to read
    } catch (err) { $('out').textContent = err.message; }
  });`, 401);

export const devicesPage = (devices, me) => html('Approved devices', `
  <h1>Approved devices</h1>
  <p>Only these can open the board.</p>
  <ul>${devices.map((d) => `
    <li><span>${esc(d.name)}${d.id === me.id ? ' (this one)' : ''}
      <small>${d.manager ? 'Can add and remove devices. ' : ''}Last used <time data-t="${Number(d.seen)}"></time></small></span>
      ${d.id === me.id ? '' : `<button class="quiet" data-remove="${esc(d.id)}" data-name="${esc(d.name)}">Remove</button>`}</li>`).join('')}
  </ul>
  <h2>Add a device</h2>
  <form id="f">
    <label for="name">What is it?</label>
    <input id="name" maxlength="40" placeholder="Kitchen tablet" required>
    <button>Get a setup code</button>
  </form>
  <output id="out"></output>`, `${POST}
  const out = document.getElementById('out');
  const fail = (err) => { out.className = 'bad'; out.textContent = err.message; };
  document.querySelectorAll('time').forEach((t) => { t.textContent = new Date(+t.dataset.t).toLocaleDateString(); });
  document.getElementById('f').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const { code, minutes } = await post('/_door/code', { name: document.getElementById('name').value });
      out.className = '';
      out.innerHTML = '<div class="code"></div><p></p>';
      out.firstChild.textContent = code.slice(0, 5) + '-' + code.slice(5);
      out.lastChild.textContent = 'Open ' + location.origin + ' on that device and type this code. It works once, for ' + minutes + ' minutes.';
    } catch (err) { fail(err); }
  });
  document.querySelectorAll('[data-remove]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to remove'; return; }
    try { await post('/_door/remove', { id: b.dataset.remove }); location.reload(); } catch (err) { fail(err); }
  }));`);
