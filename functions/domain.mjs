// Dominio compartido: etiquetas, fechas de Colombia, franjas y configuración.
export const VENUE_TYPE_LABELS = {
  futbol5: 'Fútbol 5',
  futbol: 'Fútbol',
  futbol8: 'Fútbol 8',
  microfutbol: 'Microfútbol',
  baloncesto: 'Baloncesto',
  voleibol: 'Voleibol',
  tenis: 'Tenis',
  multiple: 'Cancha múltiple',
};

export const ROLE_LABELS = {
  admin_principal: 'Administrador principal',
  admin_operativo: 'Administrador operativo',
  propietario: 'Propietario',
  empleado: 'Empleado',
  cliente: 'Cliente',
};

export const BOOKING_STATUS_LABELS = {
  pendiente: 'Pendiente de pago',
  confirmada: 'Confirmada',
  cancelada: 'Cancelada',
  finalizada: 'Finalizada',
};

export const PAYMENT_STATUS_LABELS = {
  pendiente: 'Pendiente',
  procesando: 'Procesando',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  reembolsado: 'Reembolsado',
};

export const PAYMENT_METHOD_LABELS = {
  tarjeta: 'Tarjeta',
  pse: 'PSE',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
};

export const BANKS = ['Bancolombia', 'Davivienda', 'BBVA', 'Banco de Bogotá', 'Nequi', 'Daviplata'];

export const DEFAULT_SETTINGS = {
  cancellationHours: 6,
  bookingDaysAhead: 30,
  supportEmail: 'reservas@playtime.co',
  supportPhone: '+57 320 000 0000',
  siteNotice: '',
};

const SETTING_KEYS = {
  cancellationHours: 'cancellation_hours',
  bookingDaysAhead: 'booking_days_ahead',
  supportEmail: 'support_email',
  supportPhone: 'support_phone',
  siteNotice: 'site_notice',
};

export function settingsFromRows(rows) {
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const result = { ...DEFAULT_SETTINGS };
  for (const [camel, key] of Object.entries(SETTING_KEYS)) {
    if (!map.has(key)) continue;
    const raw = map.get(key);
    if (camel === 'cancellationHours' || camel === 'bookingDaysAhead') {
      const n = Number(raw);
      if (Number.isSafeInteger(n) && n >= 0) result[camel] = n;
    } else {
      result[camel] = raw;
    }
  }
  return result;
}

export function settingRow(key, value, now = new Date().toISOString()) {
  return { key, value: String(value), updated_at: now };
}

export function settingsPatchRows(body, now = new Date().toISOString()) {
  const rows = [];
  const push = (camel, value) => {
    const key = SETTING_KEYS[camel];
    if (key) rows.push(settingRow(key, value, now));
  };
  if (body.cancellationHours !== undefined) push('cancellationHours', body.cancellationHours);
  if (body.bookingDaysAhead !== undefined) push('bookingDaysAhead', body.bookingDaysAhead);
  if (body.supportEmail !== undefined) push('supportEmail', body.supportEmail);
  if (body.supportPhone !== undefined) push('supportPhone', body.supportPhone);
  if (body.siteNotice !== undefined) push('siteNotice', body.siteNotice);
  return rows;
}

const DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const TIME_FMT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Bogota',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function todayBogota(now = new Date()) {
  return DATE_FMT.format(now);
}

export function timeBogota(now = new Date()) {
  return TIME_FMT.format(now);
}

export function addDays(dateText, days) {
  const d = new Date(`${dateText}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekday(dateText) {
  return new Date(`${dateText}T00:00:00Z`).getUTCDay();
}

export function formatDateEs(dateText, options = {}) {
  if (!dateText) return '';
  const d = new Date(`${dateText}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateText;
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'UTC',
    weekday: options.weekday ?? 'short',
    day: 'numeric',
    month: options.month ?? 'short',
    year: options.year,
  }).format(d);
}

export function formatLongDateEs(dateText) {
  return formatDateEs(dateText, { weekday: 'long', month: 'long', year: 'numeric' });
}

export function formatDateTimeEs(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function bogotaDateOf(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return DATE_FMT.format(d);
}

// Colombia no aplica horario de verano: UTC-5 todo el año.
export function slotInstant(dateText, timeText) {
  return new Date(`${dateText}T${timeText}:00-05:00`);
}

export function timeToMinutes(timeText) {
  const [h, m] = timeText.split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function slotEnd(startTime) {
  return minutesToTime(timeToMinutes(startTime) + 60);
}

export function slotsForVenue(venue) {
  const start = timeToMinutes(venue.open_time);
  const end = timeToMinutes(venue.close_time);
  const slots = [];
  for (let m = start; m + 60 <= end; m += 60) slots.push(minutesToTime(m));
  return slots;
}

export function isVenueOpenOn(venue, dateText) {
  const days = String(venue.open_days ?? '')
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isInteger(n));
  return days.includes(weekday(dateText));
}

export function money(value) {
  const n = Number(value) || 0;
  return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(n);
}

export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('store:')) {
    return `/functions/v1/app/api/media?key=${encodeURIComponent(url.slice(6))}`;
  }
  return url;
}

export function storageKey(url) {
  return url.startsWith('store:') ? url.slice(6) : null;
}

export function bookingCode() {
  const raw = crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
  return `PT-${raw}`;
}

export function paymentReference() {
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `PTX-${stamp}${rand}`;
}

export function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}
