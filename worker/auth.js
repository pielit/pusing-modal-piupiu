const enc = new TextEncoder();

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function unb64url(value) {
  return Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
}

function hex(bytes) {
  return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

function unhex(value) {
  return new Uint8Array((value.match(/../g) || []).map(h => parseInt(h, 16)));
}

const hmacKey = secret => crypto.subtle.importKey(
  'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']
);

export async function createSession(secret, owner, ttlSeconds = 30 * 24 * 3600) {
  const payload = `${owner}.${Math.floor(Date.now() / 1000) + ttlSeconds}`;
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(payload)));
  return `${b64url(enc.encode(payload))}.${b64url(signature)}`;
}

export async function readSession(secret, token) {
  if (!token) return null;
  const [encodedPayload, signature] = token.split('.');
  if (!encodedPayload || !signature) return null;
  const payload = new TextDecoder().decode(unb64url(encodedPayload));
  const valid = await crypto.subtle.verify(
    'HMAC', await hmacKey(secret), unb64url(signature), enc.encode(payload)
  );
  if (!valid) return null;
  const [owner, expires] = payload.split('.');
  if (!owner || !expires || Number(expires) < Date.now() / 1000) return null;
  return owner;
}

export async function verifyPassword(password, stored) {
  if (typeof password !== 'string' || !stored) return false;
  const [saltHex, hashHex] = stored.split(':');
  if (!/^[0-9a-f]+$/.test(saltHex) || !/^[0-9a-f]+$/.test(hashHex)) return false;
  const salt = unhex(saltHex);
  const expected = unhex(hashHex);
  if (!salt.length || !expected.length) return false;
  const base = await crypto.subtle.importKey(
    'raw', enc.encode(password), { name: 'PBKDF2', hash: 'SHA-256' }, false, ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, base, 256
  );
  const got = new Uint8Array(bits);
  if (got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ expected[i];
  return diff === 0;
}

export function sessionCookie(token, maxAge = 30 * 24 * 3600) {
  return `pm_session=${token}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${maxAge}`;
}

export function clearSessionCookie() {
  return 'pm_session=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0';
}

export function cookieHeader(request, name = 'pm_session') {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx < 0) continue;
    if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}