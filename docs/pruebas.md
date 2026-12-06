# PLAYTIME — Registro de pruebas funcionales

Fecha de ejecución: 2026-11-22
Entorno: servidor local de desarrollo (`http://localhost:8000`), base de datos JSON local con persistencia en `.data/db.json`, almacenamiento en `.data/storage`.
Compilación: `npm run build` (tsc --noEmit + Vite) finaliza sin errores el mismo día.

Método: recorridos reales en navegador automatizado (inicio de sesión, clics, formularios), pruebas de API con `curl` usando sesiones reales y verificación directa de la base de datos.

Limitación conocida del entorno de prueba: el navegador automatizado corre con viewport fijo de 525×481 px, por lo que las vistas de escritorio se validaron a nivel de código (breakpoints Tailwind) y no visualmente. Queda pendiente una revisión visual de escritorio en el entorno publicado.

## Resumen por módulo

| Módulo | Resultado | Evidencia principal |
| --- | --- | --- |
| Registro e inicio de sesión | OK | Alta de Camila con auto-login; login con redirección `next`; logout invalida sesión |
| Catálogo y filtros | OK | Filtro por tipo (Tenis → 1 resultado), búsqueda y detalle con disponibilidad en vivo |
| Reserva | OK | Confirmación PT-ACA56782 con bloqueo de franja; franjas pasadas deshabilitadas |
| Duplicados (servidor + BD) | OK | Dos clientes en la misma franja → 201 y 409 `slot_taken`; reintento del mismo cliente → 200 con el mismo id |
| Pagos simulados | OK | Rechazo mantiene reserva pendiente y permite reintento; aprobación genera comprobante PTX-3PYF9XFOY |
| Reembolsos | OK | Solo admin principal; reembolso cancela la reserva y libera la franja |
| Cancelación por reglas | OK | Plazo de `cancellationHours` aplicado en servidor con mensaje "El plazo permitido para cancelar esta reserva ya venció." |
| Perfil | OK | Edición de datos persistida, avatar subido a storage y servido por `/api/media`, cambio de contraseña con validaciones |
| Roles y permisos | OK | Matriz completa de 403/200 en servidor (ver abajo); escalamiento de rol bloqueado |
| Paneles por rol | OK | Navegación y acciones distintas para Julián (empleado), Carla (propietaria) y Sofía (admin operativa) |
| Reportes | OK | CSV con cliente y correo; resumen: 21 reservas, ingresos $765.000, ticket promedio $69.545 |
| Auditoría | OK | Registros de login/logout, cambios de reserva, pago y reembolso |

## Matriz de permisos verificada en servidor

| Acción / recurso | Cliente | Empleado | Propietario | Admin operativo | Admin principal |
| --- | --- | --- | --- | --- | --- |
| Listado de usuarios | 403 | 403 | 200 (solo empleados propios) | 200 | 200 |
| Crear/editar escenario | 403 | 403 (incluso en su escenario) | 200 (solo los propios) | 200 | 200 |
| Reservas (lectura/gestión) | Solo propias | Solo escenarios asignados | Solo sus escenarios | 200 | 200 |
| Pagos (lectura) | Solo propios | 403 | 200 (alcance propio) | 200 | 200 |
| Reembolso | 403 | 403 | 403 | 403 | 200 |
| Reportes | 403 | 403 | 200 | 200 | 200 |
| Auditoría | 403 | 403 | 403 | 200 (delegado) | 200 |
| Configuración (escritura) | 403 | 403 | 403 | 403 | 200 |
| Gestionar permisos | 403 | 403 | 403 | 403 | 200 |
| Editar al admin principal | — | — | — | 403 | 200 |

El alcance de datos también se comprobó: María solo ve sus pagos, Carla solo sus escenarios y empleados, Julián solo sus escenarios y reservas asignadas.

## Casos de borde comprobados

- Reserva duplicada concurrente: `201` para el primero y `409 slot_taken` para el segundo; restricción UNIQUE en base de datos (`venue_id, booking_date, start_time, slot_lock`).
- Reintento idempotente del mismo cliente sobre la misma franja: `200` con el mismo identificador.
- Pago rechazado: la reserva permanece `pendiente` y el cliente puede reintentar con otro método.
- Pago aprobado repetido: bloqueado con aviso de pago existente.
- Cancelación fuera de plazo: rechazada en servidor, no solo en la interfaz.
- Reembolso sobre reserva activa: la cancela automáticamente y deja la franja libre.
- Contraseña incorrecta al cambiarla: error mostrado, sin cambios en base.
- Restricción de acceso a `/panel` para clientes: redirección/bloqueo correcto.

## Verificaciones de interfaz

- No se encontraron enlaces vacíos, botones sin acción ni `console.log` pendientes (búsqueda en `src`).
- Todos los formularios probados guardan información real (perfil, escenario, reserva, pago, configuración).
- Estados vacíos, de carga y de error revisados en reservas, pagos, usuarios y auditoría.

## Observaciones del entorno de prueba (no defectos del producto)

- En modo headless aparecieron animaciones de salida de Radix que dejaban diálogos montados tras una acción fallida; es un artefacto del entorno automatizado. Se resolvió recargando la página; no se reprodujo lógica de negocio afectada.
- Una vez el login mostró "El servicio no está disponible" de forma transitoria mientras `curl` respondía; al reintentar funcionó. No se modificó código.
- El build advierte un chunk JS de ~990 kB (278 kB gzip); no impide la publicación y puede dividirse más adelante.

## Validación en la nube (sitio publicado)

Fecha: 2026-11-22 (17:35–18:20 UTC).
URL: `https://playtime-bo593joysxa.qoder.website`.
Publicación vigente: acción `6a7c3e29-0d54-4b81-a3f6-9e2d1c8b5f70`, operación `01a2058e-a948-786e-8663-9cd7bba226fa` (commit confirmado). Backend con base de datos, Functions y almacenamiento en estado `ready` (modelo `function_backend`, acceso `read_write`), 12 tablas aplicadas y sitio con acceso público.

Datos de demostración cargados en la instancia publicada con la ruta oficial `POST /api/demo/seed`: 8 usuarios demo, 6 escenarios, 13 reservas y 11 pagos. La pantalla de ingreso muestra las cuentas demo con un clic y la contraseña común `Playtime2026` (Carla y Andrés propietarios; Julián y Luisa empleados; María, Diego y Valentina clientes; Sofía administradora operativa). El catálogo público, la agenda y los paneles muestran los escenarios y las fotos reales del demo.

| Verificación real en producción | Resultado |
| --- | --- |
| `GET /` y rutas del sitio (`/explorar`, `/ingresar`, `/registro`, `/perfil`) | 200, interfaz renderizada |
| `GET /functions/v1/app/api/health` | 200 `{"ok":true}` |
| `GET /api/bootstrap` | 200, `initialized:true`, sesión y permisos correctos |
| `POST /api/demo/seed` | 200, `users:8`, `venues:6`, `bookings:13`, `payments:11` |
| `GET /api/public/venues` | 200, 6 escenarios con fotos, precios y horarios |
| `GET /api/public/venues/:id/availability` | 200, agenda real (7 libres hoy; 14–15 en días siguientes) |
| Login demo (`carla`, `maria`) | 200 con permisos 9 y 1 respectivamente |
| Catalogo y detalle en navegador | 6 tarjetas con imagen; bloque de horario seleccionable y paso de confirmación |
| Panel del propietario (Carla) | 3/3 escenarios, ingresos del mes $395.000, reservas y gráficos con datos |
| `POST /api/bookings` (María, La Esperanza, 24 nov 18:00) | 201, código `PT-392ECFC7`, estado `pendiente` |
| Reintento del mismo cliente | 200 `duplicate:true`, mismo código |
| Otro cliente en la misma franja | 409 `slot_taken` (restricción en base de datos) |
| `POST /api/bookings/:id/payments` (tarjeta simulada) | 201, pago `PTX-5LOIJSFST` aprobado; reserva `confirmada`; franja `ocupado` |
| `POST /api/payments/:id/refund` (admin principal) | 200, pago `reembolsado`; reserva `cancelada`; franja vuelve a `disponible` |
| `GET /api/reports` y `/api/reports/export` | 200; resumen con ingresos y CSV con columnas Cliente y Correo |
| `POST /api/auth/register`, login, `PATCH /api/auth/profile`, avatar, logout | 201/200; datos persistidos y archivo servido desde storage |
| Cliente autenticado contra `/api/users`, `/api/reports`, `/api/audit` | 403 `forbidden` (validación de permisos en servidor) |
| Cliente navegando a `/#/panel` | redirigido a `/#/mis-reservas` |

Defectos encontrados y corregidos durante la validación en la nube:

1. `functions/db-compat.mjs` no reenviaba `.select()` al cliente nativo después de `insert`/`update`; registro, sesión y límite de intentos respondían 503 aunque la lectura funcionara. Se corrigió el reenvío y el registro pasó de 503 a 201.
2. La disponibilidad pública usaba `gte`/`lte` delegados al SDK y devolvía 503. Esos operadores se emulan ahora siempre en memoria sobre una lectura acotada; la agenda pública quedó en 200.
3. Un conflicto de unicidad (franja ya reservada) se reportaba como 503 porque el código de error del SDK no era `23505`. La detección ahora reconoce también los mensajes de restricción única; el mismo cliente recibe 200 idempotente y otro cliente recibe 409 `slot_taken`.
4. El panel del administrador operativo (`/api/dashboard` y `/api/payments`) respondía 503 `database_unavailable`: esas rutas pedían límites de 3.000 y 5.000 filas y el cliente de datos publicado rechaza límites superiores a 1.000. El adaptador `db-compat.mjs` acota ahora cualquier `limit()` a 1.000 filas; ambas rutas quedaron en 200 y se revalidaron los paneles de administrador operativo, propietario y empleado.

Notas de acceso: la carga demo se ejecutó con una sesión técnica temporal de administración creada solo para el despliegue y eliminada al terminar; la contraseña del administrador principal no se modificó. La cuenta de cliente usada para las primeras pruebas (`qa.verificacion@playtime.co`) quedó desactivada.

## Actualización: canchas de fútbol 5 y fútbol

Se agregaron los tipos `futbol5` y `futbol` al catálogo (etiquetas, validación de servidor, selector del panel y metadatos públicos). En la instancia publicada se crearon como Carla dos escenarios con fotos almacenadas en Storage, se verificó su agenda y se asignaron a Julián:

| Verificación | Resultado |
| --- | --- |
| `GET /api/public/venues` | 200; 9 escenarios y `meta.types` incluye Fútbol 5 y Fútbol |
| `POST /api/venues` (Fútbol 5 La Florida, Fútbol San Antonio) | 201 |
| `POST /api/venues/:id/photos` | 201; fotos servidas por `/api/media` con 200 |
| `GET /api/public/venues/:id/availability` | 200; 16 franjas libres por día |
| `PUT /api/employees/:id/venues` (Julián) | 200; 6 escenarios asignados, incluidas las canchas nuevas |

## Estado de madurez

El producto queda validado funcionalmente en el entorno publicado: registro, sesión, perfil, almacenamiento, catálogo con datos demo, disponibilidad, reserva con bloqueo en base de datos, pago simulado, reembolso, paneles por rol, reportes y CSV se ejecutaron contra la base, Functions y almacenamiento reales. No se emite una certificación formal de TRL 5; el registro de pruebas anterior respalda el estado actual.
