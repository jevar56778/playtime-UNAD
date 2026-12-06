import { useState } from "react";
import {
  CalendarCheck,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  ReceiptText,
  Search,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Link, navigate, useLocation } from "@/lib/router";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

function Avatar({ photoUrl, name, size = "size-9" }: { photoUrl?: string; name: string; size?: string }) {
  return photoUrl ? (
    <img src={photoUrl} alt="" className={cn("rounded-full object-cover ring-2 ring-white/70", size)} />
  ) : (
    <span className={cn("grid place-items-center rounded-full bg-[#23866B] text-xs font-bold text-white", size)}>
      {initials(name)}
    </span>
  );
}

function NavLink({ to, active, children }: { to: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      to={to}
      className={cn(
        "rounded-full px-3.5 py-2 text-sm font-semibold transition-colors",
        active ? "bg-[#E3EFE9] text-[#173F35]" : "text-[#4C5A54] hover:bg-[#EFEEE6] hover:text-[#173F35]",
      )}
    >
      {children}
    </Link>
  );
}

export function SiteHeader() {
  const { user, isStaff, logout } = useAuth();
  const location = useLocation();
  const path = location.split("?")[0];
  const [open, setOpen] = useState(false);

  const links = [
    { to: "/explorar", label: "Explorar escenarios", show: true },
    { to: "/mis-reservas", label: "Mis reservas", show: Boolean(user && !isStaff) },
    { to: "/panel", label: "Panel", show: isStaff },
  ].filter((item) => item.show);

  const signOut = async () => {
    await logout();
    navigate("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#D8DBD1]/80 bg-[#F7F8F5]/90 backdrop-blur-md">
      <div className="pt-container flex h-[4.35rem] items-center justify-between gap-4">
        <Link to="/" className="shrink-0" aria-label="PLAYTIME inicio">
          <Brand />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {links.map((item) => (
            <NavLink key={item.to} to={item.to} active={path === item.to}>
              {item.label}
            </NavLink>
          ))}
          <span className="mx-2 inline-flex items-center gap-1.5 rounded-full border border-[#D8DBD1] bg-white px-3 py-1.5 text-xs font-semibold text-[#4C5A54]">
            <MapPin className="size-3.5 text-[#23866B]" />
            Pitalito, Huila
          </span>
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="hidden items-center gap-2 rounded-full border border-[#D8DBD1] bg-white py-1.5 pl-1.5 pr-3 text-left hover:bg-[#F2F1E9] sm:flex">
                  <Avatar photoUrl={user.photoUrl} name={user.fullName} size="size-8" />
                  <span className="leading-tight">
                    <span className="block text-xs font-bold text-[#173F35]">{user.firstName}</span>
                    <span className="block text-[0.65rem] text-[#64706A]">{user.roleLabel}</span>
                  </span>
                  <ChevronDown className="size-3.5 text-[#64706A]" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <span className="block text-sm font-semibold">{user.fullName}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{user.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => navigate("/perfil")}>
                  <UserRound /> Mi perfil
                </DropdownMenuItem>
                {!isStaff && (
                  <>
                    <DropdownMenuItem onSelect={() => navigate("/mis-reservas")}>
                      <CalendarCheck /> Mis reservas
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => navigate("/mis-pagos")}>
                      <ReceiptText /> Mis pagos
                    </DropdownMenuItem>
                  </>
                )}
                {isStaff && (
                  <DropdownMenuItem onSelect={() => navigate("/panel")}>
                    <LayoutDashboard /> Panel administrativo
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => void signOut()}>
                  <LogOut /> Cerrar sesión
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button variant="ghost" size="sm" onClick={() => navigate("/ingresar")}>
                Ingresar
              </Button>
              <Button size="sm" className="bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => navigate("/registro")}>
                Crear cuenta
              </Button>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            className="hidden md:inline-flex"
            onClick={() => navigate("/explorar")}
          >
            <Search className="size-3.5" /> Reservar
          </Button>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menú">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[19rem] bg-[#F7F8F5]">
              <SheetTitle className="px-5 pt-5 text-left text-base font-extrabold tracking-[0.14em] text-[#173F35]">
                PLAYTIME
              </SheetTitle>
              <div className="flex flex-col gap-1 px-3 py-4">
                <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#173F35] hover:bg-[#EFEEE6]" onClick={() => { setOpen(false); navigate("/explorar"); }}>
                  Explorar escenarios
                </button>
                {user && (
                  <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#173F35] hover:bg-[#EFEEE6]" onClick={() => { setOpen(false); navigate("/perfil"); }}>
                    Mi perfil
                  </button>
                )}
                {isStaff ? (
                  <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#173F35] hover:bg-[#EFEEE6]" onClick={() => { setOpen(false); navigate("/panel"); }}>
                    Panel administrativo
                  </button>
                ) : user ? (
                  <>
                    <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#173F35] hover:bg-[#EFEEE6]" onClick={() => { setOpen(false); navigate("/mis-reservas"); }}>
                      Mis reservas
                    </button>
                    <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#173F35] hover:bg-[#EFEEE6]" onClick={() => { setOpen(false); navigate("/mis-pagos"); }}>
                      Mis pagos
                    </button>
                  </>
                ) : null}
                <div className="my-2 border-t border-[#D8DBD1]" />
                {user ? (
                  <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-rose-700 hover:bg-rose-50" onClick={() => { setOpen(false); void signOut(); }}>
                    Cerrar sesión
                  </button>
                ) : (
                  <>
                    <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#173F35] hover:bg-[#EFEEE6]" onClick={() => { setOpen(false); navigate("/ingresar"); }}>
                      Ingresar
                    </button>
                    <button className="rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#23866B] hover:bg-[#E3EFE9]" onClick={() => { setOpen(false); navigate("/registro"); }}>
                      Crear cuenta
                    </button>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const { settings, demo } = useAuth();
  return (
    <footer className="mt-16 border-t border-[#D8DBD1] bg-[#173F35] text-[#E9E8DF]">
      <div className="pt-container grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Brand tone="light" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#C6D2CB]">
            Reserva canchas y escenarios deportivos en Pitalito, Huila. Disponibilidad en tiempo real,
            pago simulado y confirmación inmediata.
          </p>
          {demo?.seeded && (
            <p className="mt-4 inline-block rounded-full bg-white/10 px-3 py-1 text-[0.68rem] font-semibold text-[#C3D96F]">
              Entorno con datos de demostración
            </p>
          )}
        </div>
        <div>
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#C3D96F]">Reservas</p>
          <ul className="mt-4 space-y-2 text-sm text-[#C6D2CB]">
            <li><Link to="/explorar" className="hover:text-white">Explorar escenarios</Link></li>
            <li><Link to="/mis-reservas" className="hover:text-white">Mis reservas</Link></li>
            <li><Link to="/mis-pagos" className="hover:text-white">Mis pagos</Link></li>
            <li><Link to="/ingresar" className="hover:text-white">Iniciar sesión</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#C3D96F]">Contacto</p>
          <ul className="mt-4 space-y-2 text-sm text-[#C6D2CB]">
            <li>{settings?.supportPhone || "+57 608 555 0000"}</li>
            <li>{settings?.supportEmail || "reservas@playtime.co"}</li>
            <li>Pitalito, Huila · Colombia</li>
            <li className="text-xs text-[#94A69C]">Pagos simulados con fines de demostración.</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="pt-container flex flex-wrap items-center justify-between gap-2 py-4 text-[0.7rem] text-[#94A69C]">
          <span>© {new Date().getFullYear()} PLAYTIME. Proyecto de demostración.</span>
          <span>Reservas deportivas</span>
        </div>
      </div>
    </footer>
  );
}
