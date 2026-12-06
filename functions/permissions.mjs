// Catálogo de permisos y resolución efectiva por rol.
export const ROLE_LABELS = {
  admin_principal: 'Administrador principal',
  admin_operativo: 'Administrador operativo',
  propietario: 'Propietario',
  empleado: 'Empleado',
  cliente: 'Cliente',
};

export const PERMISSION_CATALOG = [
  ['users.read', 'Consultar usuarios', 'Usuarios', 'Ver el directorio de usuarios permitido por su alcance.'],
  ['users.write', 'Gestionar usuarios', 'Usuarios', 'Crear, editar, activar o desactivar usuarios dentro de su alcance.'],
  ['users.roles', 'Asignar roles', 'Usuarios', 'Cambiar el rol de un usuario y administrar permisos operativos.'],
  ['venues.read', 'Consultar escenarios', 'Escenarios', 'Ver escenarios y su disponibilidad.'],
  ['venues.write', 'Gestionar escenarios', 'Escenarios', 'Crear y editar escenarios, precios, horarios y fotografías.'],
  ['bookings.read', 'Consultar reservas', 'Reservas', 'Ver reservas dentro de su alcance.'],
  ['bookings.write', 'Gestionar reservas', 'Reservas', 'Confirmar, cancelar y finalizar reservas.'],
  ['payments.read', 'Consultar pagos', 'Pagos', 'Ver transacciones simuladas.'],
  ['payments.refund', 'Reembolsar pagos', 'Pagos', 'Marcar un pago aprobado como reembolsado.'],
  ['reports.read', 'Consultar reportes', 'Reportes', 'Ver indicadores, series y exportaciones.'],
  ['audit.read', 'Consultar auditoría', 'Seguridad', 'Ver el registro de acciones del sistema.'],
  ['settings.read', 'Consultar configuración', 'Configuración', 'Ver parámetros generales de la plataforma.'],
  ['settings.write', 'Modificar configuración', 'Configuración', 'Cambiar reglas de reserva y datos de contacto.'],
];

export const ALL_PERMISSIONS = PERMISSION_CATALOG.map(([code]) => code);

export const OPERATIONAL_DEFAULTS = [
  'users.read',
  'users.write',
  'venues.read',
  'venues.write',
  'bookings.read',
  'bookings.write',
  'payments.read',
  'reports.read',
  'audit.read',
  'settings.read',
];

export const FIXED_ROLE_PERMISSIONS = {
  propietario: [
    'users.read',
    'users.write',
    'venues.read',
    'venues.write',
    'bookings.read',
    'bookings.write',
    'payments.read',
    'reports.read',
    'settings.read',
  ],
  empleado: ['venues.read', 'bookings.read', 'bookings.write'],
  cliente: ['venues.read'],
};

export function resolvePermissions(roleCode, overrides = []) {
  if (roleCode === 'admin_principal') return [...ALL_PERMISSIONS];
  if (roleCode === 'admin_operativo') {
    const byCode = new Map(overrides.map((row) => [row.permission_code, row.allowed === true]));
    return ALL_PERMISSIONS.filter((code) => {
      if (byCode.has(code)) return byCode.get(code);
      return OPERATIONAL_DEFAULTS.includes(code);
    });
  }
  return [...(FIXED_ROLE_PERMISSIONS[roleCode] ?? [])];
}

// Permisos que un administrador operativo puede recibir (nunca los exclusivos del principal).
export const DELEGABLE_PERMISSIONS = ALL_PERMISSIONS.filter(
  (code) => !['users.roles', 'payments.refund', 'settings.write'].includes(code),
);

export function can(user, permission) {
  return Boolean(user?.permissions?.includes(permission));
}
