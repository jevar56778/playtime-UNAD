const BASE = "/functions/v1/app";

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  rate_limited: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
  account_disabled: "Tu cuenta está desactivada. Contacta al administrador.",
  email_taken: "Ese correo ya está registrado.",
  slot_taken: "Ese horario acaba de ser reservado. Elige otro disponible.",
  booking_not_pending: "La reserva ya no está pendiente de pago.",
  payment_exists: "Esta reserva ya tiene un pago aprobado.",
  cancellation_window_closed: "El plazo permitido para cancelar esta reserva ya venció.",
  booking_past: "La reserva ya pasó y no puede modificarse.",
  venue_closed: "El escenario no abre ese día.",
  outside_booking_window: "La fecha está fuera del periodo de reserva permitido.",
  slot_out_of_hours: "El horario no pertenece a la jornada del escenario.",
  slot_in_past: "Ese horario ya pasó.",
  venue_inactive: "El escenario está inactivo.",
  forbidden: "No tienes permisos para realizar esta acción.",
  login_required: "Inicia sesión para continuar.",
  not_found: "No se encontró el registro solicitado.",
  setup_required: "La plataforma aún no está configurada.",
  setup_closed: "La configuración inicial ya se completó.",
  cannot_change_own_role: "No puedes cambiar tu propio rol.",
  cannot_disable_self: "No puedes desactivar tu propia cuenta.",
  protected_admin: "No puedes modificar al administrador principal.",
  protected_account: "Esta cuenta está protegida.",
  role_not_allowed: "Tu rol no permite asignar ese tipo de cuenta.",
  invalid_permission: "Uno de los permisos enviados no es válido.",
  invalid_schedule: "La jornada debe abrir al menos una hora antes del cierre.",
  employee_requires_venue: "Asigna al menos un escenario al empleado.",
  venue_not_in_scope: "El escenario no pertenece a tu alcance.",
  not_employee: "El usuario no es un empleado activo.",
  no_photo: "El archivo no es una imagen válida (JPG, PNG o WebP, máx. 6 MB).",
  image_too_large: "La imagen supera el tamaño permitido (6 MB).",
  unsupported_image: "Formato de imagen no soportado.",
  storage_unavailable: "No se pudo guardar la imagen. Intenta de nuevo.",
  database_unavailable: "El servicio de datos no está disponible. Intenta más tarde.",
  service_unavailable: "El servicio no está disponible en este momento.",
  invalid_input: "Revisa los datos del formulario.",
  method_not_allowed: "Acción no permitida.",
  csrf_missing: "La solicitud no proviene de la aplicación.",
  invalid_client: "La solicitud no proviene de la aplicación.",
};

export class ApiError extends Error {
  status: number;
  code: string;
  field?: string;

  constructor(status: number, code: string, field?: string) {
    super(MESSAGES[code] ?? "Ocurrió un error inesperado. Intenta de nuevo.");
    this.status = status;
    this.code = code;
    this.field = field;
  }
}

interface ApiOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export async function api<T = unknown>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = options.method ?? "GET";
  const headers: Record<string, string> = { ...options.headers };
  if (method !== "GET") headers["x-playtime-client"] = "web";
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(options.body);
  }
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body,
    credentials: "same-origin",
    cache: "no-store",
  });
  const type = response.headers.get("content-type") ?? "";
  const data = type.includes("application/json") ? await response.json().catch(() => null) : null;
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? "unexpected_error", data?.field);
  }
  return data as T;
}

export async function uploadImage<T = unknown>(path: string, file: File): Promise<T> {
  const response = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "content-type": file.type || "application/octet-stream", "x-playtime-client": "web" },
    body: file,
    credentials: "same-origin",
  });
  const type = response.headers.get("content-type") ?? "";
  const data = type.includes("application/json") ? await response.json().catch(() => null) : null;
  if (!response.ok) throw new ApiError(response.status, data?.error ?? "unexpected_error", data?.field);
  return data as T;
}

export async function downloadCsv(path: string, filename: string): Promise<void> {
  const response = await fetch(`${BASE}${path}`, { credentials: "same-origin" });
  if (!response.ok) {
    let data: { error?: string } | null = null;
    try {
      data = await response.json();
    } catch {
      data = null;
    }
    throw new ApiError(response.status, data?.error ?? "unexpected_error");
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
