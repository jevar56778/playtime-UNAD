export type Role = "admin_principal" | "admin_operativo" | "propietario" | "empleado" | "cliente";

export interface SessionUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  address: string;
  photoUrl: string;
  role: Role;
  roleLabel: string;
  active: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Settings {
  cancellationHours: number;
  bookingDaysAhead: number;
  supportEmail: string;
  supportPhone: string;
  siteNotice: string;
  demoSeeded?: boolean;
}

export interface DemoAccount {
  email: string;
  role: Role;
  name: string;
  detail: string;
  roleLabel: string;
}

export interface DemoData {
  seeded: boolean;
  password: string;
  accounts: DemoAccount[];
}

export interface BootstrapData {
  initialized: boolean;
  user: SessionUser | null;
  permissions: string[];
  settings: Settings;
  demo: DemoData | null;
}

export interface VenueOwner {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface VenuePhoto {
  id: string;
  url: string;
}

export interface Venue {
  id: string;
  name: string;
  description: string;
  type: string;
  typeLabel: string;
  address: string;
  neighborhood: string;
  city: string;
  pricePerHour: number;
  priceLabel: string;
  capacity: number;
  openTime: string;
  closeTime: string;
  openDays: number[];
  photoUrl: string;
  photos: VenuePhoto[];
  active: boolean;
  ownerId: string;
  owner: VenueOwner | null;
  createdAt: string;
  updatedAt: string;
  nextSlot?: { date: string; startTime: string } | null;
  stats?: { bookings: number; today: number };
  recentBookings?: Booking[];
}

export interface TypeOption {
  code: string;
  label: string;
}

export interface PublicVenueMeta {
  total: number;
  neighborhoods: string[];
  types: TypeOption[];
  settings: { bookingDaysAhead: number; cancellationHours: number };
}

export interface PaymentSummary {
  id: string;
  status: string;
  statusLabel: string;
  method: string;
  methodLabel: string;
  amount: number;
  amountLabel: string;
  reference: string;
  createdAt: string;
}

export interface Booking {
  id: string;
  code: string;
  clientId: string;
  client: { id: string; name: string; email: string; phone: string } | null;
  venueId: string;
  venue: {
    id: string;
    name: string;
    type: string;
    typeLabel: string;
    address: string;
    neighborhood: string;
    photoUrl: string;
  } | null;
  date: string;
  startTime: string;
  endTime: string;
  price: number;
  priceLabel: string;
  status: string;
  statusLabel: string;
  notes: string;
  cancelReason: string | null;
  createdAt: string;
  updatedAt: string;
  payments?: Payment[];
  latestPayment?: Payment | null;
}

export interface Payment {
  id: string;
  bookingId: string;
  bookingCode: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  venueName: string;
  reference: string;
  method: string;
  methodLabel: string;
  status: string;
  statusLabel: string;
  amount: number;
  amountLabel: string;
  payerName: string;
  payerPhone: string;
  bank: string;
  cardLast4: string;
  outcome: string;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
  refundedAt: string | null;
  refundReason: string | null;
  booking?: Booking | null;
  clientName?: string;
  clientEmail?: string;
  venueId?: string;
}

export interface AvailabilitySlot {
  start: string;
  end: string;
  status: "disponible" | "ocupado" | "pasado";
}

export interface AvailabilityDay {
  date: string;
  open: boolean;
  slots: AvailabilitySlot[];
}

export interface VenueDetail extends Venue {
  availability?: AvailabilityDay[];
  ownerName?: string;
  settings?: { cancellationHours: number; bookingDaysAhead: number };
}

export interface UserRecord extends SessionUser {
  venueIds?: string[];
  venueNames?: string[];
  editable?: boolean;
  bookings?: number;
  lastLogin?: string | null;
}

export interface Kpis {
  users?: number | { total: number; active: number } | null;
  employees?: number | null;
  venues?: number;
  activeVenues?: number;
  bookingsToday?: number;
  pendingToday?: number;
  confirmedToday?: number;
  pending?: number;
  confirmed?: number;
  revenueMonth?: number;
  revenueMonthLabel?: string;
  occupancy?: number;
  canSeePayments?: boolean;
  upcoming?: number;
  pendingPayment?: number;
  totalSpent?: number;
  totalSpentLabel?: string;
  hoursPlayed?: number;
  totalBookings?: number;
}

export interface DashboardData {
  role: Role;
  kpis: Kpis;
  upcoming?: Booking[];
  recentBookings?: Booking[];
  recentPayments?: Payment[];
  charts?: {
    bookingsByDay: { date: string; label: string; total: number }[];
    revenueByDay: { date: string; label: string; total: number }[];
    byHour: { hour: string; total: number }[];
    topVenues: { id: string; name: string; total: number; revenue: number }[];
    byStatus: { status: string; label: string; total: number }[];
    byMethod?: { method: string; label: string; total: number; amount: number }[];
    usersByRole?: { role: string; label: string; total: number }[];
  };
  venues?: {
    id: string;
    name: string;
    type: string;
    typeLabel: string;
    active: boolean;
    bookings: number;
    todayBookings: number;
    revenue: number;
    revenueLabel: string;
  }[];
  settings?: Settings;
  scope?: { venues: number } | null;
}

export interface ReportData {
  from: string;
  to: string;
  summary: {
    bookings: number;
    confirmed: number;
    cancelled: number;
    pending: number;
    revenue: number;
    revenueLabel: string;
    averageTicket: number;
    clients: number;
  };
  byDay: { date: string; label: string; bookings: number; revenue: number }[];
  byVenue: { id: string; name: string; bookings: number; revenue: number }[];
  byMethod: { method: string; label: string; total: number; amount: number }[];
  byHour: { hour: string; total: number }[];
  byType: { type: string; label: string; total: number }[];
}

export interface AuditEntry {
  id: string;
  actorName: string;
  actorRole: string;
  action: string;
  actionLabel: string;
  entity: string;
  entityId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}

export interface PermissionItem {
  code: string;
  label: string;
  category: string;
  description: string;
  allowed: boolean;
  delegable: boolean;
}

export interface Paged<T> {
  items: T[];
}

export interface BookingCreateResult {
  booking: Booking;
  duplicate?: boolean;
}

export interface PaymentResult {
  payment: Payment;
  booking: Booking;
}
