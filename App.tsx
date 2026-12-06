import { useEffect, type ReactNode } from "react";
import { Lock, ShieldAlert } from "lucide-react";
import { AuthProvider, useAuth } from "@/lib/auth";
import { Link, matchPath, navigate, parseLocation, useLocation } from "@/lib/router";
import { SiteHeader } from "@/components/site-header";
import { StaffShell } from "@/components/staff-shell";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { LandingPage } from "@/pages/public/landing";
import { ExplorePage } from "@/pages/public/explore";
import { VenueDetailPage } from "@/pages/public/venue-detail";
import { CheckoutPage } from "@/pages/public/checkout";
import { PayBookingPage } from "@/pages/public/pay-booking";
import { ReceiptPage } from "@/pages/public/receipt";
import { LoginPage } from "@/pages/auth/login";
import { RegisterPage } from "@/pages/auth/register";
import { SetupPage } from "@/pages/auth/setup";
import { MyBookingsPage } from "@/pages/client/my-bookings";
import { MyPaymentsPage } from "@/pages/client/my-payments";
import { ProfilePage } from "@/pages/client/profile";
import { DashboardPage } from "@/pages/staff/dashboard";
import { StaffBookingsPage } from "@/pages/staff/reservas";
import { StaffVenuesPage } from "@/pages/staff/escenarios";
import { StaffEmployeesPage } from "@/pages/staff/empleados";
import { StaffUsersPage } from "@/pages/staff/usuarios";
import { StaffPaymentsPage } from "@/pages/staff/pagos";
import { StaffReportsPage } from "@/pages/staff/reportes";
import { StaffAuditPage } from "@/pages/staff/auditoria";
import { StaffSettingsPage } from "@/pages/staff/configuracion";
import { StaffPermissionsPage } from "@/pages/staff/permisos";
import { StaffDemoPage } from "@/pages/staff/demo";

function FullScreenLoader({ label = "Cargando PLAYTIME…" }: { label?: string }) {
  return (
    <div className="grid min-h-dvh place-items-center bg-[#F7F8F5]">
      <div className="flex flex-col items-center gap-4">
        <Brand />
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="size-4 animate-spin rounded-full border-2 border-[#23866B] border-t-transparent" />
          {label}
        </div>
      </div>
    </div>
  );
}

function NoAccess({ message }: { message: string }) {
  return (
    <div className="mx-auto max-w-lg rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-8 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#E9E8DF] text-[#173F35]">
        <Lock className="size-5" />
      </span>
      <h1 className="mt-4 text-xl font-extrabold text-[#173F35]">Acceso restringido</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <Button asChild className="mt-5">
        <Link to="/panel">Volver al resumen</Link>
      </Button>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <main className="pt-container grid min-h-[60vh] place-items-center py-16">
        <div className="max-w-md text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-[#E9E8DF] text-[#23866B]">
            <ShieldAlert className="size-6" />
          </span>
          <p className="mt-4 text-5xl font-black tracking-tight text-[#173F35]">404</p>
          <h1 className="mt-1 text-xl font-bold text-[#173F35]">Esta página no existe</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            El enlace puede estar mal escrito o la página cambió de lugar. Vuelve al inicio o explora los escenarios disponibles.
          </p>
          <div className="mt-5 flex justify-center gap-2">
            <Button asChild>
              <Link to="/">Ir al inicio</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/explorar">Explorar escenarios</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}

const TITLES: { pattern: RegExp; title: string }[] = [
  { pattern: /^\/$/, title: "Reservas deportivas" },
  { pattern: /^\/explorar/, title: "Explorar escenarios" },
  { pattern: /^\/escenario\//, title: "Detalle del escenario" },
  { pattern: /^\/reservar\//, title: "Confirmar reserva" },
  { pattern: /^\/pagar\//, title: "Pago simulado" },
  { pattern: /^\/pago\//, title: "Comprobante de pago" },
  { pattern: /^\/ingresar/, title: "Ingresar" },
  { pattern: /^\/registro/, title: "Crear cuenta" },
  { pattern: /^\/configuracion-inicial/, title: "Configuración inicial" },
  { pattern: /^\/mis-reservas/, title: "Mis reservas" },
  { pattern: /^\/mis-pagos/, title: "Mis pagos" },
  { pattern: /^\/perfil/, title: "Mi perfil" },
  { pattern: /^\/panel$/, title: "Panel · Resumen" },
  { pattern: /^\/panel\/reservas/, title: "Panel · Reservas" },
  { pattern: /^\/panel\/escenarios/, title: "Panel · Escenarios" },
  { pattern: /^\/panel\/empleados/, title: "Panel · Empleados" },
  { pattern: /^\/panel\/usuarios/, title: "Panel · Usuarios" },
  { pattern: /^\/panel\/pagos/, title: "Panel · Pagos" },
  { pattern: /^\/panel\/reportes/, title: "Panel · Reportes" },
  { pattern: /^\/panel\/auditoria/, title: "Panel · Auditoría" },
  { pattern: /^\/panel\/configuracion/, title: "Panel · Configuración" },
  { pattern: /^\/panel\/permisos/, title: "Panel · Roles y permisos" },
  { pattern: /^\/panel\/demo/, title: "Panel · Datos demo" },
];

function AppRoutes() {
  const { loading, initialized, user, isStaff, can, hasRole } = useAuth();
  const location = useLocation();
  const { path } = parseLocation(location);

  useEffect(() => {
    if (loading) return;
    if (!initialized && path !== "/configuracion-inicial") {
      navigate("/configuracion-inicial", { replace: true });
    }
  }, [loading, initialized, path]);

  useEffect(() => {
    if (loading) return;
    const needsSession = path.startsWith("/panel") || path === "/perfil" || path === "/mis-reservas" || path === "/mis-pagos";
    if (needsSession && !user) {
      navigate(`/ingresar?next=${encodeURIComponent(path)}`, { replace: true });
    }
  }, [loading, user, path]);

  useEffect(() => {
    if (loading || !user) return;
    if (path.startsWith("/panel") && !isStaff) {
      navigate("/mis-reservas", { replace: true });
    }
  }, [loading, user, isStaff, path]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    const found = TITLES.find((entry) => entry.pattern.test(path));
    document.title = `${found?.title ?? "Página no encontrada"} · PLAYTIME`;
  }, [path]);

  if (loading) return <FullScreenLoader />;

  if (!initialized) {
    return path === "/configuracion-inicial" ? <SetupPage /> : <FullScreenLoader label="Preparando la configuración inicial…" />;
  }

  const needsSession = path.startsWith("/panel") || path === "/perfil" || path === "/mis-reservas" || path === "/mis-pagos";
  if (needsSession && !user) return <FullScreenLoader label="Redirigiendo al inicio de sesión…" />;
  if (path.startsWith("/panel") && !isStaff) return <FullScreenLoader label="Verificando tu acceso…" />;

  if (path === "/panel") {
    return (
      <StaffShell>
        <DashboardPage />
      </StaffShell>
    );
  }

  if (path.startsWith("/panel/")) {
    let page: ReactNode;
    switch (path) {
      case "/panel/reservas":
        page = can("bookings.read") ? (
          <StaffBookingsPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar reservas." />
        );
        break;
      case "/panel/escenarios":
        page = can("venues.read") ? (
          <StaffVenuesPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar escenarios." />
        );
        break;
      case "/panel/empleados":
        page =
          hasRole("admin_principal", "admin_operativo", "propietario") && can("users.write") ? (
            <StaffEmployeesPage />
          ) : (
            <NoAccess message="Solo propietarios y administradores pueden gestionar empleados." />
          );
        break;
      case "/panel/usuarios":
        page = can("users.read") ? (
          <StaffUsersPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar usuarios." />
        );
        break;
      case "/panel/pagos":
        page = can("payments.read") ? (
          <StaffPaymentsPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar pagos." />
        );
        break;
      case "/panel/reportes":
        page = can("reports.read") ? (
          <StaffReportsPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar reportes." />
        );
        break;
      case "/panel/auditoria":
        page = can("audit.read") ? (
          <StaffAuditPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar la auditoría." />
        );
        break;
      case "/panel/configuracion":
        page = can("settings.read") ? (
          <StaffSettingsPage />
        ) : (
          <NoAccess message="Tu rol no tiene permiso para consultar la configuración." />
        );
        break;
      case "/panel/permisos":
        page = hasRole("admin_principal") ? (
          <StaffPermissionsPage />
        ) : (
          <NoAccess message="Solo el administrador principal puede administrar roles y permisos." />
        );
        break;
      case "/panel/demo":
        page = hasRole("admin_principal") ? (
          <StaffDemoPage />
        ) : (
          <NoAccess message="Solo el administrador principal puede gestionar los datos de demostración." />
        );
        break;
      default:
        page = <NoAccess message="La sección solicitada no existe en el panel." />;
    }
    return <StaffShell>{page}</StaffShell>;
  }

  if (path === "/perfil") {
    if (isStaff) {
      return (
        <StaffShell>
          <div className="mx-auto max-w-4xl">
            <ProfilePage />
          </div>
        </StaffShell>
      );
    }
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <main className="pt-container max-w-4xl py-8">
          <ProfilePage />
        </main>
      </div>
    );
  }

  if (path === "/") return <LandingPage />;
  if (path === "/explorar") return <ExplorePage />;
  if (path === "/ingresar") return <LoginPage />;
  if (path === "/registro") return <RegisterPage />;
  if (path === "/configuracion-inicial") return <SetupPage />;
  if (path === "/mis-reservas") return <MyBookingsPage />;
  if (path === "/mis-pagos") return <MyPaymentsPage />;

  const venueMatch = matchPath("/escenario/:id", path);
  if (venueMatch) return <VenueDetailPage id={venueMatch.id} />;

  const checkoutMatch = matchPath("/reservar/:id", path);
  if (checkoutMatch) return <CheckoutPage id={checkoutMatch.id} />;

  const payMatch = matchPath("/pagar/:bookingId", path);
  if (payMatch) return <PayBookingPage id={payMatch.bookingId} />;

  const receiptMatch = matchPath("/pago/:id", path);
  if (receiptMatch) return <ReceiptPage id={receiptMatch.id} />;

  return <NotFoundPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
      <Toaster position="top-right" richColors closeButton />
    </AuthProvider>
  );
}
