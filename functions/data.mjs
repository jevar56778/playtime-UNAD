// Carga de agregados y DTOs. Toda autorización de alcance pasa por aquí.
import { AppError, rows } from './http.mjs';
import {
  BOOKING_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  ROLE_LABELS,
  VENUE_TYPE_LABELS,
  resolveMediaUrl,
  settingsFromRows,
  money,
} from './domain.mjs';

export async function getSettings(db) {
  const result = await db.from('settings').select('key,value').limit(200);
  return settingsFromRows(rows(result));
}

export async function settingsFlags(db) {
  const list = rows(await db.from('settings').select('key,value').limit(200));
  const map = new Map(list.map((row) => [row.key, row.value]));
  return { demoSeeded: map.get('demo_seeded') === '1' };
}

export async function isInitialized(db) {
  const users = rows(await db.from('users').select('id').limit(1));
  return users.length > 0;
}

export function userSummary(row) {
  return {
    id: row.id,
    name: `${row.first_name} ${row.last_name}`.trim(),
    email: row.email,
    phone: row.phone,
    role: row.role,
    roleLabel: ROLE_LABELS[row.role] ?? row.role,
    photoUrl: resolveMediaUrl(row.photo_url),
  };
}

export function userDto(row, extras = {}) {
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
    ...extras,
  };
}

export async function venueAccess(db, user, venue) {
  if (!venue) return false;
  if (user.role === 'admin_principal' || user.role === 'admin_operativo') return true;
  if (user.role === 'propietario') return venue.owner_id === user.id;
  if (user.role === 'empleado') {
    const found = rows(
      await db.from('venue_employees')
        .select('venue_id')
        .eq('venue_id', venue.id)
        .eq('employee_id', user.id)
        .limit(1),
    );
    return found.length === 1;
  }
  return false;
}

export async function scopedVenueIds(db, user) {
  if (['admin_principal', 'admin_operativo'].includes(user.role)) return null;
  if (user.role === 'propietario') {
    const list = rows(await db.from('venues').select('id').eq('owner_id', user.id));
    return list.map((row) => row.id);
  }
  if (user.role === 'empleado') {
    const list = rows(await db.from('venue_employees').select('venue_id').eq('employee_id', user.id));
    return [...new Set(list.map((row) => row.venue_id))];
  }
  return [];
}

export async function employeeVenueMap(db, employeeIds) {
  const map = new Map(employeeIds.map((id) => [id, []]));
  if (!employeeIds.length) return map;
  const links = rows(
    await db.from('venue_employees').select('venue_id,employee_id').in('employee_id', employeeIds),
  );
  const venueIds = [...new Set(links.map((row) => row.venue_id))];
  const venues = venueIds.length
    ? rows(await db.from('venues').select('id,name').in('id', venueIds))
    : [];
  const names = new Map(venues.map((row) => [row.id, row.name]));
  for (const link of links) {
    map.get(link.employee_id)?.push({ id: link.venue_id, name: names.get(link.venue_id) ?? '' });
  }
  return map;
}

export function venueTypeLabel(type) {
  return VENUE_TYPE_LABELS[type] ?? type;
}

export async function venueDto(db, row, ownerRow, options = {}) {
  const photos = rows(
    await db.from('venue_photos')
      .select('id,venue_id,url,sort_order,created_at')
      .eq('venue_id', row.id)
      .order('sort_order', { ascending: true }),
  ).map((photo) => ({ id: photo.id, url: resolveMediaUrl(photo.url) }));
  const displayPhotos = photos.length
    ? photos
    : row.photo_url
      ? [{ id: 'cover', url: resolveMediaUrl(row.photo_url) }]
      : [];
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    type: row.type,
    typeLabel: venueTypeLabel(row.type),
    address: row.address,
    neighborhood: row.neighborhood,
    city: 'Pitalito',
    pricePerHour: row.price_per_hour,
    priceLabel: money(row.price_per_hour),
    capacity: row.capacity,
    openTime: row.open_time,
    closeTime: row.close_time,
    openDays: String(row.open_days).split(',').filter(Boolean).map(Number),
    photoUrl: displayPhotos[0]?.url ?? '',
    photos: displayPhotos,
    active: row.active === true,
    owner: ownerRow
      ? { id: ownerRow.id, name: `${ownerRow.first_name} ${ownerRow.last_name}`.trim(), email: ownerRow.email, phone: ownerRow.phone }
      : null,
    ownerId: row.owner_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...options,
  };
}

export async function hydrateVenues(db, venueRows) {
  if (!venueRows.length) return [];
  const ownerIds = [...new Set(venueRows.map((row) => row.owner_id))];
  const owners = ownerIds.length
    ? rows(await db.from('users').select('id,first_name,last_name,email,phone').in('id', ownerIds))
    : [];
  const ownersById = new Map(owners.map((row) => [row.id, row]));
  const out = [];
  for (const row of venueRows) {
    out.push(await venueDto(db, row, ownersById.get(row.owner_id)));
  }
  return out;
}

export async function listVenues(db, venueIds) {
  if (venueIds !== null && venueIds !== undefined) {
    if (!venueIds.length) return [];
    return rows(await db.from('venues').select('*').in('id', venueIds));
  }
  return rows(await db.from('venues').select('*'));
}

export function bookingStatusLabel(status) {
  return BOOKING_STATUS_LABELS[status] ?? status;
}

export function paymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] ?? status;
}

export async function hydrateBookings(db, bookingRows, options = {}) {
  if (!bookingRows.length) return [];
  const optionsAny = /** @type {any} */ (options);
  const includePayments = optionsAny.includePayments !== false;
  const extras = { ...optionsAny };
  delete extras.includePayments;
  const venueIds = [...new Set(bookingRows.map((row) => row.venue_id))];
  const clientIds = [...new Set(bookingRows.map((row) => row.client_id))];
  const bookingIds = bookingRows.map((row) => row.id);
  const [venues, clients, payments] = await Promise.all([
    venueIds.length ? db.from('venues').select('id,name,type,address,neighborhood,photo_url,owner_id').in('id', venueIds) : { data: [] },
    clientIds.length ? db.from('users').select('id,first_name,last_name,email,phone').in('id', clientIds) : { data: [] },
    includePayments && bookingIds.length ? db.from('payments').select('*').in('booking_id', bookingIds).order('created_at', { ascending: false }) : { data: [] },
  ]);
  const venuesById = new Map(rows(venues).map((row) => [row.id, row]));
  const clientsById = new Map(rows(clients).map((row) => [row.id, row]));
  const paymentsByBooking = new Map();
  if (includePayments) {
    for (const payment of rows(payments)) {
      const list = paymentsByBooking.get(payment.booking_id) ?? [];
      list.push(payment);
      paymentsByBooking.set(payment.booking_id, list);
    }
  }
  return bookingRows.map((row) => {
    const venue = venuesById.get(row.venue_id);
    const client = clientsById.get(row.client_id);
    const paymentList = paymentsByBooking.get(row.id) ?? [];
    const latest = paymentList[0] ?? null;
    return {
      id: row.id,
      code: row.code,
      clientId: row.client_id,
      client: client
        ? { id: client.id, name: `${client.first_name} ${client.last_name}`.trim(), email: client.email, phone: client.phone }
        : null,
      venueId: row.venue_id,
      venue: venue
        ? {
            id: venue.id,
            name: venue.name,
            type: venue.type,
            typeLabel: venueTypeLabel(venue.type),
            address: venue.address,
            neighborhood: venue.neighborhood,
            photoUrl: resolveMediaUrl(venue.photo_url),
          }
        : null,
      date: row.booking_date,
      startTime: row.start_time,
      endTime: row.end_time,
      price: row.price,
      priceLabel: money(row.price),
      status: row.status,
      statusLabel: bookingStatusLabel(row.status),
      notes: row.notes,
      cancelReason: row.cancel_reason,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      payments: paymentList.map((payment) => paymentDto(payment, row, venue)),
      latestPayment: includePayments && latest ? paymentDto(latest, row, venue) : null,
      ...extras,
    };
  });
}

export function paymentDto(payment, booking, venue) {
  return {
    id: payment.id,
    bookingId: payment.booking_id,
    bookingCode: booking?.code ?? '',
    bookingDate: booking?.booking_date ?? '',
    startTime: booking?.start_time ?? '',
    endTime: booking?.end_time ?? '',
    venueName: venue?.name ?? '',
    reference: payment.reference,
    method: payment.method,
    methodLabel: PAYMENT_METHOD_LABELS[payment.method] ?? payment.method,
    status: payment.status,
    statusLabel: paymentStatusLabel(payment.status),
    amount: payment.amount,
    amountLabel: money(payment.amount),
    payerName: payment.payer_name,
    payerPhone: payment.payer_phone,
    bank: payment.bank,
    cardLast4: payment.card_last4,
    outcome: payment.outcome,
    createdAt: payment.created_at,
    updatedAt: payment.updated_at,
    processedAt: payment.processed_at,
    refundedAt: payment.refunded_at,
    refundReason: payment.refund_reason,
  };
}

export async function hydratePayments(db, paymentRows) {
  if (!paymentRows.length) return [];
  const bookingIds = [...new Set(paymentRows.map((row) => row.booking_id))];
  const bookings = bookingIds.length
    ? rows(await db.from('bookings').select('*').in('id', bookingIds))
    : [];
  const bookingMap = new Map(bookings.map((row) => [row.id, row]));
  const venueIds = [...new Set(bookings.map((row) => row.venue_id))];
  const clientIds = [...new Set(bookings.map((row) => row.client_id))];
  const [venues, clients] = await Promise.all([
    venueIds.length ? db.from('venues').select('id,name,owner_id').in('id', venueIds) : { data: [] },
    clientIds.length ? db.from('users').select('id,first_name,last_name,email').in('id', clientIds) : { data: [] },
  ]);
  const venuesById = new Map(rows(venues).map((row) => [row.id, row]));
  const clientsById = new Map(rows(clients).map((row) => [row.id, row]));
  return paymentRows.map((payment) => {
    const booking = bookingMap.get(payment.booking_id);
    const venue = booking ? venuesById.get(booking.venue_id) : null;
    const client = booking ? clientsById.get(booking.client_id) : null;
    return {
      ...paymentDto(payment, booking, venue),
      clientName: client ? `${client.first_name} ${client.last_name}`.trim() : '',
      clientEmail: client?.email ?? '',
      venueId: venue?.id ?? '',
    };
  });
}

export async function loadBookingById(db, id) {
  const found = rows(await db.from('bookings').select('*').eq('id', id).limit(1));
  return found[0] ?? null;
}

export async function loadVenueById(db, id) {
  const found = rows(await db.from('venues').select('*').eq('id', id).limit(1));
  return found[0] ?? null;
}

export async function loadUserById(db, id) {
  const found = rows(await db.from('users').select('*').eq('id', id).limit(1));
  return found[0] ?? null;
}

export async function loadUserByEmail(db, email) {
  const found = rows(await db.from('users').select('*').eq('email', email).limit(1));
  return found[0] ?? null;
}

export async function assertVenueAccess(db, user, venue) {
  if (!(await venueAccess(db, user, venue))) throw new AppError('forbidden', 403);
  return venue;
}

export function bookingInScope(booking, venueIds, user) {
  if (['admin_principal', 'admin_operativo'].includes(user.role)) return true;
  if (user.role === 'cliente') return booking.client_id === user.id;
  if (user.role === 'propietario' || user.role === 'empleado') {
    return venueIds ? venueIds.includes(booking.venue_id) : false;
  }
  return false;
}
