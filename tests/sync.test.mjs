import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes, pbkdf2Sync} from 'node:crypto';
import fs from 'node:fs';
import worker from '../dist/server/index.js';

const db = new DatabaseSync(':memory:');
db.exec(fs.readFileSync(new URL('../drizzle/0000_sync.sql', import.meta.url), 'utf8'));
const DB = {
  prepare(sql) {
    const st = db.prepare(sql);
    return {
      bind(...args) {
        return {
          run: () => st.run(...args),
          all: () => ({ results: st.all(...args) }),
        };
      },
    };
  },
  async batch(stmts) {
    db.exec('BEGIN');
    try {
      for (const st of stmts) st.run();
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  },
};
const salt = randomBytes(16).toString('hex');
const passwordHash = `${salt}:${pbkdf2Sync('test-password', Buffer.from(salt, 'hex'), 150000, 32, 'sha256').toString('hex')}`;
const env = { DB, APP_PASSWORD_HASH: passwordHash, SESSION_SECRET: 'test-session-secret' };
const origin = 'https://example.test';

const loginResponse = await worker.fetch(new Request(origin + '/api/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ password: 'test-password' }),
}), env);
assert.equal(loginResponse.status, 200);
const cookie = loginResponse.headers.get('set-cookie').split(';')[0];

const request = (ops, expectedOwner = 'owner', reqOrigin = origin, cookieHeader = cookie) => worker.fetch(
  new Request(origin + '/api/sync', {
    method: 'POST',
    headers: {
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
      origin: reqOrigin,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ expectedOwner, ops }),
  }),
  env,
);

const v = (kind, id, value) => ({ kind, id, value });
const p = { id: 'p', name: 'Berus', sku: '', price: 10 };
const s = { id: 's', productId: 'p', date: '2027-01-01', qty: 6, cost: 5, extra: 0, method: 'tunai', note: '' };
const a = { id: 'a', productId: 'p', date: '2027-01-02', qty: 4, price: 10, fee: 0, channel: 'COD' };
const old = { id: 'old', name: 'Berus', month: '2027-01', cost: 5, price: 10, qty: 6, sold: 6, shipping: 0, fees: 0, affiliate: 0, source: 'paylater', repaid: 0 };

let r = await request([v('product', 'p', p), v('stock', 's', s), v('sale', 'a', a), v('record', 'old', old)]);
assert.equal(r.status, 200);
assert.equal((await r.json()).items.length, 4);
assert.equal((await (await request([])).json()).items.length, 4);
assert.equal((await request([], 'other')).status, 409);
assert.equal((await request([], 'owner', 'https://outside.test')).status, 403);
assert.equal((await request([], 'owner', origin, null)).status, 401);
assert.equal((await request([v('sale', 'a', { ...a, qty: 7 })])).status, 422);
assert.equal((await request([v('product', 'p', null)])).status, 422);
r = await request([v('sale', 'a', { ...a, qty: 5 })]);
assert.equal((await r.json()).items.find(x => x.id === 'a').value.qty, 5);
r = await request([v('sale', 'a', null)]);
assert.equal((await r.json()).items.length, 3);
assert.equal((await (await request([])).json()).items.find(x => x.kind === 'record').value.id, 'old');

const session = await worker.fetch(new Request(origin + '/api/session', { headers: { cookie } }), env);
assert.deepEqual(await session.json(), { id: 'owner', legacyAllowed: false });
const noSession = await worker.fetch(new Request(origin + '/api/session'), env);
assert.equal(noSession.status, 401);
const wrongLogin = await worker.fetch(new Request(origin + '/api/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ password: 'wrong' }),
}), env);
assert.equal(wrongLogin.status, 401);

for (const path of ['/', '/app.js', '/model.js', '/login.html', '/sw.js', '/manifest.json', '/icon-192.png', '/icon-512.png']) {
  const res = await worker.fetch(new Request(origin + path), env);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-pusing-shell'), '3');
  assert.ok((await res.arrayBuffer()).byteLength > 0);
}
console.log('PASS: auth, migration, user isolation, identity mismatch, CSRF, CRUD, stock rules, legacy data, offline assets');