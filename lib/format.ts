const COP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

const DATE_LONG = new Intl.DateTimeFormat("es-CO", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Bogota",
});

const DATE_SHORT = new Intl.DateTimeFormat("es-CO", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "America/Bogota",
});

const DATE_PLAIN = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "America/Bogota",
});

const DATE_TIME = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Bogota",
});

export function money(value: number | null | undefined): string {
  return COP.format(Number(value ?? 0)).replace(/\s/g, " ");
}

export function dateFromText(text: string): Date {
  return new Date(`${text}T12:00:00-05:00`);
}

export function formatDate(text: string, style: "long" | "short" | "plain" = "long"): string {
  if (!text) return "—";
  const date = dateFromText(text);
  const formatter = style === "long" ? DATE_LONG : style === "short" ? DATE_SHORT : DATE_PLAIN;
  const value = formatter.format(date);
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return DATE_TIME.format(new Date(iso));
}

export function formatDateTimeLong(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(iso));
}

export function todayBogota(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(dateText: string, days: number): string {
  const date = dateFromText(dateText);
  date.setDate(date.getDate() + days);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function weekdayShort(dateText: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    weekday: "short",
    timeZone: "America/Bogota",
  })
    .format(dateFromText(dateText))
    .replace(".", "")
    .toUpperCase();
}

export function dayNumber(dateText: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    timeZone: "America/Bogota",
  }).format(dateFromText(dateText));
}

export function monthShort(dateText: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    month: "short",
    timeZone: "America/Bogota",
  })
    .format(dateFromText(dateText))
    .replace(".", "");
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function pct(value: number): string {
  return `${Math.round(Number(value) || 0)}%`;
}

export const BOOKING_TONES: Record<string, string> = {
  pendiente: "bg-amber-100 text-amber-800 border-amber-200",
  confirmada: "bg-emerald-100 text-emerald-800 border-emerald-200",
  cancelada: "bg-rose-100 text-rose-700 border-rose-200",
  finalizada: "bg-zinc-200 text-zinc-600 border-zinc-300",
};

export const PAYMENT_TONES: Record<string, string> = {
  pendiente: "bg-amber-100 text-amber-800 border-amber-200",
  procesando: "bg-sky-100 text-sky-800 border-sky-200",
  aprobado: "bg-emerald-100 text-emerald-800 border-emerald-200",
  rechazado: "bg-rose-100 text-rose-700 border-rose-200",
  reembolsado: "bg-violet-100 text-violet-700 border-violet-200",
};

export const ROLE_TONES: Record<string, string> = {
  admin_principal: "bg-[#173F35] text-[#E9E8DF] border-transparent",
  admin_operativo: "bg-[#23866B] text-white border-transparent",
  propietario: "bg-[#C3D96F] text-[#173F35] border-transparent",
  empleado: "bg-[#E9E8DF] text-[#173F35] border-[#C7C9BC]",
  cliente: "bg-[#F1EFE6] text-[#4B5450] border-[#D8DBD1]",
};

export const BOOKING_STATUS_OPTIONS = [
  { value: "", label: "Todos los estados" },
  { value: "pendiente", label: "Pendiente" },
  { value: "confirmada", label: "Confirmada" },
  { value: "cancelada", label: "Cancelada" },
  { value: "finalizada", label: "Finalizada" },
];

export const PAYMENT_STATUS_OPTIONS = [
  { value: "", label: "Todos los estados" },
  { value: "pendiente", label: "Pendiente" },
  { value: "procesando", label: "Procesando" },
  { value: "aprobado", label: "Aprobado" },
  { value: "rechazado", label: "Rechazado" },
  { value: "reembolsado", label: "Reembolsado" },
];

export const METHOD_OPTIONS = [
  { value: "", label: "Todos los métodos" },
  { value: "tarjeta", label: "Tarjeta" },
  { value: "pse", label: "PSE" },
  { value: "nequi", label: "Nequi" },
  { value: "daviplata", label: "Daviplata" },
];

export const ROLE_OPTIONS = [
  { value: "cliente", label: "Cliente" },
  { value: "empleado", label: "Empleado" },
  { value: "propietario", label: "Propietario" },
  { value: "admin_operativo", label: "Administrador operativo" },
  { value: "admin_principal", label: "Administrador principal" },
];
