// Utilidades HTTP compartidas. Sin dependencias externas: funciona en Deno y Node.

export class AppError extends Error {
  constructor(code, status, details) {
    super(code);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    if (details) this.details = details;
  }
}

const BASE_HEADERS = {
  'cache-control': 'private, no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

export function json(value, status = 200, extra = {}) {
  return Response.json(value, { status, headers: { ...BASE_HEADERS, ...extra } });
}

export function errorJson(code, status, extra = {}) {
  return json({ error: code }, status, extra);
}

export function env(name) {
  const runtime = /** @type {any} */ (globalThis);
  if (runtime.Deno?.env?.get) return runtime.Deno.env.get(name);
  if (typeof process !== 'undefined') return process.env[name];
  return undefined;
}

export function rows(result) {
  if (result?.error || !Array.isArray(result?.data)) throw new AppError('database_unavailable', 503);
  return result.data;
}

export function firstRow(result) {
  return rows(result)[0] ?? null;
}

export async function readJson(request, maxBytes = 65536) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') throw new AppError('invalid_input', 400);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('invalid_input', 400);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new AppError('payload_too_large', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch {
    throw new AppError('invalid_input', 400);
  }
}

export const IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

export async function readImage(request, maxBytes = 3 * 1024 * 1024) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const extension = IMAGE_TYPES.get(type);
  if (!extension) throw new AppError('invalid_file_type', 415);
  const reader = request.body?.getReader();
  if (!reader) throw new AppError('invalid_file', 400);
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new AppError('file_too_large', 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size === 0) throw new AppError('invalid_file', 400);
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return { bytes, contentType: type, extension, size };
}

// El Gateway reemplaza "app" por el nombre físico y puede quitar /functions/v1.
export function applicationPath(request) {
  const match = new URL(request.url).pathname.match(/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/);
  if (!match) throw new AppError('not_found', 404);
  return match[1] || '/';
}

// Protección CSRF: cabecera propia (preflight no permitido) + Cookie SameSite=Lax.
export function requireClientHeader(request) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
  if (request.headers.get('x-playtime-client') !== 'web') {
    throw new AppError('origin_forbidden', 403);
  }
}

export function isSecureRequest(request) {
  const configured = env('APP_ORIGIN');
  if (typeof configured === 'string' && configured.startsWith('https://')) return true;
  const forwarded = request.headers.get('x-forwarded-proto');
  if (forwarded && forwarded.split(',')[0].trim() === 'https') return true;
  return new URL(request.url).protocol === 'https:';
}

export function nowIso(now = Date.now()) {
  return new Date(now).toISOString();
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function digits(value, max) {
  const text = String(value ?? '').replace(/\D/g, '');
  return max ? text.slice(0, max) : text;
}
