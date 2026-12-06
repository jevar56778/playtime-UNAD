// Registro de auditoría: solo datos operativos, nunca contraseñas ni tokens.
export const AUDIT_LABELS = {
  'auth.login': 'Inicio de sesión',
  'auth.logout': 'Cierre de sesión',
  'auth.password_change': 'Cambio de contraseña',
  'auth.profile_update': 'Actualización de perfil',
  'auth.avatar_update': 'Actualización de fotografía',
  'setup.create': 'Configuración inicial',
  'user.create': 'Usuario creado',
  'user.update': 'Usuario actualizado',
  'user.role_change': 'Cambio de rol',
  'user.status_change': 'Cambio de estado de usuario',
  'user.password_reset': 'Contraseña restablecida',
  'permission.update': 'Permisos actualizados',
  'venue.create': 'Escenario creado',
  'venue.update': 'Escenario actualizado',
  'venue.status_change': 'Estado de escenario',
  'venue.photo_add': 'Fotografía agregada',
  'venue.photo_remove': 'Fotografía eliminada',
  'employee.assign': 'Empleados asignados',
  'booking.create': 'Reserva creada',
  'booking.confirm': 'Reserva confirmada',
  'booking.cancel': 'Reserva cancelada',
  'booking.finalize': 'Reserva finalizada',
  'payment.create': 'Pago iniciado',
  'payment.approve': 'Pago aprobado',
  'payment.reject': 'Pago rechazado',
  'payment.refund': 'Pago reembolsado',
  'settings.update': 'Configuración actualizada',
  'demo.seed': 'Datos de demostración cargados',
};

export async function writeAudit(db, actor, action, entity, entityId, details = {}) {
  const row = {
    id: crypto.randomUUID(),
    actor_id: actor?.id ?? null,
    actor_name: actor ? `${actor.first_name ?? actor.firstName ?? ''} ${actor.last_name ?? actor.lastName ?? ''}`.trim() : 'Sistema',
    actor_role: actor?.role ?? 'sistema',
    action,
    entity,
    entity_id: String(entityId ?? ''),
    details,
    created_at: new Date().toISOString(),
  };
  const result = await db.from('audit_logs').insert(row);
  if (result?.error) {
    // La auditoría no debe tumbar la operación principal, pero tampoco se simula.
    console.error('[playtime] audit insert failed', result.error.code ?? 'unknown');
  }
  return row;
}
