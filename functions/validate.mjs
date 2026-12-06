// Validación pura de entradas. Todos los límites son de servidor.
import { AppError } from './http.mjs';

export const ROLES = ['admin_principal', 'admin_operativo', 'propietario', 'empleado', 'cliente'];
export const STAFF_ROLES = ['admin_principal', 'admin_operativo', 'propietario', 'empleado'];
export const ADMIN_ROLES = ['admin_principal', 'admin_operativo'];
export const VENUE_TYPES = ['futbol5', 'futbol', 'futbol8', 'microfutbol', 'baloncesto', 'voleibol', 'tenis', 'multiple'];
export const BOOKING_STATUSES = ['pendiente', 'confirmada', 'cancelada', 'finalizada'];
export const PAYMENT_METHODS = ['tarjeta', 'pse', 'nequi', 'daviplata'];
export const PAYMENT_STATUSES = ['pendiente', 'procesando', 'aprobado', 'rechazado', 'reembolsado'];

const NAME_RE = /^[\p{L}][\p{L}\s'.-]*$/u;
const EMAIL_RE = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function text(value, { min = 1, max = 200, field = 'campo' } = {}) {
  if (typeof value !== 'string') throw new AppError('invalid_input', 400, field);
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (trimmed.length < min || trimmed.length > max) throw new AppError('invalid_input', 400, field);
  return trimmed;
}

export function personName(value, field) {
  const name = text(value, { min: 2, max: 60, field });
  if (!NAME_RE.test(name)) throw new AppError('invalid_input', 400, field);
  return name;
}

export function email(value) {
  if (typeof value !== 'string') throw new AppError('invalid_email', 400);
  const canonical = value.trim().toLowerCase();
  if (canonical.length < 5 || canonical.length > 160 || !EMAIL_RE.test(canonical)) {
    throw new AppError('invalid_email', 400);
  }
  return canonical;
}

export function phone(value) {
  const raw = String(value ?? '').trim();
  const compact = raw.replace(/[\s()-]/g, '');
  if (!/^\+?\d{7,15}$/.test(compact)) throw new AppError('invalid_phone', 400);
  return raw.slice(0, 24);
}

export function address(value) {
  return text(value, { min: 5, max: 160, field: 'address' });
}

export function password(value) {
  if (typeof value !== 'string') throw new AppError('invalid_password', 400);
  if ([...value].length < 10) throw new AppError('invalid_password', 400);
  if (new TextEncoder().encode(value).length > 256) throw new AppError('invalid_password', 400);
  return value;
}

export function isUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function uuid(value) {
  if (!isUuid(value)) throw new AppError('invalid_input', 400);
  return value;
}

export function role(value, allowed) {
  if (typeof value !== 'string' || !ROLES.includes(value)) throw new AppError('invalid_role', 400);
  if (allowed && !allowed.includes(value)) throw new AppError('role_not_allowed', 403);
  return value;
}

export function boolean(value) {
  if (typeof value !== 'boolean') throw new AppError('invalid_input', 400);
  return value;
}

export function integer(value, { min = 0, max = 1_000_000, field = 'number' } = {}) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new AppError('invalid_input', 400, field);
  return n;
}

export function dateText(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError('invalid_date', 400);
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new AppError('invalid_date', 400);
  }
  return value;
}

export function timeText(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new AppError('invalid_time', 400);
  return value;
}

export function slotHour(value) {
  const t = timeText(value);
  if (!t.endsWith(':00')) throw new AppError('invalid_time', 400);
  return t;
}

export function openDays(value) {
  const list = Array.isArray(value) ? value : [];
  const days = [...new Set(list)];
  if (!days.length || days.length > 7) throw new AppError('invalid_input', 400, 'openDays');
  for (const day of days) {
    if (!Number.isInteger(day) || day < 0 || day > 6) throw new AppError('invalid_input', 400, 'openDays');
  }
  return days.sort((a, b) => a - b);
}

export function venueType(value) {
  if (typeof value !== 'string' || !VENUE_TYPES.includes(value)) throw new AppError('invalid_input', 400, 'type');
  return value;
}

export function bookingStatus(value) {
  if (typeof value !== 'string' || !BOOKING_STATUSES.includes(value)) throw new AppError('invalid_status', 400);
  return value;
}

export function paymentMethod(value) {
  if (typeof value !== 'string' || !PAYMENT_METHODS.includes(value)) throw new AppError('invalid_method', 400);
  return value;
}

export function oneOf(value, list, code = 'invalid_input') {
  if (typeof value !== 'string' || !list.includes(value)) throw new AppError(code, 400);
  return value;
}

export function emailList(value) {
  if (!Array.isArray(value) || value.length > 50) throw new AppError('invalid_input', 400);
  const ids = value.map((item) => uuid(item));
  return [...new Set(ids)];
}
