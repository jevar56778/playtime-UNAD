// Compatibilidad con el cliente de datos de la plataforma.
// Delega en los operadores nativos cuando existen. Si el SDK no expone
// in/gte/lte/delete, los emula con lecturas acotadas para que la aplicación
// mantenga el mismo comportamiento en el entorno publicado.

const FALLBACK_LIMIT = 1000;
// El cliente publicado rechaza limit() por encima de 1000 filas.
const MAX_LIMIT = 1000;

function supports(builder, name) {
  return typeof builder?.[name] === 'function';
}

function project(row, columns) {
  if (typeof columns !== 'string' || !columns.trim() || columns.includes('*')) return { ...row };
  const fields = columns.split(',').map((part) => part.trim()).filter(Boolean);
  if (!fields.length) return { ...row };
  return Object.fromEntries(fields.map((field) => [field, row[field]]));
}

function match(row, filter) {
  const value = row[filter.field];
  if (filter.op === 'eq') return value === filter.value;
  if (filter.op === 'in') return Array.isArray(filter.value) && filter.value.includes(value);
  if (filter.op === 'gte') return value !== null && value !== undefined && value >= filter.value;
  if (filter.op === 'lte') return value !== null && value !== undefined && value <= filter.value;
  return false;
}

function sortRows(list, sorts) {
  let result = list;
  for (const { field, ascending } of [...sorts].reverse()) {
    result = [...result].sort((left, right) => {
      const a = left[field];
      const b = right[field];
      if (a === b) return 0;
      if (a === null || a === undefined) return 1;
      if (b === null || b === undefined) return -1;
      return (a < b ? -1 : 1) * (ascending ? 1 : -1);
    });
  }
  return result;
}

export function compatDatabase(native) {
  if (!native || typeof native.from !== 'function') return native;
  return { from: (table) => new CompatQuery(native, table) };
}

class CompatQuery {
  constructor(native, table) {
    this.native = native;
    this.table = table;
    this.mode = 'select';
    this.columns = '*';
    this.columnsExplicit = false;
    this.payload = null;
    this.insertOptions = undefined;
    this.filters = [];
    this.sorts = [];
    this.maxRows = null;
    this.emulated = false;
  }

  probe() {
    return this.native.from(this.table);
  }

  requireNative(name) {
    if (!supports(this.probe(), name)) this.emulated = true;
  }

  select(columns = '*') {
    this.columns = columns;
    this.columnsExplicit = true;
    return this;
  }

  insert(payload) {
    this.mode = 'insert';
    this.payload = payload;
    this.requireNative('insert');
    return this;
  }

  insertIfAbsent(payload, options) {
    this.mode = 'insert';
    this.payload = payload;
    this.insertOptions = options;
    this.requireNative('insertIfAbsent');
    return this;
  }

  update(payload) {
    this.mode = 'update';
    this.payload = payload;
    return this;
  }

  delete() {
    this.mode = 'delete';
    this.requireNative('delete');
    return this;
  }

  eq(field, value) {
    this.filters.push({ op: 'eq', field, value });
    return this;
  }

  // in/gte/lte no tienen el mismo comportamiento en todos los clientes;
  // se resuelven siempre en memoria sobre una lectura acotada.
  in(field, values) {
    this.filters.push({ op: 'in', field, value: values });
    this.emulated = true;
    return this;
  }

  gte(field, value) {
    this.filters.push({ op: 'gte', field, value });
    this.emulated = true;
    return this;
  }

  lte(field, value) {
    this.filters.push({ op: 'lte', field, value });
    this.emulated = true;
    return this;
  }

  order(field, options = {}) {
    this.sorts.push({ field, ascending: options.ascending !== false });
    this.requireNative('order');
    return this;
  }

  limit(value) {
    this.maxRows = Math.min(Number(value) || 0, MAX_LIMIT);
    this.requireNative('limit');
    return this;
  }

  then(resolve, reject) {
    return this.execute().then(resolve, reject);
  }

  async execute() {
    try {
      return this.emulated ? await this.emulate() : await this.delegate();
    } catch (error) {
      return { data: null, error: { code: error?.code ?? 'database_unavailable', message: error?.message ?? '' } };
    }
  }

  async delegate() {
    let query = this.native.from(this.table);
    const call = (name, ...args) => {
      const next = query[name](...args);
      if (next !== undefined) query = next;
    };
    if (this.mode === 'insert') {
      if (this.insertOptions) call('insertIfAbsent', this.payload, this.insertOptions);
      else call('insert', this.payload);
      if (this.columnsExplicit && supports(query, 'select')) call('select', this.columns);
    } else {
      if (this.mode === 'update') call('update', this.payload);
      if (this.mode === 'delete') call('delete');
      if (this.mode === 'select') call('select', this.columns);
    }
    for (const filter of this.filters) call(filter.op, filter.field, filter.value);
    for (const { field, ascending } of this.sorts) call('order', field, { ascending });
    if (this.maxRows !== null) call('limit', this.maxRows);
    // En el SDK publicado update()/delete() solo devuelven filas si se pide select().
    if (this.mode !== 'select' && this.mode !== 'insert' && this.columnsExplicit && supports(query, 'select')) {
      call('select', this.columns);
    }
    return await query;
  }

  async readAll() {
    let query = this.native.from(this.table).select('*');
    if (supports(this.probe(), 'limit')) {
      const next = query.limit(FALLBACK_LIMIT);
      if (next !== undefined) query = next;
    }
    const result = await query;
    if (result?.error) return result;
    return { data: Array.isArray(result?.data) ? result.data : [], error: null };
  }

  async emulate() {
    if (this.mode === 'insert') return await this.delegate();
    const loaded = await this.readAll();
    if (loaded.error) return loaded;
    const matched = loaded.data.filter((row) => this.filters.every((filter) => match(row, filter)));

    if (this.mode === 'select') {
      const sorted = sortRows(matched, this.sorts);
      const limited = this.maxRows === null ? sorted : sorted.slice(0, this.maxRows);
      return { data: limited.map((row) => project(row, this.columns)), error: null };
    }

    if (this.mode === 'update') {
      const written = [];
      for (const row of matched) {
        let query = this.native.from(this.table).update(this.payload).eq('id', row.id);
        if (this.columnsExplicit) {
          const next = query.select(this.columns);
          if (next !== undefined) query = next;
        }
        const result = await query;
        if (result?.error) return result;
        written.push(...(result?.data ?? []));
      }
      return { data: written, error: null };
    }

    if (this.mode === 'delete') {
      if (!supports(this.probe(), 'delete')) {
        return { data: null, error: { code: 'database_unavailable', message: 'delete no soportado' } };
      }
      const removed = [];
      for (const row of matched) {
        let query = this.native.from(this.table).delete().eq('id', row.id);
        if (this.columnsExplicit) {
          const next = query.select(this.columns);
          if (next !== undefined) query = next;
        }
        const result = await query;
        if (result?.error) return result;
        removed.push(...(result?.data ?? []));
      }
      return { data: removed, error: null };
    }

    return { data: [], error: null };
  }
}
