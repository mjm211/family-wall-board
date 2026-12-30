import { DurableObject } from 'cloudflare:workers';

const DAY = 86400000;
export const DEVICE_DAYS = 400; // the longest a browser will keep a cookie
const CODE_MINUTES = 15;
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const sha256 = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

function randomCode() {
  let out = '';
  while (out.length < 10) {
    // Skip the few high bytes that would make some letters likelier than others.
    const [b] = crypto.getRandomValues(new Uint8Array(1));
    if (b < 256 - (256 % CODE_LETTERS.length)) out += CODE_LETTERS[b % CODE_LETTERS.length];
  }
  return out;
}

/*
  The list of approved devices, and the short-lived setup codes that add one.
  Tokens and codes are stored only as hashes.
*/
export class Door extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
        manager INTEGER NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS codes (
        code_hash TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL);
    `);
  }

  // The device a token belongs to, or null. `seen` moves at most once a day.
  check(tokenHash) {
    const now = Date.now();
    const [d] = this.sql.exec('SELECT id, name, manager, seen FROM devices WHERE token_hash = ?', tokenHash).toArray();
    if (!d || d.seen < now - DEVICE_DAYS * DAY) return null;
    if (d.seen < now - DAY) this.sql.exec('UPDATE devices SET seen = ? WHERE id = ?', now, d.id);
    return { id: d.id, name: d.name, manager: !!d.manager };
  }

  addDevice(tokenHash, name, manager) {
    const now = Date.now();
    this.sql.exec('INSERT INTO devices VALUES (?, ?, ?, ?, ?, ?)',
      crypto.randomUUID(), tokenHash, name, manager ? 1 : 0, now, now);
  }

  async makeCode(name) {
    const now = Date.now();
    const code = randomCode();
    const codeHash = await sha256(code);
    this.sql.exec('DELETE FROM codes WHERE expires < ?', now);
    this.sql.exec('INSERT INTO codes VALUES (?, ?, ?)', codeHash, name, now + CODE_MINUTES * 60000);
    return { code, minutes: CODE_MINUTES };
  }

  // Trades a setup code for an approved device. A code works once.
  useCode(codeHash, tokenHash) {
    const [c] = this.sql.exec('DELETE FROM codes WHERE code_hash = ? RETURNING name, expires', codeHash).toArray();
    if (!c || c.expires < Date.now()) return false;
    this.addDevice(tokenHash, c.name, false);
    return true;
  }

  list() {
    return this.sql.exec('SELECT id, name, manager, created, seen FROM devices ORDER BY created').toArray();
  }

  remove(id) {
    this.sql.exec('DELETE FROM devices WHERE id = ?', id);
  }
}
