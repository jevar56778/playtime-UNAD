import { useState } from "react";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Link, navigate } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate } from "@/lib/format";
import type { AvailabilityDay, Venue } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { VenueImage } from "@/components/venue-card";
import { AvailabilityPicker, type SlotSelection } from "@/components/availability-picker";
import { ErrorNote, LoadingBlock } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface VenueDetailResponse {
  venue: Venue;
  photos: { id: string; url: string }[];
  ownerName: string;
  availability: AvailabilityDay[];
  settings: { cancellationHours: number; bookingDaysAhead: number };
}

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const DAY_LABELS: Record<number, string> = {
  1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb", 0: "Dom",
};

export function VenueDetailPage({ id }: { id: string }) {
  const { user, isStaff, settings } = useAuth();
  const { data, loading, error, reload } = useApi<VenueDetailResponse>(`/api/public/venues/${id}`);
  const [activePhoto, setActivePhoto] = useState(0);
  const [selection, setSelection] = useState<SlotSelection | null>(null);

  if (loading) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <LoadingBlock label="Cargando escenario…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="pt-container py-16">
          <ErrorNote message={error?.message ?? "No encontramos este escenario."} onRetry={reload} />
          <Button variant="outline" className="mt-4" onClick={() => navigate("/explorar")}>
            <ArrowLeft className="size-4" /> Volver a explorar
          </Button>
        </div>
      </div>
    );
  }

  const { venue, photos, ownerName } = data;
  const gallery = photos.length ? photos : venue.photoUrl ? [{ id: "cover", url: venue.photoUrl }] : [];
  const photoUrl = gallery[activePhoto]?.url ?? "";
  const policyHours = data.settings?.cancellationHours ?? settings?.cancellationHours ?? 0;

  const proceed = () => {
    if (!selection) return;
    const target = `/reservar/${venue.id}?date=${selection.date}&time=${selection.startTime}`;
    if (!user) {
      navigate(`/ingresar?next=${encodeURIComponent(target)}`);
      return;
    }
    navigate(target);
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <div className="border-b border-[#D8DBD1] bg-[#E9E8DF]/50">
        <div className="pt-container flex flex-wrap items-center gap-2 py-3 text-xs text-[#64706A]">
          <Link to="/explorar" className="inline-flex items-center gap-1 font-semibold text-[#173F35] hover:underline">
            <ArrowLeft className="size-3.5" /> Escenarios
          </Link>
          <span>/</span>
          <span className="truncate font-medium">{venue.name}</span>
        </div>
      </div>

      <div className="pt-container grid gap-8 py-8 lg:grid-cols-[1.35fr_0.65fr]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-[calc(var(--radius)+6px)] border border-[#D8DBD1] bg-[#E9E8DF]">
            <div className="aspect-[16/9]">
              <VenueImage src={photoUrl} alt={venue.name} />
            </div>
          </div>
          {gallery.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
              {gallery.map((photo, index) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setActivePhoto(index)}
                  className={cn(
                    "h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2",
                    index === activePhoto ? "border-[#23866B]" : "border-transparent opacity-75 hover:opacity-100",
                  )}
                  aria-label={`Ver foto ${index + 1}`}
                >
                  <VenueImage src={photo.url} alt="" />
                </button>
              ))}
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="inline-flex rounded-full bg-[#173F35] px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[#C3D96F]">
                {venue.typeLabel}
              </span>
              <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#173F35] md:text-4xl">{venue.name}</h1>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-[#64706A]">
                <MapPin className="size-4 text-[#23866B]" /> {venue.address} · {venue.neighborhood}, Pitalito
              </p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-extrabold text-[#173F35]">{venue.priceLabel}</p>
              <p className="text-xs font-semibold text-[#64706A]">por hora</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#D8DBD1] bg-white p-4">
              <p className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">
                <Users className="size-4 text-[#23866B]" /> Capacidad
              </p>
              <p className="mt-1.5 text-lg font-extrabold text-[#173F35]">{venue.capacity} personas</p>
            </div>
            <div className="rounded-xl border border-[#D8DBD1] bg-white p-4">
              <p className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">
                <Clock3 className="size-4 text-[#23866B]" /> Horario
              </p>
              <p className="mt-1.5 text-lg font-extrabold text-[#173F35]">{venue.openTime} – {venue.closeTime}</p>
            </div>
            <div className="rounded-xl border border-[#D8DBD1] bg-white p-4">
              <p className="flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">
                <ShieldCheck className="size-4 text-[#23866B]" /> Cancelación
              </p>
              <p className="mt-1.5 text-lg font-extrabold text-[#173F35]">
                {policyHours > 0 ? `${policyHours} h antes` : "Sin restricción"}
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5 md:p-6">
            <h2 className="text-base font-bold text-[#173F35]">Sobre el escenario</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#5D6A63]">{venue.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {DAY_ORDER.map((day) => {
                const open = venue.openDays.includes(day);
                return (
                  <span
                    key={day}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-[0.68rem] font-bold",
                      open ? "border-[#CBE0D6] bg-[#E3EFE9] text-[#173F35]" : "border-[#E1E3DA] bg-[#F7F8F5] text-[#9AA39D] line-through",
                    )}
                  >
                    {DAY_LABELS[day]}
                  </span>
                );
              })}
            </div>
            <p className="mt-4 border-t border-dashed border-[#E1E3DA] pt-3 text-xs text-[#64706A]">
              Escenario gestionado por <span className="font-semibold text-[#173F35]">{ownerName || venue.owner?.name || "PLAYTIME"}</span>.
              {policyHours > 0
                ? ` Puedes cancelar sin costo hasta ${policyHours} horas antes del inicio.`
                : " Las cancelaciones se pueden solicitar desde Mis reservas."}
            </p>
          </div>
        </div>

        <aside className="min-w-0">
          <div className="sticky top-24 space-y-4">
            <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5">
              <p className="pt-label">Reserva en línea</p>
              <p className="mt-1 text-lg font-extrabold text-[#173F35]">Elige fecha y hora</p>
              <p className="mt-1 text-xs text-[#64706A]">Agenda actualizada en tiempo real.</p>
              <div className="mt-4">
                <AvailabilityPicker
                  venueId={venue.id}
                  selected={selection}
                  onChange={setSelection}
                />
              </div>

              <div className="mt-4 rounded-xl bg-[#F7F8F5] p-4">
                {selection ? (
                  <>
                    <p className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#23866B]">
                      <CalendarCheck className="size-3.5" /> Horario elegido
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#173F35]">
                      {formatDate(selection.date, "long")}
                    </p>
                    <p className="text-sm text-[#4C5A54]">{selection.startTime} – {selection.endTime} · 1 hora</p>
                    <div className="mt-2 flex items-center justify-between border-t border-dashed border-[#D8DBD1] pt-2">
                      <span className="text-xs font-semibold text-[#64706A]">Total</span>
                      <span className="text-lg font-extrabold text-[#173F35]">{venue.priceLabel}</span>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#64706A]">
                    Toca un bloque disponible en la agenda para continuar.
                  </p>
                )}
                <Button
                  className="mt-3 w-full bg-[#23866B] font-bold hover:bg-[#1c6f59]"
                  disabled={!selection || isStaff}
                  onClick={proceed}
                >
                  {isStaff ? "Las cuentas de gestión no reservan" : user ? "Continuar a la reserva" : "Ingresar y reservar"}
                </Button>
                {!user && (
                  <p className="mt-2 text-center text-[0.66rem] text-[#64706A]">
                    ¿Aún no tienes cuenta?{" "}
                    <Link to="/registro" className="font-semibold text-[#23866B] hover:underline">Regístrate gratis</Link>
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-[var(--radius)] border border-[#CBE0D6] bg-[#E3EFE9] p-4">
              <p className="flex items-center gap-2 text-xs font-bold text-[#173F35]">
                <CheckCircle2 className="size-4 text-[#23866B]" /> Pago 100% simulado
              </p>
              <p className="mt-1.5 text-[0.7rem] leading-relaxed text-[#4C5A54]">
                Tarjeta, PSE, Nequi y Daviplata se procesan como demostración. No ingreses datos bancarios reales.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
