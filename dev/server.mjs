// Servidor local de PLAYTIME: ejecuta las rutas reales con base y storage simulados.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApplication } from '../functions/app.mjs';
import { LocalDatabase } from './db.mjs';
import { LocalStorage } from './storage.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = Number(process.env.PORT) || 8000;
const HOST = process.env.HOST || '127.0.0.1';
const DATA = join(ROOT, '.data');
const DIST = join(ROOT, 'dist');

const db = new LocalDatabase(join(DATA, 'db.json'));
const storage = new LocalStorage(join(DATA, 'storage'));
const application = createApplication({ db, storage });

const STATIC_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function headersFrom(request) {
  const headers = new Headers();
  for (const [name, value] of Object.entries(request.headers)) {
    if (value === undefined) continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  return headers;
}

function staticPath(url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, `http://${HOST}:${PORT}`).pathname);
  } catch {
    return null;
  }
  const relative = pathname === '/' ? '/index.html' : pathname;
  const target = normalize(join(DIST, relative));
  if (!target.startsWith(normalize(DIST) + sep) && target !== normalize(DIST)) return null;
  if (existsSync(target) && statSync(target).isFile()) return target;
  if (!extname(relative)) {
    const fallback = join(DIST, 'index.html');
    if (existsSync(fallback)) return fallback;
  }
  return null;
}

function sendFile(response, file) {
  const type = STATIC_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream';
  response.writeHead(200, {
    'content-type': type,
    'cache-control': file.endsWith('index.html') ? 'no-store' : 'public, max-age=60',
    'x-content-type-options': 'nosniff',
  });
  createReadStream(file).pipe(response);
}

async function dispatch(request) {
  const url = new URL(request.url, `http://${HOST}:${PORT}`);
  const isApi = url.pathname.startsWith('/functions/v1/app') || url.pathname.startsWith('/api/');
  if (!isApi) return null;
  const apiPath = url.pathname.startsWith('/api/')
    ? `/functions/v1/app${url.pathname}`
    : url.pathname;
  const apiUrl = new URL(`${apiPath}${url.search}`, `http://${HOST}:${PORT}`).toString();
  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const proxy = new Request(apiUrl, /** @type {any} */ ({
    method: request.method,
    headers: headersFrom(request),
    body: hasBody ? Readable.toWeb(request) : undefined,
    duplex: hasBody ? 'half' : undefined,
  }));
  return application({ request: proxy });
}

function sendApiResponse(response, result, body) {
  const setCookies = result.headers.getSetCookie?.() ?? [];
  const headers = Object.fromEntries(result.headers.entries());
  delete headers['set-cookie'];
  if (setCookies.length) headers['set-cookie'] = setCookies;
  response.writeHead(result.status, headers);
  response.end(body);
}

const server = createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {
      const result = await dispatch(request);
      if (result) {
        sendApiResponse(response, result, Buffer.from(await result.arrayBuffer()));
        return;
      }
      response.writeHead(405, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ error: 'method_not_allowed' }));
      return;
    }

    const result = await dispatch(request);
    if (result) {
      const body = request.method === 'HEAD' ? Buffer.alloc(0) : Buffer.from(await result.arrayBuffer());
      sendApiResponse(response, result, body);
      return;
    }

    const file = staticPath(request.url ?? '/');
    if (file) {
      sendFile(response, file);
      return;
    }
    response.writeHead(503, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    response.end(
      '<!doctype html><meta charset="utf-8"><title>PLAYTIME</title>'
      + '<body style="font-family:system-ui;padding:40px;background:#F7F8F5;color:#173F35">'
      + '<h1>Compila la interfaz</h1><p>Ejecuta <code>npm run build</code> y vuelve a cargar esta página.</p></body>',
    );
  } catch (error) {
    console.error('[playtime] local error', error);
    if (!response.headersSent) {
      response.writeHead(500, { 'content-type': 'application/json; charset=utf-8' });
    }
    response.end(JSON.stringify({ error: 'local_server_error' }));
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[playtime] API y sitio en http://${HOST}:${PORT}`);
  console.log(`[playtime] datos locales en ${join(DATA, 'db.json')}`);
});

function stop() {
  db.persist();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 500).unref();
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
