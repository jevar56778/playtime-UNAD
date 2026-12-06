// Almacenamiento local en disco con la misma interfaz usada por las Functions.
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, sep } from 'node:path';

const TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

function storageError(code) {
  const error = new Error(code);
  /** @type {any} */ (error).code = code;
  return error;
}

export class LocalStorage {
  constructor(root) {
    this.root = root;
  }

  resolve(key) {
    if (typeof key !== 'string' || !key || key.includes('..') || key.includes('\\')) {
      throw storageError('storage_invalid_key');
    }
    const target = normalize(join(this.root, key));
    const base = normalize(this.root);
    if (!target.startsWith(base + sep)) throw storageError('storage_invalid_key');
    return target;
  }

  async upload(key, bytes, options = {}) {
    const target = this.resolve(key);
    if (!options.upsert && existsSync(target)) throw storageError('storage_object_exists');
    await mkdir(dirname(target), { recursive: true });
    const buffer = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    await writeFile(target, buffer);
    return { path: key, size: buffer.byteLength, contentType: options.contentType ?? '' };
  }

  async download(key) {
    const target = this.resolve(key);
    let info;
    try {
      info = await stat(target);
    } catch {
      throw storageError('storage_object_not_found');
    }
    if (!info.isFile()) throw storageError('storage_object_not_found');
    const data = await readFile(target);
    return new Response(data, {
      status: 200,
      headers: {
        'content-type': TYPES[extname(target).toLowerCase()] ?? 'application/octet-stream',
        'content-length': String(data.byteLength),
      },
    });
  }

  async remove(keys) {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const key of list) {
      try {
        await rm(this.resolve(key), { force: true });
      } catch {
        // La eliminación local es idempotente.
      }
    }
    return { removed: list.length };
  }
}
