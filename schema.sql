-- PLAYTIME · esquema inicial (PostgreSQL, subset admitido por Sites).
-- Sin DML: los datos de demostración se crean desde la Function autenticada.

CREATE TABLE app.users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  phone text NOT NULL,
  address text NOT NULL,
  photo_url text NOT NULL DEFAULT '',
  password_salt text NOT NULL,
  password_hash text NOT NULL,
  password_iterations integer NOT NULL,
  role text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX users_role_idx ON app.users (role);
CREATE INDEX users_created_at_idx ON app.users (created_at);

CREATE TABLE app.sessions (
  token_digest text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES app.users (id),
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX sessions_user_id_idx ON app.sessions (user_id);

CREATE TABLE app.auth_limiter (
  key text PRIMARY KEY,
  window_started_at timestamptz NOT NULL,
  attempt_count integer NOT NULL
);

CREATE TABLE app.permissions (
  code text PRIMARY KEY,
  label text NOT NULL,
  category text NOT NULL,
  description text NOT NULL
);

CREATE TABLE app.role_permissions (
  role text NOT NULL,
  permission_code text NOT NULL,
  allowed boolean NOT NULL,
  PRIMARY KEY (role, permission_code)
);

CREATE TABLE app.venues (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES app.users (id),
  name text NOT NULL,
  description text NOT NULL,
  type text NOT NULL,
  address text NOT NULL,
  neighborhood text NOT NULL,
  price_per_hour integer NOT NULL,
  capacity integer NOT NULL,
  open_time text NOT NULL,
  close_time text NOT NULL,
  open_days text NOT NULL,
  photo_url text NOT NULL DEFAULT '',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE INDEX venues_owner_idx ON app.venues (owner_id);
CREATE INDEX venues_type_idx ON app.venues (type);
CREATE INDEX venues_active_idx ON app.venues (active);

CREATE TABLE app.venue_photos (
  id uuid PRIMARY KEY,
  venue_id uuid NOT NULL REFERENCES app.venues (id),
  url text NOT NULL,
  sort_order integer NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX venue_photos_venue_idx ON app.venue_photos (venue_id);

CREATE TABLE app.venue_employees (
  id uuid PRIMARY KEY,
  venue_id uuid NOT NULL REFERENCES app.venues (id),
  employee_id uuid NOT NULL REFERENCES app.users (id),
  created_at timestamptz NOT NULL,
  UNIQUE (venue_id, employee_id)
);
CREATE INDEX venue_employees_employee_idx ON app.venue_employees (employee_id);
CREATE INDEX venue_employees_venue_idx ON app.venue_employees (venue_id);

CREATE TABLE app.bookings (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  client_id uuid NOT NULL REFERENCES app.users (id),
  venue_id uuid NOT NULL REFERENCES app.venues (id),
  booking_date text NOT NULL,
  start_time text NOT NULL,
  end_time text NOT NULL,
  price integer NOT NULL,
  status text NOT NULL,
  notes text NOT NULL DEFAULT '',
  slot_lock text,
  cancelled_by uuid,
  cancel_reason text,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  UNIQUE (venue_id, booking_date, start_time, slot_lock)
);
CREATE INDEX bookings_client_idx ON app.bookings (client_id);
CREATE INDEX bookings_venue_date_idx ON app.bookings (venue_id, booking_date);
CREATE INDEX bookings_status_idx ON app.bookings (status);
CREATE INDEX bookings_date_idx ON app.bookings (booking_date);
CREATE INDEX bookings_created_at_idx ON app.bookings (created_at);

CREATE TABLE app.payments (
  id uuid PRIMARY KEY,
  booking_id uuid NOT NULL REFERENCES app.bookings (id),
  reference text NOT NULL UNIQUE,
  method text NOT NULL,
  status text NOT NULL,
  amount integer NOT NULL,
  payer_name text NOT NULL,
  payer_phone text NOT NULL,
  bank text NOT NULL DEFAULT '',
  card_last4 text NOT NULL DEFAULT '',
  outcome text NOT NULL,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL,
  processed_at timestamptz,
  refunded_at timestamptz,
  refund_reason text
);
CREATE INDEX payments_booking_idx ON app.payments (booking_id);
CREATE INDEX payments_status_idx ON app.payments (status);
CREATE INDEX payments_created_at_idx ON app.payments (created_at);

CREATE TABLE app.audit_logs (
  id uuid PRIMARY KEY,
  actor_id uuid,
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text NOT NULL,
  details jsonb NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX audit_logs_created_at_idx ON app.audit_logs (created_at);
CREATE INDEX audit_logs_action_idx ON app.audit_logs (action);
CREATE INDEX audit_logs_entity_idx ON app.audit_logs (entity);

CREATE TABLE app.settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL
);
