// Base de datos local en memoria compatible con la API usada por las Functions.
// No se usa en producción: allí el SDK de la plataforma habla con PostgreSQL.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const SCHEMA = {
  users: { unique: [['id'], ['email']] },
  sessions: { unique: [['token_digest']] },
  auth_limiter: { unique: [['key']] },
  permissions: { unique: [['code']] },
  role_permissions: { unique: [['role', 'permission_code']] },
  venues: { unique: [['id']] },
  venue_photos: { unique: [['id']] },
  venue_employees: { unique: [['id'], ['venue_id', 'employee_id']] },
  bookings: {
    unique: [['id'], ['code'], ['venue_id', 'booking_date', 'start_time', 'slot_lock']],
  },
  payments: { unique: [['id'], ['reference']] },
  audit_logs: { unique: [['id']] },
  settings: { unique: [['key']] },
};

function emptyTables() {
  return Object.fromEntries(Object.keys(SCHEMA).map((table) => [table, []]));
}

function clone(value) {
  return value === undefined ? value : structuredClone(value);
}

function uniqueKey(values) {
  return JSON.stringify(values);
}

function violatesUnique(table, rows) {
  const constraints = SCHEMA[table]?.unique ?? [];
  for (const fields of constraints) {
    const seen = new Set();
    for (const row of rows) {
      const values = fields.map((field) => row[field]);
      if (values.some((value) => value === null || value === undefined)) continue;
      const key = uniqueKey(values);
      if (seen.has(key)) return fields.join(',');
      seen.add(key);
    }
  }
  return null;
}

function matches(row, filters) {
  return filters.every(([op, field, value]) => {
    const current = row[field];
    if (op === 'eq') return current === value;
    if (op === 'in') return Array.isArray(value) && value.includes(current);
    if (op === 'gte') return current !== null && current !== undefined && current >= value;
    if (op === 'lte') return current !== null && current !== undefined && current <= value;
    return false;
  });
}

function project(rows, columns) {
  if (!columns || columns === '*') return rows;
  if (typeof columns !== 'string') return rows;
  const fields = columns.split(',').map((part) => part.trim()).filter(Boolean);
  if (!fields.length || fields.includes('*')) return rows;
  return rows.map((row) => Object.fromEntries(fields.map((field) => [field, row[field]])));
}

class Query {
  constructor(store, table, op = 'select', payload = null) {
    this.store = store;
    this.table = table;
    this.op = op;
    this.payload = payload;
    this.filters = [];
    this.sorts = [];
    this.limitValue = null;
    this.columns = '*';
  }

  select(columns = '*') {
    this.columns = columns;
    return this;
  }

  insert(payload) {
    this.op = 'insert';
    this.payload = payload;
    return this;
  }

  update(payload) {
    this.op = 'update';
    this.payload = payload;
    return this;
  }

  delete() {
    this.op = 'delete';
    return this;
  }

  eq(field, value) {
    this.filters.push(['eq', field, value]);
    return this;
  }

  in(field, values) {
    this.filters.push(['in', field, values]);
    return this;
  }

  gte(field, value) {
    this.filters.push(['gte', field, value]);
    return this;
  }

  lte(field, value) {
    this.filters.push(['lte', field, value]);
    return this;
  }

  order(field, options = {}) {
    this.sorts.push({ field, ascending: options.ascending !== false });
    return this;
  }

  limit(value) {
    this.limitValue = value;
    return this;
  }

  then(resolve, reject) {
    try {
      resolve(this.execute());
    } catch (error) {
      reject(error);
    }
  }

  execute() {
    const constraints = SCHEMA[this.table];
    if (!constraints) return { data: null, error: { code: '42P01', message: 'tabla no disponible' } };
    const rows = this.store.tables[this.table];
    if (this.op === 'insert') return this.insertRows(rows);
    if (this.op === 'update') return this.updateRows(rows);
    if (this.op === 'delete') return this.deleteRows(rows);
    return { data: project(this.queryRows(rows), this.columns), error: null };
  }

  queryRows(rows) {
    let result = rows.filter((row) => matches(row, this.filters));
    for (const sort of this.sorts) {
      result = [...result].sort((left, right) => {
        const a = left[sort.field];
        const b = right[sort.field];
        if (a === b) return 0;
        if (a === null || a === undefined) return 1;
        if (b === null || b === undefined) return -1;
        const order = a < b ? -1 : 1;
        return sort.ascending ? order : -order;
      });
    }
    if (Number.isSafeInteger(this.limitValue)) result = result.slice(0, this.limitValue);
    return result;
  }

  insertRows(rows) {
    const incoming = (Array.isArray(this.payload) ? this.payload : [this.payload])
      .filter((row) => row && typeof row === 'object')
      .map((row) => clone(row));
    const merged = [...rows, ...incoming];
    const conflict = violatesUnique(this.table, merged);
    if (conflict) {
      return { data: null, error: { code: '23505', message: `duplicado en ${conflict}` } };
    }
    rows.push(...incoming);
    this.store.persist();
    return { data: project(incoming.map((row) => clone(row)), this.columns), error: null };
  }

  updateRows(rows) {
    if (!this.payload || typeof this.payload !== 'object') {
      return { data: null, error: { code: '22023', message: 'actualización inválida' } };
    }
    const targetIndexes = new Set(
      rows.map((row, index) => (matches(row, this.filters) ? index : -1)).filter((index) => index >= 0),
    );
    if (!targetIndexes.size) return { data: [], error: null };
    const next = rows.map((row, index) => (
      targetIndexes.has(index) ? { ...row, ...clone(this.payload) } : row
    ));
    const conflict = violatesUnique(this.table, next);
    if (conflict) {
      return { data: null, error: { code: '23505', message: `duplicado en ${conflict}` } };
    }
    this.store.tables[this.table] = next;
    this.store.persist();
    const updated = next.filter((_, index) => targetIndexes.has(index));
    return { data: project(updated.map((row) => clone(row)), this.columns), error: null };
  }

  deleteRows(rows) {
    const removed = rows.filter((row) => matches(row, this.filters));
    if (!removed.length) return { data: [], error: null };
    const removedSet = new Set(removed);
    this.store.tables[this.table] = rows.filter((row) => !removedSet.has(row));
    this.store.persist();
    return { data: project(removed.map((row) => clone(row)), this.columns), error: null };
  }
}

export class LocalDatabase {
  constructor(file) {
    this.file = file;
    this.tables = emptyTables();
    if (file && existsSync(file)) {
      try {
        const saved = JSON.parse(readFileSync(file, 'utf8'));
        for (const table of Object.keys(this.tables)) {
          if (Array.isArray(saved?.[table])) this.tables[table] = saved[table];
        }
      } catch {
        console.error('[playtime] no se pudo leer la base local; se inicia vacía');
      }
    }
    if (file) mkdirSync(dirname(file), { recursive: true });
  }

  from(table) {
    return new Query(this, table);
  }

  persist() {
    if (!this.file) return;
    const temporary = `${this.file}.tmp`;
    writeFileSync(temporary, JSON.stringify(this.tables), 'utf8');
    renameSync(temporary, this.file);
  }

  reset() {
    this.tables = emptyTables();
    this.persist();
  }
}

export function defaultDatabaseFile(root) {
  return join(root, '.data', 'db.json');
}
