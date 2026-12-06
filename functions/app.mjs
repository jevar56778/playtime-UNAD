// Rutas de negocio de PLAYTIME. Autorización de alcance siempre en el servidor.
import {
  AppError,
  applicationPath,
  errorJson,
  json,
  readImage,
  readJson,
  requireClientHeader,
  rows,
  sleep,
} from './http.mjs';
import * as V from './validate.mjs';
import {
  clearSessionCookie,
  consumeLimit,
  createSession,
  hashPassword,
  loadSessionUser,
  permissionsForRole,
  requirePermission,
  revokeOtherSessions,
  revokeSession,
  sessionCookie,
  userDto as sessionUserDto,
  verifyPassword,
  verifyPasswordAgainstDummy,
} from './auth.mjs';
import {
  AUDIT_LABELS,
  writeAudit,
} from './audit.mjs';
import {
  BANKS,
  DEFAULT_SETTINGS,
  PAYMENT_METHOD_LABELS,
  ROLE_LABELS,
  VENUE_TYPE_LABELS,
  addDays,
  bogotaDateOf,
  bookingCode,
  formatDateEs,
  isVenueOpenOn,
  money,
  paymentReference,
  settingsPatchRows,
  slotEnd,
  slotInstant,
  slotsForVenue,
  todayBogota,
} from './domain.mjs';
import {
  ALL_PERMISSIONS,
  DELEGABLE_PERMISSIONS,
  PERMISSION_CATALOG,
  OPERATIONAL_DEFAULTS,
} from './permissions.mjs';
import {
  DEMO_ACCOUNTS,
  DEMO_PASSWORD,
  ensureReferenceData,
  seedDemo,
} from './seed.mjs';
import {
  assertVenueAccess,
  bookingInScope,
  employeeVenueMap,
  getSettings,
  hydrateBookings,
  hydratePayments,
  hydrateVenues,
  isInitialized,
  loadBookingById,
  loadUserByEmail,
  loadUserById,
  loadVenueById,
  paymentDto,
  scopedVenueIds,
  settingsFlags,
  userDto,
  venueAccess,
  venueDto,
  venueTypeLabel,
} from './data.mjs';

const SUPERADMIN_ID = '00000000-0000-4000-8000-000000000001';
const SESSION_SECONDS = 12 * 60 * 60;
const STAFF_ROLES = ['admin_principal', 'admin_operativo', 'propietario', 'empleado'];
const ADMIN_ROLES = ['admin_principal', 'admin_operativo'];
const REVENUE_STATUSES = new Set(['aprobado']);

function requireUser(req) {
  if (!req.user) throw new AppError('login_required', 401);
  return req.user;
}

function requireStaff(req) {
  const user = requireUser(req);
  if (!STAFF_ROLES.includes(user.role)) throw new AppError('forbidden', 403);
  return user;
}

function requireAdmin(req) {
  const user = requireUser(req);
  if (!ADMIN_ROLES.includes(user.role)) throw new AppError('forbidden', 403);
  return user;
}

function requireRole(req, roles) {
  const user = requireUser(req);
  if (!roles.includes(user.role)) throw new AppError('forbidden', 403);
  return user;
}

function isUniqueViolation(error) {
  if (!error) return false;
  if (String(error.code ?? '') === '23505') return true;
  let text = '';
  try {
    text = JSON.stringify(error).toLowerCase();
  } catch {
    text = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
  }
  return /23505|duplicate key|unique constraint|already exists|conflict/.test(text);
}

function publicSettings(settings, flags) {
  return {
    ...settings,
    demoSeeded: flags?.demoSeeded === true,
  };
}

function authPayload({ initialized, settings, flags, user, permissions }) {
  return {
    initialized,
    user: user ? sessionUserDto(user, permissions) : null,
    permissions,
    settings: publicSettings(settings, flags),
  };
}

function demoMeta(flags) {
  if (flags?.demoSeeded !== true) return { demo: { seeded: false, password: '', accounts: [] } };
  return {
    demo: {
      seeded: true,
      password: DEMO_PASSWORD,
      accounts: DEMO_ACCOUNTS.map((account) => ({
        ...account,
        roleLabel: ROLE_LABELS[account.role] ?? account.role,
      })),
    },
  };
}

async function optionalJson(request) {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return {};
  try {
    return await readJson(request);
  } catch (error) {
    if (error instanceof AppError) return {};
    throw error;
  }
}

function rateLimited(retryAfterMs) {
  return errorJson('rate_limited', 429, {
    'retry-after': String(Math.max(1, Math.ceil((retryAfterMs ?? 60000) / 1000))),
  });
}

function bookingIsPast(booking) {
  return slotInstant(booking.booking_date, booking.end_time).getTime() <= Date.now();
}

function bookingStart(booking) {
  return slotInstant(booking.booking_date, booking.start_time);
}

function monthStartBogota() {
  const today = todayBogota();
  return `${today.slice(0, 8)}01`;
}

function matchId(path, pattern) {
  const match = path.match(pattern);
  return match ? match[1] : null;
}

function limitOf(url, fallback = 200, max = 500) {
  const raw = Number(url.searchParams.get('limit'));
  if (!Number.isSafeInteger(raw) || raw < 1) return fallback;
  return Math.min(raw, max);
}

// ---------------------------------------------------------------- availability

function availabilityFor(venue, bookings, dateText, now = new Date()) {
  const open = isVenueOpenOn(venue, dateText);
  if (!open) return { date: dateText, open: false, slots: [] };
  const taken = new Set(
    bookings
      .filter((b) => b.booking_date === dateText && ['pendiente', 'confirmada'].includes(b.status))
      .map((b) => b.start_time),
  );
  const slots = slotsForVenue(venue).map((start) => {
    const isPast = slotInstant(dateText, start).getTime() <= now.getTime();
    const status = taken.has(start) ? 'ocupado' : isPast ? 'pasado' : 'disponible';
    return { start, end: slotEnd(start), status };
  });
  return { date: dateText, open: true, slots };
}

function availabilityDays(venue, bookings, fromDate, days, now = new Date()) {
  const out = [];
  for (let i = 0; i < days; i += 1) {
    out.push(availabilityFor(venue, bookings, addDays(fromDate, i), now));
  }
  return out;
}

function nextAvailableSlot(venue, bookings, settings, now = new Date()) {
  const today = todayBogota(now);
  const maxDate = addDays(today, settings.bookingDaysAhead);
  let date = today;
  let guard = 0;
  while (date <= maxDate && guard < 120) {
    guard += 1;
    if (isVenueOpenOn(venue, date)) {
      for (const start of slotsForVenue(venue)) {
        if (slotInstant(date, start).getTime() <= now.getTime()) continue;
        const taken = bookings.some(
          (b) => b.venue_id === venue.id && b.booking_date === date && b.start_time === start
            && ['pendiente', 'confirmada'].includes(b.status),
        );
        if (!taken) return { date, startTime: start, endTime: slotEnd(start), price: venue.price_per_hour };
      }
    }
    date = addDays(date, 1);
  }
  return null;
}

// ---------------------------------------------------------------- users & auth

async function createUserRow(db, input, options = {}) {
  const { id, role, owner } = /** @type {any} */ (options);
  const derived = await hashPassword(input.password);
  const now = new Date().toISOString();
  const row = {
    id: id ?? crypto.randomUUID(),
    email: input.email,
    first_name: input.firstName,
    last_name: input.lastName,
    phone: input.phone,
    address: input.address,
    photo_url: '',
    password_salt: derived.salt,
    password_hash: derived.hash,
    password_iterations: derived.iterations,
    role,
    active: true,
    created_at: now,
    updated_at: now,
  };
  const result = await db.from('users').insert(row).select('id');
  if (result.error) {
    if (isUniqueViolation(result.error)) throw new AppError('email_taken', 409);
    throw new AppError('database_unavailable', 503);
  }
  if (owner) {
    const venues = rows(await db.from('venues').select('id').eq('owner_id', owner.id));
    const allowed = new Set(venues.map((venue) => venue.id));
    for (const venueId of input.venueIds ?? []) {
      if (!allowed.has(venueId)) throw new AppError('venue_not_allowed', 403);
    }
  }
  return row;
}

async function setEmployeeVenues(db, employeeId, venueIds) {
  const current = rows(
    await db.from('venue_employees').select('venue_id,employee_id').eq('employee_id', employeeId),
  );
  const currentIds = new Set(current.map((row) => row.venue_id));
  const next = new Set(venueIds);
  for (const venueId of next) {
    if (currentIds.has(venueId)) continue;
    const result = await db.from('venue_employees').insert({
      id: crypto.randomUUID(),
      venue_id: venueId,
      employee_id: employeeId,
      created_at: new Date().toISOString(),
    });
    if (result.error && !isUniqueViolation(result.error)) throw new AppError('database_unavailable', 503);
  }
  for (const venueId of currentIds) {
    if (next.has(venueId)) continue;
    const result = await db.from('venue_employees')
      .delete()
      .eq('employee_id', employeeId)
      .eq('venue_id', venueId);
    if (result.error) throw new AppError('database_unavailable', 503);
  }
}

async function employeeAssignmentsAllowed(db, user, targetId, venueIds) {
  if (venueIds === undefined) return;
  if (user.role === 'propietario') {
    const venues = rows(await db.from('venues').select('id').eq('owner_id', user.id));
    const allowed = new Set(venues.map((venue) => venue.id));
    for (const id of venueIds) {
      if (!allowed.has(id)) throw new AppError('venue_not_allowed', 403);
    }
    return;
  }
  if (ADMIN_ROLES.includes(user.role)) {
    if (!venueIds.length) return;
    const found = rows(await db.from('venues').select('id').in('id', venueIds));
    if (found.length !== new Set(venueIds).size) throw new AppError('invalid_input', 400, 'venueIds');
    return;
  }
  throw new AppError('forbidden', 403);
}

async function ownerManagesEmployee(db, owner, employeeId) {
  const venues = rows(await db.from('venues').select('id').eq('owner_id', owner.id));
  const allowed = new Set(venues.map((venue) => venue.id));
  const links = rows(
    await db.from('venue_employees').select('venue_id,employee_id').eq('employee_id', employeeId),
  );
  return links.every((link) => allowed.has(link.venue_id));
}

// ---------------------------------------------------------------- venues

function parseVenueInput(body, partial = false) {
  const out = {};
  const set = (key, fn, required = true) => {
    if (body[key] === undefined) {
      if (!partial && required) throw new AppError('invalid_input', 400, key);
      return;
    }
    out[key] = fn(body[key]);
  };
  set('name', (v) => V.text(v, { min: 3, max: 90, field: 'name' }));
  set('description', (v) => V.text(v, { min: 20, max: 1200, field: 'description' }));
  set('type', V.venueType);
  set('address', V.address);
  set('neighborhood', (v) => V.text(v, { min: 2, max: 60, field: 'neighborhood' }));
  set('pricePerHour', (v) => V.integer(v, { min: 1000, max: 10000000, field: 'pricePerHour' }));
  set('capacity', (v) => V.integer(v, { min: 1, max: 5000, field: 'capacity' }));
  set('openTime', V.timeText);
  set('closeTime', V.timeText);
  set('openDays', V.openDays);
  return out;
}

function venueRowFromInput(input, ownerId, existing = null) {
  const now = new Date().toISOString();
  const openTime = input.openTime ?? existing?.open_time;
  const closeTime = input.closeTime ?? existing?.close_time;
  const start = Number(openTime.slice(0, 2)) * 60 + Number(openTime.slice(3));
  const end = Number(closeTime.slice(0, 2)) * 60 + Number(closeTime.slice(3));
  if (end - start < 60) throw new AppError('invalid_schedule', 400);
  return {
    owner_id: ownerId,
    name: input.name ?? existing.name,
    description: input.description ?? existing.description,
    type: input.type ?? existing.type,
    address: input.address ?? existing.address,
    neighborhood: input.neighborhood ?? existing.neighborhood,
    price_per_hour: input.pricePerHour ?? existing.price_per_hour,
    capacity: input.capacity ?? existing.capacity,
    open_time: openTime,
    close_time: closeTime,
    open_days: (input.openDays ?? String(existing.open_days).split(',').map(Number)).join(','),
    updated_at: now,
  };
}

// ---------------------------------------------------------------- dashboard

function sumRevenue(payments) {
  return payments
    .filter((p) => REVENUE_STATUSES.has(p.status))
    .reduce((total, p) => total + Number(p.amount || 0), 0);
}

function seriesLastDays(days, endDate) {
  const out = [];
  for (let i = days - 1; i >= 0; i -= 1) out.push(addDays(endDate, -i));
  return out;
}

async function buildDashboard(req) {
  const { db, user, permissions } = req;
  const settings = await getSettings(db);
  const today = todayBogota();
  const canSeePayments = permissions.includes('payments.read');

  if (user.role === 'cliente') {
    const own = rows(
      await db.from('bookings').select('*').eq('client_id', user.id).order('booking_date', { ascending: false }).limit(300),
    );
    const hydrated = await hydrateBookings(db, own);
    const payments = rows(
      await db.from('payments')
        .select('*')
        .in('booking_id', own.length ? own.map((b) => b.id) : ['00000000-0000-4000-8000-000000000000'])
        .order('created_at', { ascending: false })
        .limit(200),
    );
    const active = own.filter((b) => ['pendiente', 'confirmada'].includes(b.status));
    const upcoming = hydrated
      .filter((b) => ['pendiente', 'confirmada'].includes(b.status) && b.date >= today)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
    const spent = payments.filter((p) => p.status === 'aprobado').reduce((total, p) => total + p.amount, 0);
    const played = own.filter((b) => b.status === 'finalizada').length;
    return {
      role: user.role,
      kpis: {
        upcoming: upcoming.length,
        pendingPayment: active.filter((b) => b.status === 'pendiente').length,
        totalSpent: spent,
        totalSpentLabel: money(spent),
        hoursPlayed: played,
        totalBookings: own.length,
      },
      upcoming: upcoming.slice(0, 4),
      recentBookings: hydrated.slice(0, 5),
      recentPayments: await hydratePayments(db, payments.slice(0, 5)),
      settings,
    };
  }

  const scopeIds = await scopedVenueIds(db, user);
  const allVenuesRaw = scopeIds === null
    ? rows(await db.from('venues').select('*'))
    : scopeIds.length
      ? rows(await db.from('venues').select('*').in('id', scopeIds))
      : [];
  const venuesById = new Map(allVenuesRaw.map((v) => [v.id, v]));
  const venueIds = allVenuesRaw.map((v) => v.id);
  const bookingsRaw = venueIds.length
    ? rows(await db.from('bookings').select('*').in('venue_id', venueIds).order('booking_date', { ascending: false }).limit(3000))
    : [];
  const bookingIds = bookingsRaw.map((b) => b.id);
  const paymentsRaw = bookingIds.length
    ? rows(await db.from('payments').select('*').in('booking_id', bookingIds).limit(3000))
    : [];

  const activeBookings = bookingsRaw.filter((b) => ['pendiente', 'confirmada'].includes(b.status));
  const todays = bookingsRaw.filter((b) => b.booking_date === today);
  const todaysActive = todays.filter((b) => ['pendiente', 'confirmada'].includes(b.status));
  const monthStart = monthStartBogota();
  const monthPayments = canSeePayments
    ? paymentsRaw.filter((p) => bogotaDateOf(p.processed_at ?? p.created_at) >= monthStart)
    : [];
  const revenueMonth = sumRevenue(monthPayments);

  const openSlots = allVenuesRaw
    .filter((venue) => venue.active && isVenueOpenOn(venue, today))
    .reduce((total, venue) => total + slotsForVenue(venue).length, 0);
  const bookedToday = todays.filter((b) => ['pendiente', 'confirmada'].includes(b.status)).length;
  const occupancy = openSlots ? Math.round((bookedToday / openSlots) * 100) : 0;

  const last14 = seriesLastDays(14, today);
  const bookingsByDay = last14.map((date) => ({
    date,
    label: formatDateEs(date, { weekday: 'short', month: 'short', year: undefined }),
    total: bookingsRaw.filter((b) => b.booking_date === date).length,
  }));
  const revenueByDay = last14.map((date) => ({
    date,
    label: formatDateEs(date, { weekday: 'short', month: 'short', year: undefined }),
    total: canSeePayments
      ? paymentsRaw
        .filter((p) => p.status === 'aprobado' && bogotaDateOf(p.processed_at ?? p.created_at) === date)
        .reduce((sum, p) => sum + p.amount, 0)
      : 0,
  }));
  const byHour = Array.from({ length: 17 }, (_, i) => i + 6).map((hour) => ({
    hour: `${String(hour).padStart(2, '0')}:00`,
    total: bookingsRaw.filter((b) => Number(b.start_time.slice(0, 2)) === hour).length,
  }));

  const venueStats = allVenuesRaw.map((venue) => {
    const venueBookings = bookingsRaw.filter((b) => b.venue_id === venue.id);
    const venueBookingIds = new Set(venueBookings.map((b) => b.id));
    const approved = canSeePayments
      ? paymentsRaw.filter((p) => venueBookingIds.has(p.booking_id) && p.status === 'aprobado')
      : [];
    return {
      id: venue.id,
      name: venue.name,
      type: venue.type,
      typeLabel: venueTypeLabel(venue.type),
      active: venue.active,
      bookings: venueBookings.length,
      todayBookings: venueBookings.filter((b) => b.booking_date === today).length,
      revenue: approved.reduce((sum, p) => sum + p.amount, 0),
      revenueLabel: money(approved.reduce((sum, p) => sum + p.amount, 0)),
    };
  });
  const topVenues = [...venueStats].sort((a, b) => b.bookings - a.bookings).slice(0, 5);

  let usersKpi = null;
  let usersByRole = [];
  if (ADMIN_ROLES.includes(user.role)) {
    const users = rows(await db.from('users').select('id,role,active,created_at').limit(5000));
    usersKpi = { total: users.length, active: users.filter((u) => u.active).length };
    usersByRole = Object.entries(
      users.reduce((acc, u) => {
        acc[u.role] = (acc[u.role] ?? 0) + 1;
        return acc;
      }, {}),
    ).map(([roleCode, total]) => ({ role: roleCode, label: ROLE_LABELS[roleCode] ?? roleCode, total }));
  }

  let employeeCount = 0;
  if (user.role === 'propietario') {
    const links = venueIds.length
      ? rows(await db.from('venue_employees').select('employee_id').in('venue_id', venueIds))
      : [];
    employeeCount = new Set(links.map((l) => l.employee_id)).size;
  }

  const recentRaw = [...bookingsRaw]
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
    .slice(0, 6);
  const recentPaymentsRaw = canSeePayments
    ? [...paymentsRaw]
      .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
      .slice(0, 5)
    : [];

  return {
    role: user.role,
    kpis: {
      users: usersKpi,
      employees: user.role === 'propietario' ? employeeCount : null,
      venues: allVenuesRaw.length,
      activeVenues: allVenuesRaw.filter((v) => v.active).length,
      bookingsToday: todays.length,
      pendingToday: todaysActive.filter((b) => b.status === 'pendiente').length,
      confirmedToday: todaysActive.filter((b) => b.status === 'confirmada').length,
      pending: activeBookings.filter((b) => b.status === 'pendiente').length,
      confirmed: activeBookings.filter((b) => b.status === 'confirmada').length,
      revenueMonth,
      revenueMonthLabel: money(revenueMonth),
      occupancy,
      canSeePayments,
    },
    charts: {
      bookingsByDay,
      revenueByDay,
      byHour,
      topVenues,
      byStatus: ['pendiente', 'confirmada', 'cancelada', 'finalizada'].map((status) => ({
        status,
        label: {
          pendiente: 'Pendientes',
          confirmada: 'Confirmadas',
          cancelada: 'Canceladas',
          finalizada: 'Finalizadas',
        }[status],
        total: bookingsRaw.filter((b) => b.status === status).length,
      })),
      usersByRole,
    },
    venues: venueStats,
    recentBookings: await hydrateBookings(db, recentRaw, { includePayments: canSeePayments }),
    recentPayments: await hydratePayments(db, recentPaymentsRaw),
    settings,
  };
}

// ---------------------------------------------------------------- reports

async function reportData(req, from, to) {
  const { db, user } = req;
  const scopeIds = await scopedVenueIds(db, user);
  const venues = scopeIds === null
    ? rows(await db.from('venues').select('*'))
    : scopeIds.length
      ? rows(await db.from('venues').select('*').in('id', scopeIds))
      : [];
  const venueMap = new Map(venues.map((v) => [v.id, v]));
  const bookingsRaw = venues.length
    ? rows(
      await db.from('bookings')
        .select('*')
        .in('venue_id', venues.map((v) => v.id))
        .gte('booking_date', from)
        .lte('booking_date', to)
        .limit(5000),
    )
    : [];
  const bookingIds = bookingsRaw.map((b) => b.id);
  const paymentsRaw = bookingIds.length
    ? rows(await db.from('payments').select('*').in('booking_id', bookingIds).limit(5000))
    : [];
  const clientIds = [...new Set(bookingsRaw.map((b) => b.client_id))];
  const clients = clientIds.length
    ? rows(await db.from('users').select('id,first_name,last_name,email').in('id', clientIds))
    : [];
  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const bookingMap = new Map(bookingsRaw.map((b) => [b.id, b]));
  const paymentsInRange = paymentsRaw.filter((p) => {
    const date = bogotaDateOf(p.processed_at ?? p.created_at);
    return date >= from && date <= to;
  });

  const dates = [];
  let cursor = from;
  let guard = 0;
  while (cursor <= to && guard < 400) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  const byDay = dates.map((date) => ({
    date,
    label: formatDateEs(date, { weekday: undefined, month: 'short', year: undefined }),
    bookings: bookingsRaw.filter((b) => b.booking_date === date).length,
    revenue: paymentsInRange
      .filter((p) => p.status === 'aprobado' && bogotaDateOf(p.processed_at ?? p.created_at) === date)
      .reduce((sum, p) => sum + p.amount, 0),
  }));
  const byVenue = venues.map((venue) => {
    const list = bookingsRaw.filter((b) => b.venue_id === venue.id);
    const ids = new Set(list.map((b) => b.id));
    return {
      id: venue.id,
      name: venue.name,
      bookings: list.length,
      revenue: paymentsInRange
        .filter((p) => ids.has(p.booking_id) && p.status === 'aprobado')
        .reduce((sum, p) => sum + p.amount, 0),
    };
  }).sort((a, b) => b.bookings - a.bookings);
  const byMethod = Object.keys(PAYMENT_METHOD_LABELS).map((method) => {
    const list = paymentsInRange.filter((p) => p.method === method);
    return {
      method,
      label: PAYMENT_METHOD_LABELS[method],
      total: list.length,
      amount: list.filter((p) => p.status === 'aprobado').reduce((sum, p) => sum + p.amount, 0),
    };
  });
  const byHour = Array.from({ length: 17 }, (_, i) => i + 6).map((hour) => ({
    hour: `${String(hour).padStart(2, '0')}:00`,
    total: bookingsRaw.filter((b) => Number(b.start_time.slice(0, 2)) === hour).length,
  }));
  const approved = paymentsInRange.filter((p) => p.status === 'aprobado');
  const revenue = approved.reduce((sum, p) => sum + p.amount, 0);
  const confirmed = bookingsRaw.filter((b) => ['confirmada', 'finalizada'].includes(b.status)).length;
  return {
    from,
    to,
    summary: {
      bookings: bookingsRaw.length,
      confirmed,
      cancelled: bookingsRaw.filter((b) => b.status === 'cancelada').length,
      pending: bookingsRaw.filter((b) => b.status === 'pendiente').length,
      revenue,
      revenueLabel: money(revenue),
      averageTicket: approved.length ? Math.round(revenue / approved.length) : 0,
      clients: clientIds.length,
    },
    byDay,
    byVenue,
    byMethod,
    byHour,
    byType: Object.entries(
      venues.reduce((acc, venue) => {
        acc[venue.type] = (acc[venue.type] ?? 0) + 1;
        return acc;
      }, {}),
    ).map(([type, total]) => ({ type, label: venueTypeLabel(type), total })),
    bookingsRaw,
    paymentsInRange,
    venueMap,
    clientMap,
    bookingMap,
  };
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",;\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// ---------------------------------------------------------------- application

export function createApplication({ db, storage }) {
  async function route(req) {
    const { request, path, method } = req;
    const url = new URL(request.url);

    if (path === '/api/health' && method === 'GET') return json({ ok: true, service: 'playtime' });

    // -------- bootstrap / setup
    if (path === '/api/bootstrap' && method === 'GET') {
      const initialized = await isInitialized(db);
      const settings = await getSettings(db);
      const flags = await settingsFlags(db);
      if (!initialized) {
        return json({
          initialized: false,
          user: null,
          permissions: [],
          settings: { ...DEFAULT_SETTINGS, demoSeeded: false },
          ...demoMeta({ demoSeeded: false }),
        });
      }
      const session = await loadSessionUser(db, request);
      const extra = session.state === 'invalid' ? { 'set-cookie': clearSessionCookie(request) } : {};
      return json(
        {
          initialized,
          user: session.user ? sessionUserDto(session.user, session.permissions) : null,
          permissions: session.user ? session.permissions : [],
          settings: publicSettings(settings, flags),
          ...demoMeta(flags),
        },
        200,
        extra,
      );
    }

    if (path === '/api/setup' && method === 'POST') {
      if (await isInitialized(db)) throw new AppError('setup_closed', 409);
      const body = await readJson(request);
      const input = {
        firstName: V.personName(body?.firstName, 'firstName'),
        lastName: V.personName(body?.lastName, 'lastName'),
        email: V.email(body?.email),
        phone: V.phone(body?.phone),
        address: V.address(body?.address),
        password: V.password(body?.password),
      };
      await ensureReferenceData(db);
      const row = await createUserRow(db, input, {
        id: SUPERADMIN_ID,
        role: 'admin_principal',
      });
      const session = await createSession(db, row.id);
      const permissions = await permissionsForRole(db, 'admin_principal');
      await writeAudit(db, row, 'setup.create', 'user', row.id, { email: row.email });
      const settings = await getSettings(db);
      return json(
        authPayload({ initialized: true, settings, flags: { demoSeeded: false }, user: row, permissions }),
        201,
        { 'set-cookie': sessionCookie(request, session.token, SESSION_SECONDS) },
      );
    }

    if (path === '/api/demo/seed' && method === 'POST') {
      const user = requireRole(req, ['admin_principal']);
      const result = await seedDemo(db, user);
      return json(result);
    }

    // -------- authentication
    if (path === '/api/auth/register' && method === 'POST') {
      if (!(await isInitialized(db))) throw new AppError('setup_required', 409);
      const body = await readJson(request);
      const input = {
        firstName: V.personName(body?.firstName, 'firstName'),
        lastName: V.personName(body?.lastName, 'lastName'),
        email: V.email(body?.email),
        phone: V.phone(body?.phone),
        address: V.address(body?.address),
        password: V.password(body?.password),
      };
      const limit = await consumeLimit(db, 'register', input.email);
      if (!limit.allowed) return rateLimited(limit.retryAfterMs);
      const existing = await loadUserByEmail(db, input.email);
      if (existing) throw new AppError('email_taken', 409);
      const row = await createUserRow(db, input, { role: 'cliente' });
      const session = await createSession(db, row.id);
      const permissions = await permissionsForRole(db, 'cliente');
      await writeAudit(db, row, 'auth.login', 'user', row.id, { via: 'registro' });
      const initialized = await isInitialized(db);
      const settings = await getSettings(db);
      const flags = await settingsFlags(db);
      return json(
        {
          ...authPayload({ initialized, settings, flags, user: row, permissions }),
          ...demoMeta(flags),
        },
        201,
        { 'set-cookie': sessionCookie(request, session.token, SESSION_SECONDS) },
      );
    }

    if (path === '/api/auth/login' && method === 'POST') {
      const body = await readJson(request);
      const email = V.email(body?.email);
      const limit = await consumeLimit(db, 'login', email);
      if (!limit.allowed) return rateLimited(limit.retryAfterMs);
      const rawPassword = body?.password;
      if (typeof rawPassword !== 'string' || !rawPassword.length) throw new AppError('invalid_credentials', 401);
      const found = await loadUserByEmail(db, email);
      if (!found) {
        await verifyPasswordAgainstDummy(rawPassword);
        return errorJson('invalid_credentials', 401);
      }
      const ok = await verifyPassword(rawPassword, {
        salt: found.password_salt,
        hash: found.password_hash,
        iterations: found.password_iterations,
      });
      if (!ok) return errorJson('invalid_credentials', 401);
      if (found.active !== true) throw new AppError('account_disabled', 403);
      const session = await createSession(db, found.id);
      const permissions = await permissionsForRole(db, found.role);
      await writeAudit(db, found, 'auth.login', 'user', found.id, { via: 'correo' });
      const settings = await getSettings(db);
      const flags = await settingsFlags(db);
      return json(
        {
          ...authPayload({ initialized: true, settings, flags, user: found, permissions }),
          ...demoMeta(flags),
        },
        200,
        { 'set-cookie': sessionCookie(request, session.token, SESSION_SECONDS) },
      );
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      if (req.session) {
        await revokeSession(db, req.session.digest).catch(() => {});
        if (req.user) await writeAudit(db, req.user, 'auth.logout', 'user', req.user.id, {});
      }
      return json({ ok: true }, 200, { 'set-cookie': clearSessionCookie(request) });
    }

    if (path === '/api/auth/me' && method === 'GET') {
      if (!req.user) return json({ user: null, permissions: [] });
      return json({
        user: sessionUserDto(req.user, req.permissions),
        permissions: req.permissions,
      });
    }

    if (path === '/api/auth/profile' && method === 'PATCH') {
      const user = requireUser(req);
      const body = await readJson(request);
      const patch = {};
      if (body.firstName !== undefined) patch.first_name = V.personName(body.firstName, 'firstName');
      if (body.lastName !== undefined) patch.last_name = V.personName(body.lastName, 'lastName');
      if (body.phone !== undefined) patch.phone = V.phone(body.phone);
      if (body.address !== undefined) patch.address = V.address(body.address);
      if (!Object.keys(patch).length) throw new AppError('invalid_input', 400);
      patch.updated_at = new Date().toISOString();
      const result = await db.from('users').update(patch).eq('id', user.id).select('*');
      if (result.error) throw new AppError('database_unavailable', 503);
      const updated = rows(result)[0];
      await writeAudit(db, updated, 'auth.profile_update', 'user', user.id, { fields: Object.keys(patch).filter((k) => k !== 'updated_at') });
      return json({ user: sessionUserDto(updated, req.permissions) });
    }

    if (path === '/api/auth/password' && method === 'POST') {
      const user = requireUser(req);
      const body = await readJson(request);
      const current = typeof body?.currentPassword === 'string' ? body.currentPassword : '';
      const next = V.password(body?.newPassword);
      const ok = await verifyPassword(current, {
        salt: user.password_salt,
        hash: user.password_hash,
        iterations: user.password_iterations,
      });
      if (!ok) throw new AppError('invalid_credentials', 401);
      const derived = await hashPassword(next);
      const result = await db.from('users').update({
        password_salt: derived.salt,
        password_hash: derived.hash,
        password_iterations: derived.iterations,
        updated_at: new Date().toISOString(),
      }).eq('id', user.id).select('id');
      if (result.error) throw new AppError('database_unavailable', 503);
      if (req.session) await revokeOtherSessions(db, user.id, req.session.digest);
      await writeAudit(db, user, 'auth.password_change', 'user', user.id, {});
      return json({ ok: true });
    }

    if (path === '/api/auth/avatar' && method === 'POST') {
      const user = requireUser(req);
      if (user.role === 'cliente' || STAFF_ROLES.includes(user.role)) {
        const image = await readImage(request);
        const key = `avatars/${user.id}/${crypto.randomUUID()}.${image.extension}`;
        try {
          await storage.upload(key, image.bytes, { contentType: image.contentType, upsert: false });
        } catch {
          throw new AppError('storage_unavailable', 503);
        }
        const previous = user.photo_url;
        const result = await db.from('users').update({
          photo_url: `store:${key}`,
          updated_at: new Date().toISOString(),
        }).eq('id', user.id).select('*');
        if (result.error) {
          await storage.remove([key]).catch(() => {});
          throw new AppError('database_unavailable', 503);
        }
        if (previous?.startsWith('store:')) {
          await storage.remove([previous.slice(6)]).catch(() => {});
        }
        const updated = rows(result)[0];
        await writeAudit(db, updated, 'auth.avatar_update', 'user', user.id, {});
        return json({ user: sessionUserDto(updated, req.permissions) });
      }
      throw new AppError('forbidden', 403);
    }

    // -------- public catalog
    if (path === '/api/public/venues' && method === 'GET') {
      const settings = await getSettings(db);
      const today = todayBogota();
      const activeVenues = rows(await db.from('venues').select('*').eq('active', true).limit(200));
      const from = today;
      const to = addDays(today, Math.min(settings.bookingDaysAhead, 31));
      const allBookings = activeVenues.length
        ? rows(
          await db.from('bookings')
            .select('venue_id,booking_date,start_time,status')
            .in('venue_id', activeVenues.map((v) => v.id))
            .gte('booking_date', today)
            .lte('booking_date', to)
            .limit(5000),
        )
        : [];
      const owners = activeVenues.length
        ? rows(await db.from('users').select('id,first_name,last_name').in('id', [...new Set(activeVenues.map((v) => v.owner_id))]))
        : [];
      const ownersById = new Map(owners.map((o) => [o.id, o]));
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const type = url.searchParams.get('type') ?? '';
      const neighborhood = (url.searchParams.get('neighborhood') ?? '').trim().toLowerCase();
      const maxPrice = Number(url.searchParams.get('maxPrice'));
      const dateFilter = url.searchParams.get('date') ?? '';
      const timeFilter = url.searchParams.get('time') ?? '';
      if (dateFilter) {
        V.dateText(dateFilter);
        if (dateFilter < today || dateFilter > addDays(today, settings.bookingDaysAhead)) {
          throw new AppError('date_out_of_range', 409);
        }
      }
      if (timeFilter) V.slotHour(timeFilter);
      const items = [];
      for (const venue of activeVenues) {
        if (q && ![venue.name, venue.address, venue.neighborhood, venue.description].some((v) => String(v).toLowerCase().includes(q))) continue;
        if (type && venue.type !== type) continue;
        if (neighborhood && venue.neighborhood.toLowerCase() !== neighborhood) continue;
        if (Number.isFinite(maxPrice) && maxPrice > 0 && venue.price_per_hour > maxPrice) continue;
        const venueBookings = allBookings.filter((b) => b.venue_id === venue.id);
        if (dateFilter) {
          const day = availabilityFor(venue, venueBookings, dateFilter);
          const free = day.slots.filter((slot) => slot.status === 'disponible');
          if (!free.length) continue;
          if (timeFilter && !free.some((slot) => slot.start === timeFilter)) continue;
        }
        const owner = ownersById.get(venue.owner_id);
        const day = availabilityFor(venue, venueBookings, today);
        const nextSlot = nextAvailableSlot(venue, venueBookings, settings);
        items.push({
          id: venue.id,
          name: venue.name,
          description: venue.description,
          type: venue.type,
          typeLabel: venueTypeLabel(venue.type),
          address: venue.address,
          neighborhood: venue.neighborhood,
          pricePerHour: venue.price_per_hour,
          priceLabel: money(venue.price_per_hour),
          capacity: venue.capacity,
          openTime: venue.open_time,
          closeTime: venue.close_time,
          photoUrl: venue.photo_url,
          ownerName: owner ? `${owner.first_name} ${owner.last_name}`.trim() : '',
          availableToday: day.slots.filter((s) => s.status === 'disponible').length,
          nextSlot,
          photos: venue.photo_url ? [{ id: 'cover', url: venue.photo_url }] : [],
        });
      }
      items.sort((left, right) => {
        const a = left.nextSlot ? `${left.nextSlot.date}${left.nextSlot.startTime}` : '9999';
        const b = right.nextSlot ? `${right.nextSlot.date}${right.nextSlot.startTime}` : '9999';
        return a.localeCompare(b) || left.pricePerHour - right.pricePerHour;
      });
      return json({
        items,
        meta: {
          total: items.length,
          neighborhoods: [...new Set(activeVenues.map((v) => v.neighborhood))].sort(),
          types: Object.entries(VENUE_TYPE_LABELS).map(([code, label]) => ({ code, label })),
          settings: { bookingDaysAhead: settings.bookingDaysAhead, cancellationHours: settings.cancellationHours },
        },
      });
    }

    const publicVenue = path.match(/^\/api\/public\/venues\/([0-9a-f-]{36})(\/availability)?$/);
    if (publicVenue && method === 'GET') {
      const venue = rows(await db.from('venues').select('*').eq('id', publicVenue[1]).eq('active', true).limit(1))[0];
      if (!venue) throw new AppError('not_found', 404);
      const settings = await getSettings(db);
      const photos = rows(
        await db.from('venue_photos').select('id,venue_id,url,sort_order').eq('venue_id', venue.id).order('sort_order', { ascending: true }),
      );
      const owner = rows(await db.from('users').select('id,first_name,last_name').eq('id', venue.owner_id).limit(1))[0];
      const today = todayBogota();
      const from = url.searchParams.get('from') ?? today;
      const days = Math.min(Math.max(Number(url.searchParams.get('days')) || 14, 1), 31);
      const bookings = rows(
        await db.from('bookings')
          .select('venue_id,booking_date,start_time,status')
          .eq('venue_id', venue.id)
          .gte('booking_date', from)
          .lte('booking_date', addDays(from, days))
          .limit(2000),
      );
      const availability = availabilityDays(venue, bookings, from, days);
      if (publicVenue[2]) return json({ venueId: venue.id, from, days, availability });
      return json({
        venue: await venueDto(db, venue, owner),
        photos: photos.map((p) => ({ id: p.id, url: p.url.startsWith('store:') ? `/functions/v1/app/api/media?key=${encodeURIComponent(p.url.slice(6))}` : p.url })),
        ownerName: owner ? `${owner.first_name} ${owner.last_name}`.trim() : '',
        availability,
        settings: { cancellationHours: settings.cancellationHours, bookingDaysAhead: settings.bookingDaysAhead },
      });
    }

    if (path === '/api/public/settings' && method === 'GET') {
      const settings = await getSettings(db);
      return json({ settings });
    }

    // -------- media
    if (path === '/api/media' && method === 'GET') {
      const key = url.searchParams.get('key') ?? '';
      if (!/^(venues|avatars)\/[A-Za-z0-9/_.-]{1,180}$/.test(key) || key.includes('..')) {
        throw new AppError('invalid_input', 400);
      }
      if (key.startsWith('venues/')) {
        const photo = rows(await db.from('venue_photos').select('venue_id,url').eq('url', `store:${key}`).limit(1))[0];
        if (!photo) throw new AppError('not_found', 404);
        const venue = rows(await db.from('venues').select('id,active,owner_id').eq('id', photo.venue_id).limit(1))[0];
        if (!venue) throw new AppError('not_found', 404);
        if (!venue.active) {
          if (!req.user) throw new AppError('login_required', 401);
          const allowed = await venueAccess(db, req.user, { ...venue });
          if (!allowed) throw new AppError('forbidden', 403);
        }
      } else if (!req.user) {
        throw new AppError('login_required', 401);
      }
      let file;
      try {
        file = await storage.download(key);
      } catch (error) {
        if (error?.code === 'storage_object_not_found') throw new AppError('not_found', 404);
        throw new AppError('storage_unavailable', 503);
      }
      const type = file.headers.get('content-type') ?? 'application/octet-stream';
      if (!type.startsWith('image/')) throw new AppError('not_found', 404);
      return new Response(file.body, {
        status: 200,
        headers: {
          'content-type': type,
          'cache-control': key.startsWith('venues/') ? 'public, max-age=3600' : 'private, max-age=300',
          'x-content-type-options': 'nosniff',
        },
      });
    }

    // -------- dashboard
    if (path === '/api/dashboard' && method === 'GET') {
      requireUser(req);
      if (req.user.role === 'cliente') return json(await buildDashboard(req));
      if (!STAFF_ROLES.includes(req.user.role)) throw new AppError('forbidden', 403);
      return json(await buildDashboard(req));
    }

    // -------- users
    if (path === '/api/users' && method === 'GET') {
      const user = requireRole(req, ['admin_principal', 'admin_operativo', 'propietario']);
      if (!req.permissions.includes('users.read')) throw new AppError('forbidden', 403);
      let base;
      let assignments = new Map();
      if (user.role === 'propietario') {
        const venues = rows(await db.from('venues').select('id').eq('owner_id', user.id));
        const ids = venues.map((v) => v.id);
        const links = ids.length
          ? rows(await db.from('venue_employees').select('employee_id,venue_id').in('venue_id', ids))
          : [];
        const employeeIds = [...new Set(links.map((l) => l.employee_id))];
        base = employeeIds.length
          ? rows(await db.from('users').select('*').in('id', employeeIds))
          : [];
        assignments = await employeeVenueMap(db, employeeIds);
      } else {
        base = rows(await db.from('users').select('*').limit(1000));
        assignments = await employeeVenueMap(db, base.filter((u) => u.role === 'empleado').map((u) => u.id));
      }
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const roleFilter = url.searchParams.get('role') ?? '';
      const activeFilter = url.searchParams.get('active');
      const items = base
        .filter((row) => (q ? [row.email, row.first_name, row.last_name, row.phone].some((v) => String(v).toLowerCase().includes(q)) : true))
        .filter((row) => (roleFilter ? row.role === roleFilter : true))
        .filter((row) => (activeFilter === 'true' ? row.active === true : activeFilter === 'false' ? row.active === false : true))
        .sort((a, b) => String(a.first_name).localeCompare(String(b.first_name)))
        .map((row) => {
          const list = row.role === 'empleado' ? assignments.get(row.id) ?? [] : [];
          return userDto(row, {
            venueIds: list.map((v) => v.id),
            venueNames: list.map((v) => v.name),
            editable: row.role !== 'admin_principal' || row.id === user.id,
          });
        });
      return json({ items, roles: Object.entries(ROLE_LABELS).map(([code, label]) => ({ code, label })) });
    }

    if (path === '/api/users' && method === 'POST') {
      const user = requireRole(req, ['admin_principal', 'admin_operativo', 'propietario']);
      if (!req.permissions.includes('users.write')) throw new AppError('forbidden', 403);
      const body = await readJson(request);
      const input = {
        firstName: V.personName(body?.firstName, 'firstName'),
        lastName: V.personName(body?.lastName, 'lastName'),
        email: V.email(body?.email),
        phone: V.phone(body?.phone),
        address: V.address(body?.address),
        password: V.password(body?.password),
      };
      const requestedRole = String(body?.role ?? 'cliente');
      let allowedRoles;
      if (user.role === 'propietario') allowedRoles = ['empleado'];
      else if (user.role === 'admin_operativo') allowedRoles = ['cliente', 'empleado', 'propietario'];
      else allowedRoles = ['admin_operativo', 'propietario', 'empleado', 'cliente'];
      const role = V.role(requestedRole, allowedRoles);
      const venueIds = body?.venueIds === undefined ? [] : V.emailList(body.venueIds);
      if (venueIds.length && role !== 'empleado') throw new AppError('invalid_input', 400, 'venueIds');
      if (role === 'empleado' && venueIds.length) {
        await employeeAssignmentsAllowed(db, user, null, venueIds);
      }
      const row = await createUserRow(db, input, { role });
      if (role === 'empleado' && venueIds.length) {
        await setEmployeeVenues(db, row.id, venueIds);
      }
      await writeAudit(db, user, 'user.create', 'user', row.id, { email: row.email, role });
      if (role === 'empleado' && venueIds.length) {
        await writeAudit(db, user, 'employee.assign', 'user', row.id, { venues: venueIds });
      }
      return json({ user: userDto(row, { venueIds }) }, 201);
    }

    const userMatch = path.match(/^\/api\/users\/([0-9a-f-]{36})$/);
    if (userMatch) {
      const actor = requireUser(req);
      const target = await loadUserById(db, userMatch[1]);
      if (!target) throw new AppError('not_found', 404);
      const isSelf = target.id === actor.id;
      const admin = ADMIN_ROLES.includes(actor.role);
      const owner = actor.role === 'propietario';
      if (!isSelf) {
        if (!req.permissions.includes('users.write')) throw new AppError('forbidden', 403);
        if (target.role === 'admin_principal') throw new AppError('forbidden', 403);
        if (owner && target.role !== 'empleado') throw new AppError('forbidden', 403);
        if (owner && !(await ownerManagesEmployee(db, actor, target.id))) throw new AppError('forbidden', 403);
        if (actor.role === 'admin_operativo' && ADMIN_ROLES.includes(target.role)) throw new AppError('forbidden', 403);
      }
      if (method === 'GET') {
        const map = target.role === 'empleado' ? await employeeVenueMap(db, [target.id]) : new Map();
        const list = map.get(target.id) ?? [];
        return json({ user: userDto(target, { venueIds: list.map((v) => v.id), venueNames: list.map((v) => v.name) }) });
      }
      if (method !== 'PATCH') throw new AppError('method_not_allowed', 405);
      const body = await readJson(request);
      const patch = {};
      if (body.firstName !== undefined) patch.first_name = V.personName(body.firstName, 'firstName');
      if (body.lastName !== undefined) patch.last_name = V.personName(body.lastName, 'lastName');
      if (body.phone !== undefined) patch.phone = V.phone(body.phone);
      if (body.address !== undefined) patch.address = V.address(body.address);
      if (body.email !== undefined) patch.email = V.email(body.email);

      if (body.role !== undefined && body.role !== target.role) {
        if (!req.permissions.includes('users.roles') || !admin) throw new AppError('forbidden', 403);
        if (isSelf) throw new AppError('cannot_change_own_role', 409);
        if (target.role === 'admin_principal') throw new AppError('forbidden', 403);
        const newRole = V.role(body.role, ['admin_operativo', 'propietario', 'empleado', 'cliente']);
        patch.role = newRole;
      }
      if (body.active !== undefined) {
        const active = V.boolean(body.active);
        if (isSelf && !active) throw new AppError('cannot_disable_self', 409);
        if (target.role === 'admin_principal') throw new AppError('forbidden', 403);
        patch.active = active;
      }
      if (!isSelf && target.role === 'admin_principal') throw new AppError('forbidden', 403);
      if (Object.keys(patch).length === 0 && body.password === undefined && body.venueIds === undefined) {
        throw new AppError('invalid_input', 400);
      }
      const roleChange = patch.role && patch.role !== target.role;
      const statusChange = patch.active !== undefined && patch.active !== target.active;

      if (body.password !== undefined) {
        if (!isSelf && !req.permissions.includes('users.write')) throw new AppError('forbidden', 403);
        if (!isSelf && actor.role === 'admin_operativo' && ADMIN_ROLES.includes(target.role)) throw new AppError('forbidden', 403);
        const derived = await hashPassword(V.password(body.password));
        patch.password_salt = derived.salt;
        patch.password_hash = derived.hash;
        patch.password_iterations = derived.iterations;
        await revokeOtherSessions(db, target.id, null);
      }

      if (Object.keys(patch).length) {
        patch.updated_at = new Date().toISOString();
        const result = await db.from('users').update(patch).eq('id', target.id).select('*');
        if (result.error) {
          if (isUniqueViolation(result.error)) throw new AppError('email_taken', 409);
          throw new AppError('database_unavailable', 503);
        }
      }

      const nextRole = patch.role ?? target.role;
      if (body.venueIds !== undefined && nextRole !== 'empleado') {
        throw new AppError('invalid_input', 400, 'venueIds');
      }
      if (roleChange && nextRole !== 'empleado') {
        const result = await db.from('venue_employees').delete().eq('employee_id', target.id);
        if (result.error) throw new AppError('database_unavailable', 503);
      }
      if (body.venueIds !== undefined && nextRole === 'empleado') {
        const ids = V.emailList(body.venueIds);
        await employeeAssignmentsAllowed(db, actor, target.id, ids);
        await setEmployeeVenues(db, target.id, ids);
        await writeAudit(db, actor, 'employee.assign', 'user', target.id, { venues: ids });
      }
      const updated = await loadUserById(db, target.id);
      if (roleChange) await writeAudit(db, actor, 'user.role_change', 'user', target.id, { from: target.role, to: patch.role });
      if (statusChange) await writeAudit(db, actor, 'user.status_change', 'user', target.id, { active: patch.active });
      if (body.password !== undefined) await writeAudit(db, actor, 'user.password_reset', 'user', target.id, {});
      await writeAudit(db, actor, 'user.update', 'user', target.id, { fields: Object.keys(patch).filter((k) => !k.startsWith('password_') && k !== 'updated_at') });
      const map = updated.role === 'empleado' ? await employeeVenueMap(db, [updated.id]) : new Map();
      const list = map.get(updated.id) ?? [];
      return json({ user: userDto(updated, { venueIds: list.map((v) => v.id), venueNames: list.map((v) => v.name) }) });
    }

    if (path === '/api/employees' && method === 'GET') {
      const user = requireRole(req, ['admin_principal', 'admin_operativo', 'propietario']);
      const scopeIds = await scopedVenueIds(db, user);
      let employees;
      if (user.role === 'propietario') {
        const links = scopeIds.length
          ? rows(await db.from('venue_employees').select('employee_id').in('venue_id', scopeIds))
          : [];
        const ids = [...new Set(links.map((l) => l.employee_id))];
        employees = ids.length ? rows(await db.from('users').select('*').in('id', ids)) : [];
      } else {
        employees = rows(await db.from('users').select('*').eq('role', 'empleado').limit(500));
      }
      const map = await employeeVenueMap(db, employees.map((e) => e.id));
      return json({
        items: employees.map((row) => {
          const list = map.get(row.id) ?? [];
          return userDto(row, { venueIds: list.map((v) => v.id), venueNames: list.map((v) => v.name) });
        }),
        venues: scopeIds === null
          ? await hydrateVenues(db, rows(await db.from('venues').select('*').limit(300)))
          : await hydrateVenues(db, scopeIds.length ? rows(await db.from('venues').select('*').in('id', scopeIds)) : []),
      });
    }

    const employeeMatch = path.match(/^\/api\/employees\/([0-9a-f-]{36})\/venues$/);
    if (employeeMatch && method === 'PUT') {
      const user = requireRole(req, ['admin_principal', 'admin_operativo', 'propietario']);
      const target = await loadUserById(db, employeeMatch[1]);
      if (!target || target.role !== 'empleado') throw new AppError('not_found', 404);
      if (user.role === 'propietario' && !(await ownerManagesEmployee(db, user, target.id))) {
        throw new AppError('forbidden', 403);
      }
      const body = await readJson(request);
      const ids = V.emailList(body?.venueIds);
      await employeeAssignmentsAllowed(db, user, target.id, ids);
      await setEmployeeVenues(db, target.id, ids);
      await writeAudit(db, user, 'employee.assign', 'user', target.id, { venues: ids });
      const map = await employeeVenueMap(db, [target.id]);
      const list = map.get(target.id) ?? [];
      return json({ user: userDto(target, { venueIds: list.map((v) => v.id), venueNames: list.map((v) => v.name) }) });
    }

    // -------- venues (management)
    if (path === '/api/venues' && method === 'GET') {
      const user = requireStaff(req);
      if (!req.permissions.includes('venues.read')) throw new AppError('forbidden', 403);
      const scopeIds = await scopedVenueIds(db, user);
      let venueRows;
      if (scopeIds === null) venueRows = rows(await db.from('venues').select('*').limit(500));
      else if (!scopeIds.length) venueRows = [];
      else venueRows = rows(await db.from('venues').select('*').in('id', scopeIds));
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const type = url.searchParams.get('type') ?? '';
      const activeFilter = url.searchParams.get('active');
      venueRows = venueRows
        .filter((v) => (q ? [v.name, v.neighborhood, v.address].some((x) => String(x).toLowerCase().includes(q)) : true))
        .filter((v) => (type ? v.type === type : true))
        .filter((v) => (activeFilter === 'true' ? v.active : activeFilter === 'false' ? !v.active : true));
      const hydrated = await hydrateVenues(db, venueRows);
      const ids = venueRows.map((v) => v.id);
      const bookings = ids.length
        ? rows(await db.from('bookings').select('id,venue_id,booking_date,status').in('venue_id', ids).limit(3000))
        : [];
      const today = todayBogota();
      return json({
        items: hydrated.map((venue) => ({
          ...venue,
          stats: {
            bookings: bookings.filter((b) => b.venue_id === venue.id).length,
            today: bookings.filter((b) => b.venue_id === venue.id && b.booking_date === today && ['pendiente', 'confirmada'].includes(b.status)).length,
          },
        })),
        types: Object.keys(VENUE_TYPE_LABELS).map((code) => ({ code, label: venueTypeLabel(code) })),
      });
    }

    if (path === '/api/venues' && method === 'POST') {
      const user = requireRole(req, ['admin_principal', 'admin_operativo', 'propietario']);
      if (!req.permissions.includes('venues.write')) throw new AppError('forbidden', 403);
      const body = await readJson(request);
      const input = parseVenueInput(body);
      let ownerId = user.id;
      if (ADMIN_ROLES.includes(user.role)) {
        ownerId = V.uuid(body?.ownerId ?? '');
        const owner = await loadUserById(db, ownerId);
        if (!owner || owner.role !== 'propietario' || !owner.active) throw new AppError('invalid_owner', 400);
      }
      const row = venueRowFromInput(input, ownerId);
      const created = {
        id: crypto.randomUUID(),
        owner_id: row.owner_id,
        name: row.name,
        description: row.description,
        type: row.type,
        address: row.address,
        neighborhood: row.neighborhood,
        price_per_hour: row.price_per_hour,
        capacity: row.capacity,
        open_time: row.open_time,
        close_time: row.close_time,
        open_days: row.open_days,
        photo_url: '',
        active: true,
        created_at: new Date().toISOString(),
        updated_at: row.updated_at,
      };
      const result = await db.from('venues').insert(created).select('*');
      if (result.error) throw new AppError('database_unavailable', 503);
      await writeAudit(db, user, 'venue.create', 'venue', created.id, { name: created.name, price: created.price_per_hour });
      const dto = await venueDto(db, created, await loadUserById(db, created.owner_id));
      return json({ venue: dto }, 201);
    }

    const venueMatch = path.match(/^\/api\/venues\/([0-9a-f-]{36})$/);
    if (venueMatch) {
      const user = requireStaff(req);
      const venue = await loadVenueById(db, venueMatch[1]);
      if (!venue) throw new AppError('not_found', 404);
      await assertVenueAccess(db, user, venue);
      if (method === 'GET') {
        const owner = await loadUserById(db, venue.owner_id);
        const dto = await venueDto(db, venue, owner);
        const bookings = rows(
          await db.from('bookings').select('*').eq('venue_id', venue.id).order('booking_date', { ascending: false }).limit(100),
        );
        return json({ venue: { ...dto, recentBookings: await hydrateBookings(db, bookings, { includePayments: user.role !== 'empleado' }) } });
      }
      if (method !== 'PATCH') throw new AppError('method_not_allowed', 405);
      if (!req.permissions.includes('venues.write')) throw new AppError('forbidden', 403);
      if (user.role === 'empleado') throw new AppError('forbidden', 403);
      const body = await readJson(request);
      const input = parseVenueInput(body, true);
      let ownerId = venue.owner_id;
      if (body.ownerId !== undefined) {
        if (!ADMIN_ROLES.includes(user.role)) throw new AppError('forbidden', 403);
        const owner = await loadUserById(db, V.uuid(body.ownerId));
        if (!owner || owner.role !== 'propietario' || !owner.active) throw new AppError('invalid_owner', 400);
        ownerId = owner.id;
      }
      if (body.active !== undefined) input.active = V.boolean(body.active);
      const row = venueRowFromInput(input, ownerId, venue);
      if (input.active !== undefined) row.active = input.active;
      const result = await db.from('venues').update(row).eq('id', venue.id).select('*');
      if (result.error) throw new AppError('database_unavailable', 503);
      if (input.active !== undefined && input.active !== venue.active) {
        await writeAudit(db, user, 'venue.status_change', 'venue', venue.id, { active: input.active });
      }
      await writeAudit(db, user, 'venue.update', 'venue', venue.id, { fields: Object.keys(body) });
      const updated = rows(result)[0];
      return json({ venue: await venueDto(db, updated, await loadUserById(db, updated.owner_id)) });
    }

    const venuePhotosMatch = path.match(/^\/api\/venues\/([0-9a-f-]{36})\/photos$/);
    if (venuePhotosMatch && method === 'POST') {
      const user = requireStaff(req);
      if (user.role === 'empleado' || !req.permissions.includes('venues.write')) throw new AppError('forbidden', 403);
      const venue = await loadVenueById(db, venuePhotosMatch[1]);
      if (!venue) throw new AppError('not_found', 404);
      await assertVenueAccess(db, user, venue);
      const existing = rows(await db.from('venue_photos').select('id,url,sort_order').eq('venue_id', venue.id));
      if (existing.length >= 6) throw new AppError('photo_limit', 409);
      const image = await readImage(request);
      const key = `venues/${venue.id}/${crypto.randomUUID()}.${image.extension}`;
      try {
        await storage.upload(key, image.bytes, { contentType: image.contentType, upsert: false });
      } catch {
        throw new AppError('storage_unavailable', 503);
      }
      const photoId = crypto.randomUUID();
      const inserted = await db.from('venue_photos').insert({
        id: photoId,
        venue_id: venue.id,
        url: `store:${key}`,
        sort_order: existing.length,
        created_at: new Date().toISOString(),
      });
      if (inserted.error) {
        await storage.remove([key]).catch(() => {});
        throw new AppError('database_unavailable', 503);
      }
      if (!venue.photo_url) {
        await db.from('venues').update({ photo_url: `store:${key}`, updated_at: new Date().toISOString() }).eq('id', venue.id);
      }
      await writeAudit(db, user, 'venue.photo_add', 'venue', venue.id, { photoId });
      const updated = await loadVenueById(db, venue.id);
      return json({ venue: await venueDto(db, updated, await loadUserById(db, updated.owner_id)) }, 201);
    }

    const photoDeleteMatch = path.match(/^\/api\/venues\/([0-9a-f-]{36})\/photos\/([0-9a-f-]{36})$/);
    if (photoDeleteMatch && method === 'DELETE') {
      const user = requireStaff(req);
      if (user.role === 'empleado' || !req.permissions.includes('venues.write')) throw new AppError('forbidden', 403);
      const venue = await loadVenueById(db, photoDeleteMatch[1]);
      if (!venue) throw new AppError('not_found', 404);
      await assertVenueAccess(db, user, venue);
      const photo = rows(
        await db.from('venue_photos').select('id,url').eq('id', photoDeleteMatch[2]).eq('venue_id', venue.id).limit(1),
      )[0];
      if (!photo) throw new AppError('not_found', 404);
      const result = await db.from('venue_photos').delete().eq('id', photo.id);
      if (result.error) throw new AppError('database_unavailable', 503);
      if (photo.url.startsWith('store:')) await storage.remove([photo.url.slice(6)]).catch(() => {});
      const remaining = rows(
        await db.from('venue_photos').select('id,url,sort_order').eq('venue_id', venue.id).order('sort_order', { ascending: true }),
      );
      const cover = remaining[0]?.url ?? '';
      await db.from('venues').update({ photo_url: cover, updated_at: new Date().toISOString() }).eq('id', venue.id);
      await writeAudit(db, user, 'venue.photo_remove', 'venue', venue.id, { photoId: photo.id });
      const updated = await loadVenueById(db, venue.id);
      return json({ venue: await venueDto(db, updated, await loadUserById(db, updated.owner_id)) });
    }

    // -------- bookings
    if (path === '/api/bookings' && method === 'GET') {
      const user = requireUser(req);
      if (!STAFF_ROLES.includes(user.role) && user.role !== 'cliente') throw new AppError('forbidden', 403);
      const status = url.searchParams.get('status') ?? '';
      if (status) V.bookingStatus(status);
      const scopeIds = user.role === 'cliente' ? null : await scopedVenueIds(db, user);
      let list;
      if (user.role === 'cliente') {
        list = rows(await db.from('bookings').select('*').eq('client_id', user.id).order('booking_date', { ascending: false }).limit(300));
      } else if (scopeIds === null) {
        list = rows(await db.from('bookings').select('*').order('booking_date', { ascending: false }).limit(500));
      } else if (!scopeIds.length) {
        list = [];
      } else {
        list = rows(await db.from('bookings').select('*').in('venue_id', scopeIds).order('booking_date', { ascending: false }).limit(500));
      }
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      const venueFilter = url.searchParams.get('venueId') ?? '';
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      if (from) V.dateText(from);
      if (to) V.dateText(to);
      if (venueFilter) V.uuid(venueFilter);
      if (status) list = list.filter((b) => b.status === status);
      if (from) list = list.filter((b) => b.booking_date >= from);
      if (to) list = list.filter((b) => b.booking_date <= to);
      if (venueFilter) list = list.filter((b) => b.venue_id === venueFilter);
      const hydrated = await hydrateBookings(db, list, { includePayments: user.role !== 'empleado' });
      const filtered = q
        ? hydrated.filter((b) => [b.code, b.venue?.name, b.client?.name, b.client?.email].some((v) => String(v ?? '').toLowerCase().includes(q)))
        : hydrated;
      return json({ items: filtered.slice(0, limitOf(url, 300, 500)) });
    }

    if (path === '/api/bookings' && method === 'POST') {
      const user = requireRole(req, ['cliente']);
      const body = await readJson(request);
      const venueId = V.uuid(body?.venueId);
      const date = V.dateText(body?.date);
      const startTime = V.slotHour(body?.startTime);
      const notes = body?.notes === undefined ? '' : V.text(body.notes, { min: 0, max: 300, field: 'notes' });
      const venue = await loadVenueById(db, venueId);
      if (!venue || !venue.active) throw new AppError('venue_unavailable', 409);
      const settings = await getSettings(db);
      const today = todayBogota();
      if (date < today || date > addDays(today, settings.bookingDaysAhead)) throw new AppError('date_out_of_range', 409);
      if (!isVenueOpenOn(venue, date)) throw new AppError('venue_closed', 409);
      const slots = slotsForVenue(venue);
      if (!slots.includes(startTime)) throw new AppError('invalid_time', 400);
      if (slotInstant(date, startTime).getTime() <= Date.now()) throw new AppError('slot_in_past', 409);
      const now = new Date().toISOString();
      const row = {
        id: crypto.randomUUID(),
        code: bookingCode(),
        client_id: user.id,
        venue_id: venue.id,
        booking_date: date,
        start_time: startTime,
        end_time: slotEnd(startTime),
        price: venue.price_per_hour,
        status: 'pendiente',
        notes,
        slot_lock: 'lock',
        cancelled_by: null,
        cancel_reason: null,
        created_at: now,
        updated_at: now,
      };
      const result = await db.from('bookings').insert(row).select('*');
      if (result.error) {
        if (isUniqueViolation(result.error)) {
          const existing = rows(
            await db.from('bookings')
              .select('*')
              .eq('venue_id', venue.id)
              .eq('booking_date', date)
              .eq('start_time', startTime)
              .eq('status', 'pendiente')
              .limit(1),
          )[0];
          if (existing && existing.client_id === user.id) {
            const dto = (await hydrateBookings(db, [existing]))[0];
            return json({ booking: dto, duplicate: true }, 200);
          }
          throw new AppError('slot_taken', 409);
        }
        throw new AppError('database_unavailable', 503);
      }
      const created = rows(result)[0];
      await writeAudit(db, user, 'booking.create', 'booking', created.code, {
        venue: venue.name,
        date,
        startTime,
        price: created.price,
      });
      const hydrated = (await hydrateBookings(db, [created]))[0];
      return json({ booking: hydrated }, 201);
    }

    const bookingMatch = path.match(/^\/api\/bookings\/([0-9a-f-]{36})$/);
    if (bookingMatch && method === 'GET') {
      const user = requireUser(req);
      const booking = await loadBookingById(db, bookingMatch[1]);
      if (!booking) throw new AppError('not_found', 404);
      const scopeIds = user.role === 'cliente' ? null : await scopedVenueIds(db, user);
      if (!bookingInScope(booking, scopeIds, user)) throw new AppError('forbidden', 403);
      const hydrated = (await hydrateBookings(db, [booking], { includePayments: user.role !== 'empleado' }))[0];
      return json({ booking: hydrated });
    }

    const bookingActionMatch = path.match(/^\/api\/bookings\/([0-9a-f-]{36})\/(cancel|confirm|finalize)$/);
    if (bookingActionMatch && method === 'POST') {
      const user = requireUser(req);
      const booking = await loadBookingById(db, bookingActionMatch[1]);
      if (!booking) throw new AppError('not_found', 404);
      const action = bookingActionMatch[2];
      const venue = await loadVenueById(db, booking.venue_id);
      const scopeIds = user.role === 'cliente' ? null : await scopedVenueIds(db, user);

      if (action === 'cancel') {
        const own = booking.client_id === user.id;
        const staffAllowed = ['admin_principal', 'admin_operativo', 'propietario'].includes(user.role)
          && (scopeIds === null || scopeIds.includes(booking.venue_id));
        if (!own && !staffAllowed) throw new AppError('forbidden', 403);
        if (!['pendiente', 'confirmada'].includes(booking.status)) throw new AppError('booking_not_active', 409);
        if (bookingStart(booking).getTime() <= Date.now()) throw new AppError('booking_in_past', 409);
        if (own) {
          const settings = await getSettings(db);
          const limit = new Date(bookingStart(booking).getTime() - settings.cancellationHours * 3600 * 1000);
          if (Date.now() > limit.getTime()) throw new AppError('cancellation_window_closed', 409);
        }
        const body = await optionalJson(request);
        const reason = body?.reason ? V.text(body.reason, { min: 3, max: 200, field: 'reason' }) : 'Cancelación de la reserva';
        const result = await db.from('bookings').update({
          status: 'cancelada',
          slot_lock: null,
          cancelled_by: user.id,
          cancel_reason: reason,
          updated_at: new Date().toISOString(),
        }).eq('id', booking.id).select('*');
        if (result.error) throw new AppError('database_unavailable', 503);
        const approved = rows(
          await db.from('payments').select('*').eq('booking_id', booking.id).eq('status', 'aprobado'),
        );
        for (const payment of approved) {
          await db.from('payments').update({
            status: 'reembolsado',
            refunded_at: new Date().toISOString(),
            refund_reason: reason,
            updated_at: new Date().toISOString(),
          }).eq('id', payment.id);
          await writeAudit(db, user, 'payment.refund', 'payment', payment.reference, { amount: payment.amount, booking: booking.code, automatic: true });
        }
        await writeAudit(db, user, 'booking.cancel', 'booking', booking.code, { venue: venue?.name, reason });
        const hydrated = (await hydrateBookings(db, [rows(result)[0]], { includePayments: user.role !== 'empleado' }))[0];
        return json({ booking: hydrated });
      }

      if (action === 'confirm') {
        const allowed = STAFF_ROLES.includes(user.role)
          && req.permissions.includes('bookings.write')
          && (scopeIds === null || scopeIds.includes(booking.venue_id));
        if (!allowed) throw new AppError('forbidden', 403);
        if (booking.status !== 'pendiente') throw new AppError('booking_not_pending', 409);
        const result = await db.from('bookings').update({
          status: 'confirmada',
          updated_at: new Date().toISOString(),
        }).eq('id', booking.id).select('*');
        if (result.error) throw new AppError('database_unavailable', 503);
        await writeAudit(db, user, 'booking.confirm', 'booking', booking.code, { venue: venue?.name });
        return json({ booking: (await hydrateBookings(db, [rows(result)[0]], { includePayments: user.role !== 'empleado' }))[0] });
      }

      const allowed = STAFF_ROLES.includes(user.role)
        && req.permissions.includes('bookings.write')
        && (scopeIds === null || scopeIds.includes(booking.venue_id));
      if (!allowed) throw new AppError('forbidden', 403);
      if (booking.status !== 'confirmada') throw new AppError('booking_not_confirmed', 409);
      if (bookingStart(booking).getTime() > Date.now() && !['admin_principal', 'admin_operativo', 'propietario'].includes(user.role)) {
        throw new AppError('booking_not_started', 409);
      }
      const result = await db.from('bookings').update({
        status: 'finalizada',
        slot_lock: null,
        updated_at: new Date().toISOString(),
      }).eq('id', booking.id).select('*');
      if (result.error) throw new AppError('database_unavailable', 503);
      await writeAudit(db, user, 'booking.finalize', 'booking', booking.code, { venue: venue?.name });
      return json({ booking: (await hydrateBookings(db, [rows(result)[0]], { includePayments: user.role !== 'empleado' }))[0] });
    }

    // -------- payments
    const bookingPaymentMatch = path.match(/^\/api\/bookings\/([0-9a-f-]{36})\/payments$/);
    if (bookingPaymentMatch && method === 'POST') {
      const user = requireUser(req);
      const booking = await loadBookingById(db, bookingPaymentMatch[1]);
      if (!booking) throw new AppError('not_found', 404);
      if (booking.client_id !== user.id) throw new AppError('forbidden', 403);
      if (booking.status !== 'pendiente') throw new AppError('booking_not_pending', 409);
      const venue = await loadVenueById(db, booking.venue_id);
      if (!venue?.active) throw new AppError('venue_unavailable', 409);
      const existingApproved = rows(
        await db.from('payments').select('id,status').eq('booking_id', booking.id).eq('status', 'aprobado').limit(1),
      );
      if (existingApproved.length) throw new AppError('already_paid', 409);
      const body = await readJson(request);
      const method = V.paymentMethod(body?.method);
      const payerName = V.personName(body?.payerName, 'payerName');
      const payerPhone = V.phone(body?.payerPhone);
      const outcome = V.oneOf(body?.simulatedResult ?? 'aprobado', ['aprobado', 'rechazado'], 'invalid_input');
      let bank = '';
      let cardLast4 = '';
      if (method === 'pse') {
        bank = V.oneOf(body?.bank, BANKS, 'invalid_bank');
      }
      if (method === 'tarjeta') {
        const digits = String(body?.cardLast4 ?? '').replace(/\D/g, '');
        if (digits.length !== 4) throw new AppError('invalid_card', 400);
        cardLast4 = digits;
      }
      const now = new Date().toISOString();
      let reference = paymentReference();
      const paymentRow = {
        id: crypto.randomUUID(),
        booking_id: booking.id,
        reference,
        method,
        status: 'pendiente',
        amount: booking.price,
        payer_name: payerName,
        payer_phone: payerPhone,
        bank,
        card_last4: cardLast4,
        outcome,
        created_at: now,
        updated_at: now,
        processed_at: null,
        refunded_at: null,
        refund_reason: null,
      };
      let inserted = await db.from('payments').insert(paymentRow).select('*');
      if (inserted.error && isUniqueViolation(inserted.error)) {
        reference = paymentReference();
        paymentRow.reference = reference;
        inserted = await db.from('payments').insert(paymentRow).select('*');
      }
      if (inserted.error) throw new AppError('database_unavailable', 503);
      await db.from('payments').update({ status: 'procesando', updated_at: new Date().toISOString() }).eq('id', paymentRow.id);
      await sleep(250);
      const processedAt = new Date().toISOString();
      if (outcome === 'aprobado') {
        const confirmed = await db.from('bookings')
          .update({ status: 'confirmada', updated_at: processedAt })
          .eq('id', booking.id)
          .eq('status', 'pendiente')
          .select('id');
        if (confirmed.error || rows(confirmed).length === 0) {
          await db.from('payments').update({
            status: 'rechazado',
            processed_at: processedAt,
            updated_at: processedAt,
            refund_reason: 'La reserva ya no estaba pendiente',
          }).eq('id', paymentRow.id);
          throw new AppError('booking_not_pending', 409);
        }
        await db.from('payments').update({
          status: 'aprobado',
          processed_at: processedAt,
          updated_at: processedAt,
        }).eq('id', paymentRow.id);
        await writeAudit(db, user, 'payment.create', 'payment', reference, { method, amount: booking.price, booking: booking.code });
        await writeAudit(db, user, 'payment.approve', 'payment', reference, { amount: booking.price, booking: booking.code });
      } else {
        await db.from('payments').update({
          status: 'rechazado',
          processed_at: processedAt,
          updated_at: processedAt,
        }).eq('id', paymentRow.id);
        await writeAudit(db, user, 'payment.create', 'payment', reference, { method, amount: booking.price, booking: booking.code });
        await writeAudit(db, user, 'payment.reject', 'payment', reference, { amount: booking.price, booking: booking.code });
      }
      const payment = rows(
        await db.from('payments').select('*').eq('id', paymentRow.id).limit(1),
      )[0];
      const refreshed = await loadBookingById(db, booking.id);
      return json({
        payment: paymentDto(payment, refreshed, venue),
        booking: (await hydrateBookings(db, [refreshed]))[0],
      }, 201);
    }

    if (path === '/api/payments' && method === 'GET') {
      const user = requireUser(req);
      if (user.role !== 'cliente' && !req.permissions.includes('payments.read')) throw new AppError('forbidden', 403);
      const status = url.searchParams.get('status') ?? '';
      const method = url.searchParams.get('method') ?? '';
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      if (status && !['pendiente', 'procesando', 'aprobado', 'rechazado', 'reembolsado'].includes(status)) throw new AppError('invalid_status', 400);
      if (method) V.paymentMethod(method);
      if (from) V.dateText(from);
      if (to) V.dateText(to);
      const scopeIds = user.role === 'cliente' ? null : await scopedVenueIds(db, user);
      let bookings;
      if (user.role === 'cliente') {
        bookings = rows(await db.from('bookings').select('*').eq('client_id', user.id).limit(1000));
      } else if (scopeIds === null) {
        bookings = rows(await db.from('bookings').select('*').limit(3000));
      } else if (!scopeIds.length) {
        bookings = [];
      } else {
        bookings = rows(await db.from('bookings').select('*').in('venue_id', scopeIds).limit(3000));
      }
      const bookingIds = bookings.map((b) => b.id);
      let payments;
      if (!bookingIds.length) payments = [];
      else {
        payments = rows(await db.from('payments').select('*').in('booking_id', bookingIds).order('created_at', { ascending: false }).limit(1000));
      }
      if (user.role === 'empleado' && !req.permissions.includes('payments.read')) throw new AppError('forbidden', 403);
      if (status) payments = payments.filter((p) => p.status === status);
      if (method) payments = payments.filter((p) => p.method === method);
      if (from) payments = payments.filter((p) => bogotaDateOf(p.created_at) >= from);
      if (to) payments = payments.filter((p) => bogotaDateOf(p.created_at) <= to);
      const hydrated = await hydratePayments(db, payments);
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      const filtered = q
        ? hydrated.filter((p) => [p.reference, p.bookingCode, p.venueName, p.clientName].some((v) => String(v ?? '').toLowerCase().includes(q)))
        : hydrated;
      return json({ items: filtered.slice(0, limitOf(url, 300, 500)) });
    }

    const paymentMatch = path.match(/^\/api\/payments\/([0-9a-f-]{36})$/);
    if (paymentMatch && method === 'GET') {
      const user = requireUser(req);
      const payment = rows(await db.from('payments').select('*').eq('id', paymentMatch[1]).limit(1))[0];
      if (!payment) throw new AppError('not_found', 404);
      const booking = await loadBookingById(db, payment.booking_id);
      if (!booking) throw new AppError('not_found', 404);
      if (user.role !== 'cliente' && !req.permissions.includes('payments.read')) throw new AppError('forbidden', 403);
      const scopeIds = user.role === 'cliente' ? null : await scopedVenueIds(db, user);
      const allowed = booking.client_id === user.id
        || (scopeIds === null && STAFF_ROLES.includes(user.role))
        || (scopeIds && scopeIds.includes(booking.venue_id));
      if (!allowed) throw new AppError('forbidden', 403);
      const venue = await loadVenueById(db, booking.venue_id);
      return json({ payment: paymentDto(payment, booking, venue) });
    }

    const refundMatch = path.match(/^\/api\/payments\/([0-9a-f-]{36})\/refund$/);
    if (refundMatch && method === 'POST') {
      const user = requirePermission(req, 'payments.refund');
      const payment = rows(await db.from('payments').select('*').eq('id', refundMatch[1]).limit(1))[0];
      if (!payment) throw new AppError('not_found', 404);
      if (payment.status !== 'aprobado') throw new AppError('payment_not_refundable', 409);
      const body = await optionalJson(request);
      const reason = body?.reason ? V.text(body.reason, { min: 3, max: 200, field: 'reason' }) : 'Reembolso autorizado';
      const now = new Date().toISOString();
      const updated = await db.from('payments').update({
        status: 'reembolsado',
        refunded_at: now,
        refund_reason: reason,
        updated_at: now,
      }).eq('id', payment.id).select('*');
      if (updated.error) throw new AppError('database_unavailable', 503);
      const booking = await loadBookingById(db, payment.booking_id);
      if (booking && ['pendiente', 'confirmada'].includes(booking.status) && bookingStart(booking).getTime() > Date.now()) {
        await db.from('bookings').update({
          status: 'cancelada',
          slot_lock: null,
          cancelled_by: user.id,
          cancel_reason: reason,
          updated_at: now,
        }).eq('id', booking.id);
        await writeAudit(db, user, 'booking.cancel', 'booking', booking.code, { venue: booking.venue_id, reason, by: 'reembolso' });
      }
      await writeAudit(db, user, 'payment.refund', 'payment', payment.reference, { amount: payment.amount, reason });
      const venue = booking ? await loadVenueById(db, booking.venue_id) : null;
      return json({ payment: paymentDto(rows(updated)[0], booking, venue) });
    }

    // -------- reports
    if (path === '/api/reports' && method === 'GET') {
      const user = requirePermission(req, 'reports.read');
      if (!STAFF_ROLES.includes(user.role)) throw new AppError('forbidden', 403);
      const today = todayBogota();
      const from = url.searchParams.get('from') ? V.dateText(url.searchParams.get('from')) : addDays(today, -29);
      const to = url.searchParams.get('to') ? V.dateText(url.searchParams.get('to')) : today;
      if (from > to) throw new AppError('invalid_range', 400);
      const rangeDays = Math.round((Number(new Date(`${to}T00:00:00Z`)) - Number(new Date(`${from}T00:00:00Z`))) / 86400000);
      if (rangeDays > 366) throw new AppError('invalid_range', 400);
      const data = await reportData(req, from, to);
      const { bookingsRaw, paymentsInRange, venueMap, ...summary } = data;
      void bookingsRaw;
      void paymentsInRange;
      void venueMap;
      return json({ from, to, ...summary });
    }

    if (path === '/api/reports/export' && method === 'GET') {
      const user = requirePermission(req, 'reports.read');
      if (!STAFF_ROLES.includes(user.role)) throw new AppError('forbidden', 403);
      const today = todayBogota();
      const from = url.searchParams.get('from') ? V.dateText(url.searchParams.get('from')) : addDays(today, -29);
      const to = url.searchParams.get('to') ? V.dateText(url.searchParams.get('to')) : today;
      const kind = V.oneOf(url.searchParams.get('type') ?? 'bookings', ['bookings', 'payments'], 'invalid_input');
      const data = await reportData(req, from, to);
      const lines = [];
      if (kind === 'bookings') {
        lines.push(['Codigo', 'Fecha', 'Inicio', 'Fin', 'Escenario', 'Cliente', 'Correo', 'Estado', 'Valor'].join(','));
        for (const b of data.bookingsRaw) {
          const venue = data.venueMap.get(b.venue_id);
          const client = data.clientMap.get(b.client_id);
          const clientName = client ? `${client.first_name} ${client.last_name}` : 'Cliente eliminado';
          lines.push([
            b.code, b.booking_date, b.start_time, b.end_time, venue?.name ?? '', clientName, client?.email ?? '', b.status, b.price,
          ].map(csvCell).join(','));
        }
      } else {
        lines.push(['Referencia', 'Reserva', 'Escenario', 'Cliente', 'Metodo', 'Estado', 'Valor', 'Creado', 'Procesado'].join(','));
        for (const p of data.paymentsInRange) {
          const booking = data.bookingMap.get(p.booking_id);
          const venue = booking ? data.venueMap.get(booking.venue_id) : null;
          const client = booking ? data.clientMap.get(booking.client_id) : null;
          const clientName = client ? `${client.first_name} ${client.last_name}` : 'Cliente eliminado';
          lines.push([
            p.reference, p.booking_id, venue?.name ?? '', clientName, p.method, p.status, p.amount, p.created_at, p.processed_at ?? '',
          ].map(csvCell).join(','));
        }
      }
      const csv = `\uFEFF${lines.join('\r\n')}`;
      return new Response(csv, {
        status: 200,
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="playtime-${kind}-${from}-${to}.csv"`,
          'cache-control': 'private, no-store',
        },
      });
    }

    // -------- audit
    if (path === '/api/audit' && method === 'GET') {
      requirePermission(req, 'audit.read');
      const action = url.searchParams.get('action') ?? '';
      const entity = url.searchParams.get('entity') ?? '';
      const from = url.searchParams.get('from') ?? '';
      const to = url.searchParams.get('to') ?? '';
      const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
      let list = rows(await db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(400));
      if (action) list = list.filter((row) => row.action === action);
      if (entity) list = list.filter((row) => row.entity === entity);
      if (from) list = list.filter((row) => bogotaDateOf(row.created_at) >= from);
      if (to) list = list.filter((row) => bogotaDateOf(row.created_at) <= to);
      if (q) {
        list = list.filter((row) => [row.actor_name, row.action, row.entity, row.entity_id, JSON.stringify(row.details)]
          .some((value) => String(value).toLowerCase().includes(q)));
      }
      return json({
        items: list.map((row) => ({
          id: row.id,
          actorName: row.actor_name,
          actorRole: row.actor_role,
          action: row.action,
          actionLabel: AUDIT_LABELS[row.action] ?? row.action,
          entity: row.entity,
          entityId: row.entity_id,
          details: row.details,
          createdAt: row.created_at,
        })),
        actions: Object.entries(AUDIT_LABELS).map(([code, label]) => ({ code, label })),
      });
    }

    // -------- permissions
    if (path === '/api/permissions' && method === 'GET') {
      requireRole(req, ['admin_principal']);
      const overrides = rows(
        await db.from('role_permissions').select('role,permission_code,allowed').eq('role', 'admin_operativo'),
      );
      const allowed = new Set(
        overrides.length
          ? overrides.filter((row) => row.allowed).map((row) => row.permission_code)
          : OPERATIONAL_DEFAULTS,
      );
      return json({
        permissions: PERMISSION_CATALOG.map(([code, label, category, description]) => ({
          code,
          label,
          category,
          description,
          allowed: allowed.has(code),
          delegable: DELEGABLE_PERMISSIONS.includes(code),
        })),
      });
    }

    if (path === '/api/permissions' && method === 'PATCH') {
      const actor = requireRole(req, ['admin_principal']);
      const body = await readJson(request);
      if (!Array.isArray(body?.permissions) || body.permissions.length > 40) throw new AppError('invalid_input', 400);
      const updates = [];
      for (const item of body.permissions) {
        const code = V.oneOf(item?.code, ALL_PERMISSIONS, 'invalid_permission');
        if (!DELEGABLE_PERMISSIONS.includes(code)) throw new AppError('invalid_permission', 400);
        updates.push({ code, allowed: V.boolean(item.allowed) });
      }
      const current = rows(
        await db.from('role_permissions').select('role,permission_code,allowed').eq('role', 'admin_operativo'),
      );
      const currentMap = new Map(current.map((row) => [row.permission_code, row]));
      for (const update of updates) {
        if (currentMap.has(update.code)) {
          const result = await db.from('role_permissions')
            .update({ allowed: update.allowed })
            .eq('role', 'admin_operativo')
            .eq('permission_code', update.code);
          if (result.error) throw new AppError('database_unavailable', 503);
        } else {
          const result = await db.from('role_permissions').insert({
            role: 'admin_operativo',
            permission_code: update.code,
            allowed: update.allowed,
          });
          if (result.error && !isUniqueViolation(result.error)) throw new AppError('database_unavailable', 503);
        }
      }
      await writeAudit(db, actor, 'permission.update', 'role', 'admin_operativo', { changes: updates });
      const permissions = await permissionsForRole(db, 'admin_principal');
      return json({ ok: true, permissions });
    }

    // -------- settings
    if (path === '/api/settings' && method === 'GET') {
      requirePermission(req, 'settings.read');
      const settings = await getSettings(db);
      const flags = await settingsFlags(db);
      return json({ settings, demoSeeded: flags.demoSeeded });
    }

    if (path === '/api/settings' && method === 'PATCH') {
      const actor = requirePermission(req, 'settings.write');
      const body = await readJson(request);
      const patch = {};
      if (body.cancellationHours !== undefined) patch.cancellationHours = V.integer(body.cancellationHours, { min: 0, max: 168, field: 'cancellationHours' });
      if (body.bookingDaysAhead !== undefined) patch.bookingDaysAhead = V.integer(body.bookingDaysAhead, { min: 1, max: 90, field: 'bookingDaysAhead' });
      if (body.supportEmail !== undefined) patch.supportEmail = V.email(body.supportEmail);
      if (body.supportPhone !== undefined) patch.supportPhone = V.phone(body.supportPhone);
      if (body.siteNotice !== undefined) patch.siteNotice = V.text(body.siteNotice, { min: 0, max: 240, field: 'siteNotice' });
      if (!Object.keys(patch).length) throw new AppError('invalid_input', 400);
      const settingRows = settingsPatchRows(patch);
      const existing = rows(await db.from('settings').select('key').limit(200));
      const keys = new Set(existing.map((row) => row.key));
      for (const row of settingRows) {
        if (keys.has(row.key)) {
          const result = await db.from('settings').update({ value: row.value, updated_at: row.updated_at }).eq('key', row.key);
          if (result.error) throw new AppError('database_unavailable', 503);
        } else {
          const result = await db.from('settings').insert(row);
          if (result.error && !isUniqueViolation(result.error)) throw new AppError('database_unavailable', 503);
        }
      }
      await writeAudit(db, actor, 'settings.update', 'settings', 'general', patch);
      const settings = await getSettings(db);
      const flags = await settingsFlags(db);
      return json({ settings, demoSeeded: flags.demoSeeded });
    }

    throw new AppError('not_found', 404);
  }

  return async function handle(ctx) {
    const request = ctx.request;
    try {
      const path = applicationPath(request);
      requireClientHeader(request);
      const session = await loadSessionUser(db, request);
      const req = {
        db,
        storage,
        request,
        path,
        method: request.method,
        user: session.user,
        permissions: session.permissions,
        session: session.session,
      };
      return await route(req);
    } catch (error) {
      if (error instanceof AppError) {
        if (error.details) return json({ error: error.code, field: error.details }, error.status);
        return errorJson(error.code, error.status);
      }
      if (error?.name === 'UserContextError') {
        return errorJson(error.code ?? 'invalid_user_context', error.status ?? 403);
      }
      console.error('[playtime] unhandled', error);
      return errorJson('service_unavailable', 503);
    }
  };
}
