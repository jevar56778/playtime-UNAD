import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  MapPin,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { navigate } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate } from "@/lib/format";
import type { PublicVenueMeta, Venue } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { VenueCard, VenueImage } from "@/components/venue-card";
import { LoadingBlock } from "@/components/shared";

interface PublicVenues {
  items: Venue[];
  meta: PublicVenueMeta;
}

const STEPS = [
  {
    icon: MapPin,
    title: "Encuentra tu escenario",
    text: "Filtra por deporte, barrio, precio y disponibilidad en Pitalito.",
  },
  {
    icon: Clock3,
    title: "Elige fecha y hora",
    text: "Consulta la agenda real y bloquea el horario que quieres jugar.",
  },
  {
    icon: Wallet,
    title: "Paga y confirma",
    text: "Simula el pago con tarjeta, PSE, Nequi o Daviplata y recibe tu comprobante.",
  },
];

export function LandingPage() {
  const { user, isStaff, settings, demo } = useAuth();
  const { data, loading } = useApi<PublicVenues>("/api/public/venues");
  const venues = data?.items ?? [];
  const featured = venues.slice(0, 3);
  const hero = venues[0];

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <section className="pt-hero">
        <div className="pt-container grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#C3D96F]">
              <Sparkles className="size-3.5" /> Pitalito · Huila
            </span>
            <h1 className="pt-display mt-5 text-5xl text-white sm:text-6xl lg:text-[4.4rem]">
              Reservas
              <br />
              <span className="text-[#C3D96F]">deportivas</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#C9D6CF] md:text-lg">
              Canchas sintéticas, coliseos y escenarios deportivos de Pitalito en un solo lugar.
              Disponibilidad en tiempo real, reserva en minutos y pago simulado seguro.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Button
                size="lg"
                className="h-12 rounded-full bg-[#C3D96F] px-6 text-sm font-extrabold text-[#173F35] hover:bg-[#d4e883]"
                onClick={() => navigate("/explorar")}
              >
                Explorar escenarios <ArrowRight className="size-4" />
              </Button>
              {!user && (
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/25 bg-transparent px-6 text-sm font-bold text-white hover:bg-white/10 hover:text-white"
                  onClick={() => navigate("/registro")}
                >
                  Crear mi cuenta
                </Button>
              )}
              {user && (
                <Button
                  size="lg"
                  variant="outline"
                  className="h-12 rounded-full border-white/25 bg-transparent px-6 text-sm font-bold text-white hover:bg-white/10 hover:text-white"
                  onClick={() => navigate(isStaff ? "/panel" : "/mis-reservas")}
                >
                  {isStaff ? "Ir al panel" : "Ver mis reservas"}
                </Button>
              )}
            </div>
            <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-white/10 pt-6">
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#9FB5AA]">Escenarios</dt>
                <dd className="mt-1 text-2xl font-extrabold text-white">{data?.meta.total ?? 6}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#9FB5AA]">Deportes</dt>
                <dd className="mt-1 text-2xl font-extrabold text-white">{data?.meta.types.length ?? 6}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#9FB5AA]">Pago</dt>
                <dd className="mt-1 text-2xl font-extrabold text-white">4 medios</dd>
              </div>
            </dl>
          </div>

          <div className="relative">
            <div className="overflow-hidden rounded-[calc(var(--radius)+10px)] border border-white/15 bg-white/10 shadow-2xl">
              <div className="aspect-[5/4]">
                {hero ? (
                  <VenueImage src={hero.photoUrl} alt={hero.name} />
                ) : (
                  <div className="grid h-full place-items-center bg-[#1B4A3E] text-4xl font-black tracking-[0.2em] text-[#C3D96F]">
                    PLAYTIME
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between gap-3 bg-[#102E27]/95 px-4 py-3 backdrop-blur">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">{hero?.name ?? "Cancha La Esperanza"}</p>
                  <p className="text-[0.7rem] text-[#A9BFB4]">
                    {hero ? `${hero.neighborhood} · ${hero.typeLabel}` : "Pitalito, Huila"}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#C3D96F] px-3 py-1.5 text-[0.7rem] font-extrabold text-[#173F35]">
                  {hero?.priceLabel ?? "$ 80.000"} / h
                </span>
              </div>
            </div>

            <div className="absolute -bottom-6 -left-4 hidden w-[15rem] rounded-2xl border border-[#D8DBD1] bg-white p-4 shadow-xl sm:block">
              <div className="flex items-center gap-2">
                <span className="grid size-9 place-items-center rounded-full bg-[#E3EFE9] text-[#23866B]">
                  <CalendarCheck className="size-4" />
                </span>
                <div>
                  <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Próximo cupo</p>
                  <p className="text-sm font-bold text-[#173F35]">
                    {hero?.nextSlot ? `${formatDate(hero.nextSlot.date, "short")} · ${hero.nextSlot.startTime}` : "Consulta la agenda"}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 text-[0.68rem] font-semibold text-[#23866B]">
                <CheckCircle2 className="size-3.5" /> Confirmación inmediata
              </p>
            </div>
          </div>
        </div>
      </section>

      {settings?.siteNotice && (
        <div className="border-b border-[#D8DBD1] bg-[#E9E8DF]">
          <div className="pt-container flex items-center gap-2 py-2.5 text-xs font-semibold text-[#4C5A54]">
            <BadgeCheck className="size-4 shrink-0 text-[#23866B]" />
            {settings.siteNotice}
          </div>
        </div>
      )}

      <section className="pt-container py-14 md:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="pt-label mb-2">Escenarios destacados</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#173F35] md:text-3xl">
              Tu próxima cancha está aquí
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#64706A]">
              Espacios verificados con agenda en línea. Compara precios, revisa horarios y reserva sin llamadas.
            </p>
          </div>
          <Button variant="outline" className="rounded-full" onClick={() => navigate("/explorar")}>
            Ver todos <ArrowRight className="size-4" />
          </Button>
        </div>

        {loading ? (
          <LoadingBlock label="Cargando escenarios…" />
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((venue) => (
              <VenueCard key={venue.id} venue={venue} />
            ))}
          </div>
        )}
      </section>

      <section className="bg-[#E9E8DF]/70 pt-grain">
        <div className="pt-container py-14 md:py-18">
          <div className="max-w-2xl">
            <p className="pt-label mb-2">Cómo funciona</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#173F35] md:text-3xl">
              De la idea al partido en tres pasos
            </h2>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="rounded-[var(--radius)] border border-[#D2D5C8] bg-[#F7F8F5] p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-xl bg-[#173F35] text-[#C3D96F]">
                    <step.icon className="size-5" />
                  </span>
                  <span className="text-3xl font-black text-[#173F35]/10">0{index + 1}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-[#173F35]">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#5D6A63]">{step.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-3 rounded-[var(--radius)] border border-[#CBE0D6] bg-[#E3EFE9] px-5 py-4">
            <ShieldCheck className="size-5 text-[#173F35]" />
            <p className="flex-1 text-sm font-semibold text-[#173F35]">
              Los pagos de esta demostración son simulados: no se procesan datos bancarios reales.
            </p>
            {demo?.seeded && (
              <span className="rounded-full bg-[#173F35] px-3 py-1 text-[0.65rem] font-bold text-[#C3D96F]">
                Cuentas demo disponibles
              </span>
            )}
          </div>
        </div>
      </section>

      <section className="pt-container py-14 md:py-20">
        <div className="grid items-center gap-8 rounded-[calc(var(--radius)+8px)] border border-[#D8DBD1] bg-white p-6 md:grid-cols-[1.2fr_0.8fr] md:p-10">
          <div>
            <p className="pt-label mb-2">¿Administras un escenario?</p>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#173F35] md:text-3xl">
              Gestiona agenda, empleados e ingresos desde un solo panel
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#5D6A63]">
              Propietarios y administradores controlan escenarios, reservas, pagos y reportes con permisos
              separados para cada rol. Los empleados ven únicamente los escenarios asignados.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="rounded-full bg-[#F2F1E9] px-3 py-1.5 text-xs font-semibold text-[#4C5A54]">Panel por rol</span>
              <span className="rounded-full bg-[#F2F1E9] px-3 py-1.5 text-xs font-semibold text-[#4C5A54]">Reportes y auditoría</span>
              <span className="rounded-full bg-[#F2F1E9] px-3 py-1.5 text-xs font-semibold text-[#4C5A54]">Ingresos simulados</span>
            </div>
          </div>
          <div className="rounded-[var(--radius)] bg-[#173F35] p-6 text-[#E9E8DF]">
            <p className="text-[0.62rem] font-bold uppercase tracking-[0.16em] text-[#C3D96F]">Acceso administrativo</p>
            <p className="mt-2 text-lg font-bold text-white">
              {user ? `Hola, ${user.firstName}. Tu sesión está activa.` : "Ingresa con una cuenta de gestión"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#B7C9C0]">
              {demo?.seeded
                ? "Usa las cuentas de demostración para probar cada rol desde la pantalla de ingreso."
                : "Solicita credenciales al administrador principal de la plataforma."}
            </p>
            <Button
              className="mt-4 w-full rounded-full bg-[#C3D96F] font-extrabold text-[#173F35] hover:bg-[#d4e883]"
              onClick={() => navigate(user ? (isStaff ? "/panel" : "/perfil") : "/ingresar")}
            >
              {user ? "Continuar" : "Ingresar ahora"}
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
