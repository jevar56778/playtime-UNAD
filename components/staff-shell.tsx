import { useState, type ReactNode } from "react";
import {
  BarChart3,
  CalendarDays,
  ClipboardList,
  Database,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  ReceiptText,
  Settings,
  ShieldCheck,
  Store,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Link, navigate, useLocation } from "@/lib/router";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  show: boolean;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

function useNavigation(): NavGroup[] {
  const { can, hasRole } = useAuth();
  return [
    {
      title: "Operación",
      items: [
        { to: "/panel", label: "Resumen", icon: LayoutDashboard, show: true },
        { to: "/panel/reservas", label: "Reservas", icon: CalendarDays, show: can("bookings.read") },
        { to: "/panel/escenarios", label: "Escenarios", icon: Store, show: can("venues.read") },
        { to: "/panel/empleados", label: "Empleados", icon: UserCog, show: hasRole("propietario", "admin_principal", "admin_operativo") && can("users.write") },
      ],
    },
    {
      title: "Administración",
      items: [
        { to: "/panel/usuarios", label: "Usuarios", icon: Users, show: can("users.read") },
        { to: "/panel/pagos", label: "Pagos", icon: ReceiptText, show: can("payments.read") },
        { to: "/panel/reportes", label: "Reportes", icon: BarChart3, show: can("reports.read") },
      ],
    },
    {
      title: "Sistema",
      items: [
        { to: "/panel/auditoria", label: "Auditoría", icon: ClipboardList, show: can("audit.read") },
        { to: "/panel/configuracion", label: "Configuración", icon: Settings, show: can("settings.read") },
        { to: "/panel/permisos", label: "Roles y permisos", icon: ShieldCheck, show: hasRole("admin_principal") },
        { to: "/panel/demo", label: "Datos demo", icon: Database, show: hasRole("admin_principal") },
      ],
    },
  ];
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { user, can, logout } = useAuth();
  const location = useLocation();
  const path = location.split("?")[0];
  const groups = useNavigation();

  const signOut = async () => {
    await logout();
    navigate("/");
  };

  return (
    <div className="flex h-full flex-col bg-[#173F35] text-[#E9E8DF]">
      <div className="px-6 pb-5 pt-6">
        <Link to="/" aria-label="Ir al sitio" className="inline-block">
          <Brand tone="light" />
        </Link>
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5">
          <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#C3D96F]">Sesión activa</p>
          <p className="mt-1 truncate text-sm font-semibold text-white">{user?.fullName}</p>
          <p className="text-[0.7rem] text-[#A9BFB4]">{user?.roleLabel}</p>
        </div>
      </div>

      <nav className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {groups.map((group) => {
          const items = group.items.filter((item) => item.show);
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <p className="px-3 pb-1.5 text-[0.6rem] font-bold uppercase tracking-[0.18em] text-[#7F9A8E]">{group.title}</p>
              <div className="space-y-0.5">
                {items.map((item) => {
                  const active = path === item.to || (item.to !== "/panel" && path.startsWith(item.to));
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={onNavigate}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[0.82rem] font-semibold transition-colors",
                        active
                          ? "bg-white/12 text-white"
                          : "text-[#BDCFC6] hover:bg-white/5 hover:text-white",
                      )}
                    >
                      {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[#C3D96F]" />}
                      <item.icon className={cn("size-4", active ? "text-[#C3D96F]" : "text-[#8FAA9E] group-hover:text-[#C3D96F]")} />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-white/10 px-3 py-4">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[0.82rem] font-semibold text-[#BDCFC6] hover:bg-white/5 hover:text-white"
        >
          <ExternalLink className="size-4 text-[#8FAA9E]" /> Ver sitio público
        </Link>
        <button
          onClick={() => void signOut()}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[0.82rem] font-semibold text-[#E5B2A8] hover:bg-rose-500/10 hover:text-rose-200"
        >
          <LogOut className="size-4" /> Cerrar sesión
        </button>
        <div className="mt-2 flex items-center gap-2 px-3">
          <span className="grid size-8 place-items-center rounded-full bg-[#C3D96F] text-[0.65rem] font-extrabold text-[#173F35]">
            {initials(user?.fullName ?? "PT")}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[0.72rem] font-semibold text-white">{user?.email}</p>
            <p className="text-[0.62rem] text-[#8FAA9E]">PLAYTIME · Pitalito</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function StaffShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-[#F7F8F5]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[16.5rem] lg:block">
        <SidebarNav />
      </aside>

      <div className="lg:pl-[16.5rem]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-[#D8DBD1] bg-[#F7F8F5]/95 px-4 backdrop-blur lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" size="icon" aria-label="Abrir menú del panel">
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[17.5rem] border-0 p-0">
                <SheetTitle className="sr-only">Menú administrativo</SheetTitle>
                <SidebarNav onNavigate={() => setOpen(false)} />
              </SheetContent>
            </Sheet>
            <Link to="/panel" className="flex items-center gap-2">
              <Brand compact />
            </Link>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <span className="pt-label">Panel administrativo</span>
            <span className="h-1 w-1 rounded-full bg-[#C3D96F]" />
            <span className="text-xs font-semibold text-[#173F35]">{user?.roleLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden rounded-full border border-[#CBE0D6] bg-[#E3EFE9] px-3 py-1 text-[0.68rem] font-bold text-[#173F35] sm:inline-flex">
              Pitalito, Huila
            </span>
            <button
              className="flex items-center gap-2 rounded-full border border-[#D8DBD1] bg-white py-1.5 pl-1.5 pr-3 hover:bg-[#F2F1E9]"
              onClick={() => navigate("/perfil")}
            >
              <span className="grid size-8 place-items-center rounded-full bg-[#23866B] text-[0.65rem] font-extrabold text-white">
                {initials(user?.fullName ?? "PT")}
              </span>
              <span className="hidden text-left sm:block">
                <span className="block text-xs font-bold text-[#173F35]">{user?.firstName}</span>
                <span className="block text-[0.62rem] text-[#64706A]">Mi perfil</span>
              </span>
            </button>
          </div>
        </header>

        <main className="min-w-0 px-4 py-6 md:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[86rem]">{children}</div>
        </main>
      </div>
    </div>
  );
}
