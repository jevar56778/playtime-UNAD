// Datos de referencia y datos de demostración de PLAYTIME.
import { PERMISSION_CATALOG, OPERATIONAL_DEFAULTS } from './permissions.mjs';
import { DEFAULT_SETTINGS, settingRow, slotEnd, addDays, todayBogota } from './domain.mjs';
import { writeAudit } from './audit.mjs';

export const DEMO_PASSWORD = 'Playtime2026';

export const IDS = {
  carla: '10000000-0000-4000-8000-000000000001',
  andres: '10000000-0000-4000-8000-000000000002',
  julian: '10000000-0000-4000-8000-000000000003',
  luisa: '10000000-0000-4000-8000-000000000004',
  maria: '10000000-0000-4000-8000-000000000005',
  diego: '10000000-0000-4000-8000-000000000006',
  valentina: '10000000-0000-4000-8000-000000000007',
  sofia: '10000000-0000-4000-8000-000000000008',
  v1: '20000000-0000-4000-8000-000000000001',
  v2: '20000000-0000-4000-8000-000000000002',
  v3: '20000000-0000-4000-8000-000000000003',
  v4: '20000000-0000-4000-8000-000000000004',
  v5: '20000000-0000-4000-8000-000000000005',
  v6: '20000000-0000-4000-8000-000000000006',
};

export const DEMO_ACCOUNTS = [
  { email: 'carla@playtime.co', role: 'propietario', name: 'Carla Rojas', detail: '2 escenarios en La Esperanza y El Jardín' },
  { email: 'andres@playtime.co', role: 'propietario', name: 'Andrés Muñoz', detail: 'Coliseo y canchas en San Antonio' },
  { email: 'julian@playtime.co', role: 'empleado', name: 'Julián Ortiz', detail: 'Operación de canchas de Carla' },
  { email: 'luisa@playtime.co', role: 'empleado', name: 'Luisa Peña', detail: 'Operación de escenarios de Andrés' },
  { email: 'maria@playtime.co', role: 'cliente', name: 'María López', detail: 'Cliente con historial de reservas' },
  { email: 'diego@playtime.co', role: 'cliente', name: 'Diego Ramírez', detail: 'Cliente con reservas activas' },
  { email: 'sofia@playtime.co', role: 'admin_operativo', name: 'Sofía Cárdenas', detail: 'Administración operativa con permisos delegados' },
];

const DEMO_USERS = [
  {
    id: IDS.carla, email: 'carla@playtime.co', first_name: 'Carla', last_name: 'Rojas', phone: '+57 320 555 0101',
    address: 'Calle 5 #8-42, La Esperanza', role: 'propietario',
    salt: 'uZXYZ6wrdwGWuaCepV7X4g==', hash: '1BJ4lIBLPBoOjHivbhiBZWBuZ5NJII+DUzay8JF49qs=',
  },
  {
    id: IDS.andres, email: 'andres@playtime.co', first_name: 'Andrés', last_name: 'Muñoz', phone: '+57 320 555 0102',
    address: 'Carrera 10 #3-15, El Jardín', role: 'propietario',
    salt: 'Uc6BvnTq43CLtQO3u+pWFA==', hash: 'sUhxHFgJhkXPC1dSXlmiLxsYMKxqll6HV3VZ8K2PPcE=',
  },
  {
    id: IDS.julian, email: 'julian@playtime.co', first_name: 'Julián', last_name: 'Ortiz', phone: '+57 320 555 0103',
    address: 'Calle 18 #6-30, San Antonio', role: 'empleado',
    salt: 'j498r13bO47n9rwrMOkMhg==', hash: 'RsvTQMCIM8mN8u+kELIdzHGEykCEgQs82x0exe6CRao=',
  },
  {
    id: IDS.luisa, email: 'luisa@playtime.co', first_name: 'Luisa', last_name: 'Peña', phone: '+57 320 555 0104',
    address: 'Carrera 4 #12-08, Villa Fátima', role: 'empleado',
    salt: '5oDy73C3BJnzHFEoxZtIlA==', hash: 'DBTmHMzcsUavVMLQpQd8VmeEf7q3xXaPMxOpT9ZbPUM=',
  },
  {
    id: IDS.maria, email: 'maria@playtime.co', first_name: 'María', last_name: 'López', phone: '+57 320 555 0105',
    address: 'Calle 9 #2-55, Centro', role: 'cliente',
    salt: 'pNRJa4wQEyO8jFy/w9VNkw==', hash: 'NYxmSmLYgCMLu6QT0Era68XiQeTOgtf7ltqyAiwFAXg=',
  },
  {
    id: IDS.diego, email: 'diego@playtime.co', first_name: 'Diego', last_name: 'Ramírez', phone: '+57 320 555 0106',
    address: 'Carrera 7 #15-21, Alto Buena Vista', role: 'cliente',
    salt: 'BojlpHRdTldCh9U3uGum3w==', hash: '8MRNSnMzNXw4nqaHfrBTNrzhbXsomNwdyI+tcqodBWI=',
  },
  {
    id: IDS.valentina, email: 'valentina@playtime.co', first_name: 'Valentina', last_name: 'Torres', phone: '+57 320 555 0107',
    address: 'Calle 21 #9-14, San Antonio', role: 'cliente',
    salt: 'inHdme3zcRzwyImQ9zNQ0g==', hash: 'gXUukCPQxeRswoGzXhp62h8WoY3qiwRv9Lh3obdYLFs=',
  },
  {
    id: IDS.sofia, email: 'sofia@playtime.co', first_name: 'Sofía', last_name: 'Cárdenas', phone: '+57 320 555 0108',
    address: 'Calle 3 #1-77, Centro', role: 'admin_operativo',
    salt: 'WZuF8iTTZCY9mtay2yF6Hw==', hash: 'Don9nfQ2RbRFwP89FsUnagvfMnlxB2mmVz0jqVbGWt4=',
  },
];

const DEMO_VENUES = [
  {
    id: IDS.v1, owner_id: IDS.carla, name: 'Cancha Sintética La Esperanza', type: 'futbol8',
    description: 'Cancha sintética de fútbol 8 con iluminación LED, gradería cubierta y zona de hidratación. Ideal para torneos barriales y partidos nocturnos.',
    address: 'Calle 12 Sur #4-25', neighborhood: 'La Esperanza', price_per_hour: 80000, capacity: 16,
    open_time: '07:00', close_time: '22:00', photo: '/demo/venues/cancha-esperanza.jpg',
  },
  {
    id: IDS.v2, owner_id: IDS.carla, name: 'Cancha Sintética El Jardín', type: 'futbol8',
    description: 'Escenario de fútbol 8 con césped de última generación, parqueadero propio y camerinos. Programación flexible para entrenamientos y partidos.',
    address: 'Carrera 8 #21-40', neighborhood: 'El Jardín', price_per_hour: 75000, capacity: 14,
    open_time: '06:00', close_time: '23:00', photo: '/demo/venues/cancha-jardin.jpg',
  },
  {
    id: IDS.v3, owner_id: IDS.andres, name: 'Coliseo Municipal San Antonio', type: 'baloncesto',
    description: 'Coliseo cubierto con tablero profesional, graderías para 40 personas y sonido. Apto para baloncesto, fútbol de salón y eventos escolares.',
    address: 'Calle 15 #9-02', neighborhood: 'San Antonio', price_per_hour: 95000, capacity: 40,
    open_time: '08:00', close_time: '21:00', photo: '/demo/venues/coliseo-san-antonio.jpg',
  },
  {
    id: IDS.v4, owner_id: IDS.andres, name: 'Cancha de Microfútbol Villa Fátima', type: 'microfutbol',
    description: 'Cancha de microfútbol en concreto pulido con arcos reglamentarios, malla perimetral e iluminación. Perfecta para partidos rápidos después del trabajo.',
    address: 'Carrera 3 #18-16', neighborhood: 'Villa Fátima', price_per_hour: 60000, capacity: 12,
    open_time: '16:00', close_time: '23:00', photo: '/demo/venues/microfutbol-villa-fatima.jpg',
  },
  {
    id: IDS.v5, owner_id: IDS.andres, name: 'Cancha de Tenis Alto Buena Vista', type: 'tenis',
    description: 'Cancha de tenis con superficie dura, red profesional y zona de calentamiento. Reserva por horas para partidos individuales o dobles.',
    address: 'Calle 24 #7-33', neighborhood: 'Alto Buena Vista', price_per_hour: 55000, capacity: 4,
    open_time: '06:00', close_time: '19:00', photo: '/demo/venues/tenis-buena-vista.jpg',
  },
  {
    id: IDS.v6, owner_id: IDS.carla, name: 'Cancha Múltiple Centro', type: 'multiple',
    description: 'Cancha múltiple para voleibol, baloncesto recreativo y microfútbol. Ubicada en el centro de Pitalito, cerca al comercio y al transporte público.',
    address: 'Calle 6 #5-11', neighborhood: 'Centro', price_per_hour: 50000, capacity: 20,
    open_time: '08:00', close_time: '22:00', photo: '/demo/venues/multiple-centro.jpg',
  },
];

function isoAt(dateText, timeText) {
  return `${dateText}T${timeText}:00-05:00`;
}

function relativeIso(daysAgo, hour = 10) {
  const date = addDays(todayBogota(), -daysAgo);
  return new Date(isoAt(date, `${String(hour).padStart(2, '0')}:00`)).toISOString();
}

function demoTimeline() {
  const today = todayBogota();
  const at = (offset, time) => ({ date: addDays(today, offset), time });
  return [
    { id: 'b01', client: IDS.maria, venue: IDS.v1, ...at(-1, '18:00'), status: 'finalizada', created: -3 },
    { id: 'b02', client: IDS.diego, venue: IDS.v4, ...at(-3, '20:00'), status: 'cancelada', created: -5 },
    { id: 'b03', client: IDS.valentina, venue: IDS.v3, ...at(0, '19:00'), status: 'confirmada', created: -1 },
    { id: 'b04', client: IDS.diego, venue: IDS.v1, ...at(0, '20:00'), status: 'confirmada', created: -1 },
    { id: 'b05', client: IDS.maria, venue: IDS.v6, ...at(0, '18:00'), status: 'pendiente', created: 0 },
    { id: 'b06', client: IDS.maria, venue: IDS.v1, ...at(1, '09:00'), status: 'confirmada', created: -1 },
    { id: 'b07', client: IDS.valentina, venue: IDS.v2, ...at(1, '21:00'), status: 'pendiente', created: 0 },
    { id: 'b08', client: IDS.diego, venue: IDS.v5, ...at(1, '10:00'), status: 'confirmada', created: 0 },
    { id: 'b09', client: IDS.maria, venue: IDS.v4, ...at(2, '20:00'), status: 'confirmada', created: 0 },
    { id: 'b10', client: IDS.diego, venue: IDS.v3, ...at(2, '17:00'), status: 'pendiente', created: 0 },
    { id: 'b11', client: IDS.valentina, venue: IDS.v1, ...at(3, '07:00'), status: 'confirmada', created: -1 },
    { id: 'b12', client: IDS.diego, venue: IDS.v2, ...at(-2, '17:00'), status: 'finalizada', created: -4 },
    { id: 'b13', client: IDS.valentina, venue: IDS.v6, ...at(4, '18:00'), status: 'cancelada', created: -1 },
  ];
}

const PAYMENT_SPECS = {
  b01: { method: 'nequi', status: 'aprobado', day: 1, hour: 9 },
  b02: { method: 'tarjeta', status: 'reembolsado', day: 4, hour: 12, last4: '4821' },
  b03: { method: 'pse', status: 'aprobado', day: 0, hour: 16, bank: 'Bancolombia' },
  b04: { method: 'daviplata', status: 'aprobado', day: 0, hour: 14 },
  b06: { method: 'tarjeta', status: 'aprobado', day: 1, hour: 8, last4: '7314' },
  b07: { method: 'tarjeta', status: 'rechazado', day: 0, hour: 11, last4: '0002' },
  b08: { method: 'nequi', status: 'aprobado', day: 0, hour: 9 },
  b09: { method: 'pse', status: 'aprobado', day: 0, hour: 12, bank: 'Davivienda' },
  b11: { method: 'daviplata', status: 'aprobado', day: 1, hour: 10 },
  b12: { method: 'nequi', status: 'aprobado', day: 3, hour: 17 },
  b13: { method: 'tarjeta', status: 'reembolsado', day: 1, hour: 19, last4: '9142' },
};

export async function ensureReferenceData(db) {
  const permissionCount = await db.from('permissions').select('code').limit(1);
  if (!permissionCount.error && Array.isArray(permissionCount.data) && permissionCount.data.length === 0) {
    await db.from('permissions').insert(
      PERMISSION_CATALOG.map(([code, label, category, description]) => ({ code, label, category, description })),
    );
  }

  const rolePerms = await db.from('role_permissions').select('role').eq('role', 'admin_operativo').limit(1);
  if (!rolePerms.error && Array.isArray(rolePerms.data) && rolePerms.data.length === 0) {
    await db.from('role_permissions').insert(
      OPERATIONAL_DEFAULTS.map((code) => ({ role: 'admin_operativo', permission_code: code, allowed: true })),
    );
  }

  const settings = await db.from('settings').select('key').limit(1);
  if (!settings.error && Array.isArray(settings.data) && settings.data.length === 0) {
    const now = new Date().toISOString();
    await db.from('settings').insert([
      settingRow('cancellation_hours', DEFAULT_SETTINGS.cancellationHours, now),
      settingRow('booking_days_ahead', DEFAULT_SETTINGS.bookingDaysAhead, now),
      settingRow('support_email', DEFAULT_SETTINGS.supportEmail, now),
      settingRow('support_phone', DEFAULT_SETTINGS.supportPhone, now),
      settingRow('site_notice', DEFAULT_SETTINGS.siteNotice, now),
    ]);
  }
  return { ok: true };
}

export async function seedDemo(db, actor) {
  const existing = await db.from('users').select('id').eq('email', 'carla@playtime.co').limit(1);
  if (existing.error) throw new Error('seed_read_failed');
  if (existing.data.length) {
    const now = new Date().toISOString();
    const flag = await db.from('settings').select('key').eq('key', 'demo_seeded').limit(1);
    const hasFlag = Array.isArray(flag.data) && flag.data.length > 0;
    if (hasFlag) {
      await db.from('settings').update({ value: '1', updated_at: now }).eq('key', 'demo_seeded');
    } else {
      await db.from('settings').insert(settingRow('demo_seeded', '1', now));
    }
    return { seeded: true, message: 'Los datos de demostración ya están disponibles.' };
  }

  await ensureReferenceData(db);
  const now = new Date().toISOString();

  const userRows = DEMO_USERS.map((u) => ({
    id: u.id,
    email: u.email,
    first_name: u.first_name,
    last_name: u.last_name,
    phone: u.phone,
    address: u.address,
    photo_url: '',
    password_salt: u.salt,
    password_hash: u.hash,
    password_iterations: 600000,
    role: u.role,
    active: true,
    created_at: relativeIso(20 - Number(u.id.slice(-1)) % 7),
    updated_at: now,
  }));
  const userInsert = await db.from('users').insert(userRows);
  if (userInsert.error) throw new Error('seed_users_failed');

  const venueRows = DEMO_VENUES.map((v, index) => ({
    id: v.id,
    owner_id: v.owner_id,
    name: v.name,
    description: v.description,
    type: v.type,
    address: v.address,
    neighborhood: v.neighborhood,
    price_per_hour: v.price_per_hour,
    capacity: v.capacity,
    open_time: v.open_time,
    close_time: v.close_time,
    open_days: '0,1,2,3,4,5,6',
    photo_url: v.photo,
    active: true,
    created_at: relativeIso(15 - index),
    updated_at: now,
  }));
  const venueInsert = await db.from('venues').insert(venueRows);
  if (venueInsert.error) throw new Error('seed_venues_failed');

  const photoRows = DEMO_VENUES.map((v, index) => ({
    id: `30000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    venue_id: v.id,
    url: v.photo,
    sort_order: 0,
    created_at: venueRows[index].created_at,
  }));
  const photoInsert = await db.from('venue_photos').insert(photoRows);
  if (photoInsert.error) throw new Error('seed_photos_failed');

  const assignmentInsert = await db.from('venue_employees').insert([
    { id: crypto.randomUUID(), venue_id: IDS.v1, employee_id: IDS.julian, created_at: relativeIso(10) },
    { id: crypto.randomUUID(), venue_id: IDS.v2, employee_id: IDS.julian, created_at: relativeIso(10) },
    { id: crypto.randomUUID(), venue_id: IDS.v3, employee_id: IDS.luisa, created_at: relativeIso(8) },
    { id: crypto.randomUUID(), venue_id: IDS.v4, employee_id: IDS.luisa, created_at: relativeIso(8) },
    { id: crypto.randomUUID(), venue_id: IDS.v5, employee_id: IDS.luisa, created_at: relativeIso(8) },
  ]);
  if (assignmentInsert.error) throw new Error('seed_employees_failed');

  const timeline = demoTimeline();
  const usersById = new Map(DEMO_USERS.map((u) => [u.id, u]));
  const venuesById = new Map(DEMO_VENUES.map((v) => [v.id, v]));

  const bookingRows = timeline.map((slot, index) => {
    const venue = venuesById.get(slot.venue);
    const active = ['pendiente', 'confirmada'].includes(slot.status);
    return {
      id: `40000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      code: `PT-DEMO${String(index + 1).padStart(2, '0')}`,
      client_id: slot.client,
      venue_id: slot.venue,
      booking_date: slot.date,
      start_time: slot.time,
      end_time: slotEnd(slot.time),
      price: venue.price_per_hour,
      status: slot.status,
      notes: slot.status === 'cancelada' ? 'Cancelada por el cliente dentro del plazo permitido.' : '',
      slot_lock: active ? 'lock' : null,
      cancelled_by: slot.status === 'cancelada' ? slot.client : null,
      cancel_reason: slot.status === 'cancelada' ? 'Cambio de planes' : null,
      created_at: relativeIso(Math.max(0, -slot.created), 11),
      updated_at: relativeIso(Math.max(0, -slot.created), 12),
    };
  });
  const bookingInsert = await db.from('bookings').insert(bookingRows);
  if (bookingInsert.error) throw new Error('seed_bookings_failed');

  const paymentRows = [];
  let paymentIndex = 0;
  for (const slot of timeline) {
    const spec = PAYMENT_SPECS[slot.id];
    if (!spec) continue;
    paymentIndex += 1;
    const user = usersById.get(slot.client);
    const venue = venuesById.get(slot.venue);
    const baseId = `50000000-0000-4000-8000-${String(paymentIndex).padStart(12, '0')}`;
    const createdDate = addDays(todayBogota(), -spec.day);
    paymentRows.push({
      id: baseId,
      booking_id: `40000000-0000-4000-8000-${String(timeline.indexOf(slot) + 1).padStart(12, '0')}`,
      reference: `PTX-DEMO-${String(paymentIndex).padStart(4, '0')}`,
      method: spec.method,
      status: spec.status,
      amount: venue.price_per_hour,
      payer_name: `${user.first_name} ${user.last_name}`,
      payer_phone: user.phone,
      bank: spec.bank ?? '',
      card_last4: spec.last4 ?? '',
      outcome: spec.method === 'tarjeta' && spec.status === 'rechazado' ? 'rechazado' : 'aprobado',
      created_at: isoAt(createdDate, `${String(spec.hour).padStart(2, '0')}:00`),
      updated_at: isoAt(createdDate, `${String(spec.hour).padStart(2, '0')}:05`),
      processed_at: isoAt(createdDate, `${String(spec.hour).padStart(2, '0')}:05`),
      refunded_at: spec.status === 'reembolsado' ? isoAt(addDays(todayBogota(), Math.min(0, -spec.day + 1)), '09:30') : null,
      refund_reason: spec.status === 'reembolsado' ? 'Cancelación de la reserva' : null,
    });
  }
  const paymentInsert = await db.from('payments').insert(paymentRows);
  if (paymentInsert.error) throw new Error('seed_payments_failed');

  const settingsNow = new Date().toISOString();
  const demoSettings = [
    settingRow('demo_seeded', '1', settingsNow),
    settingRow('site_notice', 'Bienvenido a PLAYTIME: reserva tu cancha en Pitalito y juega sin filas.', settingsNow),
  ];
  const currentSettings = await db.from('settings').select('key').limit(200);
  const currentKeys = new Set(Array.isArray(currentSettings.data) ? currentSettings.data.map((row) => row.key) : []);
  for (const row of demoSettings) {
    if (currentKeys.has(row.key)) {
      await db.from('settings').update({ value: row.value, updated_at: row.updated_at }).eq('key', row.key);
    } else {
      await db.from('settings').insert(row);
    }
  }

  const carla = { id: IDS.carla, first_name: 'Carla', last_name: 'Rojas', role: 'propietario' };
  const andres = { id: IDS.andres, first_name: 'Andrés', last_name: 'Muñoz', role: 'propietario' };
  const maria = { id: IDS.maria, first_name: 'María', last_name: 'López', role: 'cliente' };
  await writeAudit(db, carla, 'venue.create', 'venue', IDS.v1, { name: 'Cancha Sintética La Esperanza', price: 80000 });
  await writeAudit(db, andres, 'venue.create', 'venue', IDS.v3, { name: 'Coliseo Municipal San Antonio', price: 95000 });
  await writeAudit(db, carla, 'employee.assign', 'user', IDS.julian, { venues: ['La Esperanza', 'El Jardín'] });
  await writeAudit(db, maria, 'booking.create', 'booking', 'PT-DEMO06', { venue: 'Cancha Sintética La Esperanza', date: addDays(todayBogota(), 1), time: '09:00' });
  await writeAudit(db, actor ?? carla, 'demo.seed', 'system', 'demo', { venues: venueRows.length, users: userRows.length, bookings: bookingRows.length });
  await writeAudit(db, actor ?? carla, 'settings.update', 'settings', 'general', { bookingDaysAhead: 30, cancellationHours: 6 });

  return {
    seeded: true,
    counts: {
      users: userRows.length,
      venues: venueRows.length,
      bookings: bookingRows.length,
      payments: paymentRows.length,
    },
  };
}

export const DEMO_ASSIGNMENTS = [
  { venue: IDS.v1, employee: IDS.julian },
  { venue: IDS.v2, employee: IDS.julian },
  { venue: IDS.v3, employee: IDS.luisa },
  { venue: IDS.v4, employee: IDS.luisa },
  { venue: IDS.v5, employee: IDS.luisa },
];
