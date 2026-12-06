// Contraseñas PBKDF2 + sesiones opacas en base de datos + limitador persistente.
import { AppError, env, isSecureRequest, rows } from './http.mjs';
import { ROLE_LABELS, resolveMediaUrl } from './domain.mjs';
import { resolvePermissions } from './permissions.mjs';

export const PBKDF2_ITERATIONS = 600000;
const KEY_BITS = 256;
const SALT_BYTES = 16;
const TOKEN_BYTES = 32;
export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const MAX_COOKIE_HEADER = 8192;

const encoder = new TextEncoder();
const DUMMY_SALT = new Uint8Array(SALT_BYTES);
const DUMMY_EXPECTED = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';

function toBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(text) {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function derive(passwordText, salt, iterations) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(passwordText), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    KEY_BITS,
  );
  return new Uint8Array(bits);
}

function timingSafeEqual(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return diff === 0;
}

export async function hashPassword(passwordText, iterations = PBKDF2_ITERATIONS) {
  const salt = new Uint8Array(SALT_BYTES);
  crypto.getRandomValues(salt);
  const derived = await derive(passwordText, salt, iterations);
  return { salt: toBase64(salt), hash: toBase64(derived), iterations };
}

export async function verifyPassword(passwordText, record) {
  const iterations = Number.isSafeInteger(record?.iterations) ? record.iterations : PBKDF2_ITERATIONS;
  if (typeof record?.salt !== 'string' || typeof record?.hash !== 'string') return false;
  let salt;
  try {
    salt = fromBase64(record.salt);
  } catch {
    return false;
  }
  const derived = await derive(passwordText, salt, iterations);
  return timingSafeEqual(toBase64(derived), record.hash);
}

export async function verifyPasswordAgainstDummy(passwordText) {
  const derived = await derive(passwordText, DUMMY_SALT, PBKDF2_ITERATIONS);
  return timingSafeEqual(toBase64(derived), DUMMY_EXPECTED);
}

export async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function newSessionToken() {
  const bytes = new Uint8Array(TOKEN_BYTES);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function sessionCookie(request, token, maxAgeSeconds) {
  const secure = isSecureRequest(request);
  const name = secure ? '__Host-playtime_session' : 'playtime_session';
  const parts = [`${name}=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSeconds}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearSessionCookie(request) {
  const secure = isSecureRequest(request);
  const name = secure ? '__Host-playtime_session' : 'playtime_session';
  const parts = [`${name}=`, 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=0'];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function sessionTokenFrom(request) {
  const header = request.headers.get('cookie') ?? '';
  if (!header) return null;
  if (header.length > MAX_COOKIE_HEADER) throw new AppError('invalid_credentials', 400);
  const names = new Set(['__Host-playtime_session', 'playtime_session']);
  const values = [];
  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const at = trimmed.indexOf('=');
    if (at < 1) continue;
    if (names.has(trimmed.slice(0, at).trim())) values.push(trimmed.slice(at + 1));
  }
  if (!values.length) return null;
  if (values.length > 1) throw new AppError('invalid_credentials', 400);
  const token = values[0];
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new AppError('invalid_credentials', 400);
  return token;
}

export async function createSession(db, userId, now = Date.now()) {
  const token = newSessionToken();
  const digest = await sha256Hex(token);
  const expiresAt = new Date(now + SESSION_TTL_MS).toISOString();
  const created = rows(
    await db.from('sessions')
      .insert({ token_digest: digest, user_id: userId, created_at: new Date(now).toISOString(), expires_at: expiresAt })
      .select('token_digest'),
  );
  if (created.length !== 1) throw new AppError('session_unavailable', 503);
  return { token, digest, expiresAt };
}

export async function revokeSession(db, digest, now = Date.now()) {
  rows(
    await db.from('sessions')
      .update({ revoked_at: new Date(now).toISOString() })
      .eq('token_digest', digest)
      .select('token_digest'),
  );
}

export async function revokeOtherSessions(db, userId, keepDigest, now = Date.now()) {
  const active = rows(
    await db.from('sessions')
      .select('token_digest,user_id,revoked_at')
      .eq('user_id', userId),
  );
  for (const session of active) {
    if (session.token_digest === keepDigest || session.revoked_at) continue;
    await db.from('sessions')
      .update({ revoked_at: new Date(now).toISOString() })
      .eq('token_digest', session.token_digest);
  }
}

async function loadPermissions(db, roleCode) {
  const overrides = rows(
    await db.from('role_permissions')
      .select('role,permission_code,allowed')
      .eq('role', roleCode),
  );
  return resolvePermissions(roleCode, overrides);
}

export function userDto(row, permissions) {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: `${row.first_name} ${row.last_name}`.trim(),
    phone: row.phone,
    address: row.address,
    photoUrl: resolveMediaUrl(row.photo_url),
    role: row.role,
    roleLabel: ROLE_LABELS[row.role] ?? row.role,
    active: row.active === true,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    permissions,
  };
}

export async function loadSessionUser(db, request, now = Date.now()) {
  let token;
  try {
    token = sessionTokenFrom(request);
  } catch {
    return { state: 'invalid', session: null, user: null, permissions: [] };
  }
  if (!token) return { state: 'missing', session: null, user: null, permissions: [] };
  const digest = await sha256Hex(token);
  const found = rows(
    await db.from('sessions')
      .select('token_digest,user_id,expires_at,revoked_at')
      .eq('token_digest', digest)
      .limit(1),
  );
  if (found.length !== 1) return { state: 'invalid', session: null, user: null, permissions: [] };
  const session = found[0];
  if (session.revoked_at != null) return { state: 'invalid', session: null, user: null, permissions: [] };
  const expiresAt = Date.parse(session.expires_at);
  if (!Number.isFinite(expiresAt) || expiresAt <= now) {
    return { state: 'invalid', session: null, user: null, permissions: [] };
  }
  const users = rows(await db.from('users').select('*').eq('id', session.user_id).limit(1));
  if (users.length !== 1 || users[0].active !== true) {
    return { state: 'invalid', session: null, user: null, permissions: [] };
  }
  const permissions = await loadPermissions(db, users[0].role);
  return {
    state: 'valid',
    session: { digest, userId: users[0].id, expiresAt },
    user: users[0],
    permissions,
  };
}

export async function permissionsForRole(db, roleCode) {
  return loadPermissions(db, roleCode);
}

const LIMITS = {
  login: { maxAttempts: 12, windowMs: 15 * 60 * 1000 },
  register: { maxAttempts: 6, windowMs: 60 * 60 * 1000 },
};

const MAX_CAS_ATTEMPTS = 12;

export async function consumeLimit(db, scope, subject, now = Date.now()) {
  const limit = LIMITS[scope];
  if (!limit) throw new AppError('limiter_unavailable', 503);
  const key = `${scope}:${subject}`;
  for (let attempt = 0; attempt < MAX_CAS_ATTEMPTS; attempt += 1) {
    const found = rows(await db.from('auth_limiter').select('key,window_started_at,attempt_count').eq('key', key).limit(1));
    if (found.length === 0) {
      const inserted = await db.from('auth_limiter').insert({
        key,
        window_started_at: new Date(now).toISOString(),
        attempt_count: 1,
      }).select('key');
      if (rows(inserted).length === 1) return { allowed: true, remaining: limit.maxAttempts - 1 };
      continue;
    }
    const row = found[0];
    const startedAt = Date.parse(row.window_started_at);
    const count = row.attempt_count;
    if (!Number.isFinite(startedAt) || !Number.isSafeInteger(count) || count < 0) {
      throw new AppError('limiter_unavailable', 503);
    }
    if (now - startedAt >= limit.windowMs) {
      const reset = await db.from('auth_limiter')
        .update({ window_started_at: new Date(now).toISOString(), attempt_count: 1 })
        .eq('key', key)
        .eq('window_started_at', row.window_started_at)
        .select('key');
      if (rows(reset).length === 1) return { allowed: true, remaining: limit.maxAttempts - 1 };
      continue;
    }
    if (count >= limit.maxAttempts) {
      return { allowed: false, retryAfterMs: Math.max(0, startedAt + limit.windowMs - now) };
    }
    const incremented = await db.from('auth_limiter')
      .update({ attempt_count: count + 1 })
      .eq('key', key)
      .eq('window_started_at', row.window_started_at)
      .eq('attempt_count', count)
      .select('key');
    if (rows(incremented).length === 1) {
      return { allowed: true, remaining: limit.maxAttempts - (count + 1) };
    }
  }
  throw new AppError('limiter_busy', 503);
}

export function requireUser(ctx) {
  if (!ctx.user) throw new AppError('login_required', 401);
  return ctx.user;
}

export function requirePermission(ctx, permission) {
  const user = requireUser(ctx);
  if (!ctx.permissions.includes(permission)) throw new AppError('forbidden', 403);
  return user;
}

export function isProductionAuth() {
  return typeof env('APP_ORIGIN') === 'string' && env('APP_ORIGIN').startsWith('https://');
}
