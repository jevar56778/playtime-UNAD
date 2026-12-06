import { useState } from "react";
import {
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Link, navigate, parseLocation, useLocation } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate } from "@/lib/format";
import type { AvailabilityDay, Booking, Venue } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { VenueImage } from "@/components/venue-card";
import { AvailabilityPicker, type SlotSelection } from "@/components/availability-picker";
import { PaymentForm } from "@/components/payment-form";
import { ErrorNote, Field, LoadingBlock } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

interface VenueDetailResponse {
  venue: Venue;
  photos: { id: string; url: string }[];
  ownerName: string;
  availability: AvailabilityDay[];
  settings: { cancellationHours: number; bookingDaysAhead: number };
}

export function CheckoutPage({ id }: { id: string }) {
  const { user, isStaff, settings } = useAuth();
  const location = useLocation();
  const query = parseLocation(location).query;
  const initialDate = query.get("date") ?? "";
  const initialTime = query.get("time") ?? "";

  const { data, loading, error, reload } = useApi<VenueDetailResponse>(`/api/public/venues/${id}`);
  const [selection, setSelection] = useState<SlotSelection | null>(
    initialDate && initialTime
      ? {
          date: initialDate,
          startTime: initialTime,
          endTime: `${String(Number(initialTime.slice(0, 2)) + 1).padStart(2, "0")}:00`,
        }
      : null,
  );
  const [notes, setNotes] = useState("");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const venue = data?.venue;
  const policyHours = data?.settings?.cancellationHours ?? settings?.cancellationHours ?? 6;

  if (isStaff) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="pt-container py-16">
          <div className="mx-auto max-w-lg rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-8 text-center">
            <h1 className="text-xl font-extrabold text-[#173F35]">Las cuentas de gestión no realizan reservas</h1>
            <p className="mt-2 text-sm text-[#64706A]">
              Inicia sesión con una cuenta de cliente para reservar un escenario. Desde el panel puedes administrar las reservas existentes.
            </p>
            <Button className="mt-4" onClick={() => navigate("/panel/reservas")}>Ir a reservas del panel</Button>
          </div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <LoadingBlock label="Preparando tu reserva…" />
      </div>
    );
  }

  if (error || !venue) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="pt-container py-16">
          <ErrorNote message={error?.message ?? "No encontramos este escenario."} onRetry={reload} />
        </div>
      </div>
    );
  }

  const createBooking = async () => {
    if (!selection) return;
    setCreating(true);
    setCreateError(null);
    try {
      const result = await api<{ booking: Booking; duplicate?: boolean }>("/api/bookings", {
        method: "POST",
        body: { venueId: venue.id, date: selection.date, startTime: selection.startTime, notes: notes.trim() },
      });
      setBooking(result.booking);
      if (result.duplicate) {
        toast.info("Ya tenías esta reserva pendiente. Continúa con el pago.");
      } else {
        toast.success("Reserva creada. El horario quedó bloqueado.");
      }
    } catch (caught) {
      setCreateError(caught instanceof ApiError ? caught.message : "No se pudo crear la reserva.");
      if (caught instanceof ApiError && caught.code === "slot_taken") setSelection(null);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <div className="border-b border-[#D8DBD1] bg-[#E9E8DF]/50">
        <div className="pt-container flex flex-wrap items-center justify-between gap-2 py-3">
          <Link to={`/escenario/${venue.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173F35] hover:underline">
            <ArrowLeft className="size-3.5" /> Volver al escenario
          </Link>
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#64706A]">
            Paso {booking ? "2 de 2" : "1 de 2"} · {booking ? "Pago simulado" : "Confirmar horario"}
          </p>
        </div>
      </div>

      <div className="pt-container grid gap-6 py-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="min-w-0 space-y-5">
          <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5 md:p-6">
            <div className="flex gap-4">
              <div className="h-24 w-32 shrink-0 overflow-hidden rounded-xl bg-[#E9E8DF]">
                <VenueImage src={venue.photoUrl} alt={venue.name} />
              </div>
              <div className="min-w-0">
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#23866B]">{venue.typeLabel}</p>
                <h1 className="mt-1 text-xl font-extrabold text-[#173F35]">{venue.name}</h1>
                <p className="mt-1 text-xs text-[#64706A]">{venue.address} · {venue.neighborhood}</p>
                <p className="mt-2 text-sm font-bold text-[#173F35]">
                  {venue.priceLabel} <span className="text-xs font-medium text-[#64706A]">/ hora</span>
                </p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 rounded-xl bg-[#F7F8F5] p-4 sm:grid-cols-3">
              <div>
                <p className="pt-label">Fecha</p>
                <p className="mt-1 text-sm font-bold text-[#173F35]">
                  {booking ? formatDate(booking.date, "long") : selection ? formatDate(selection.date, "long") : "Por elegir"}
                </p>
              </div>
              <div>
                <p className="pt-label">Horario</p>
                <p className="mt-1 text-sm font-bold text-[#173F35]">
                  {booking ? `${booking.startTime} – ${booking.endTime}` : selection ? `${selection.startTime} – ${selection.endTime}` : "Por elegir"}
                </p>
              </div>
              <div>
                <p className="pt-label">Total</p>
                <p className="mt-1 text-sm font-extrabold text-[#23866B]">{venue.priceLabel}</p>
              </div>
            </div>

            {!booking && (
              <div className="mt-5">
                <AvailabilityPicker
                  venueId={venue.id}
                  initialDate={initialDate}
                  initialTime={initialTime}
                  selected={selection}
                  onChange={setSelection}
                />
              </div>
            )}

            {!booking && (
              <div className="mt-5">
                <Field label="Notas para el escenario (opcional)" htmlFor="booking-notes">
                  <Textarea
                    id="booking-notes"
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    maxLength={240}
                    rows={2}
                    placeholder="Ej. Llegamos 10 minutos antes, llevar petos."
                  />
                </Field>
              </div>
            )}

            {createError && <div className="mt-4"><ErrorNote message={createError} /></div>}

            {!booking ? (
              <Button
                className="mt-5 w-full bg-[#23866B] font-bold hover:bg-[#1c6f59]"
                disabled={!selection || creating}
                onClick={() => void createBooking()}
              >
                {creating ? <Loader2 className="size-4 animate-spin" /> : <CalendarCheck className="size-4" />}
                {creating ? "Bloqueando horario…" : "Confirmar reserva"}
              </Button>
            ) : (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#CBE0D6] bg-[#E3EFE9] px-4 py-3">
                <div>
                  <p className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.1em] text-[#23866B]">
                    <CheckCircle2 className="size-3.5" /> Reserva {booking.code}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4C5A54]">Horario bloqueado. Completa el pago simulado para confirmarla.</p>
                </div>
                <Link to="/mis-reservas" className="text-xs font-bold text-[#173F35] underline-offset-2 hover:underline">
                  Pagar después
                </Link>
              </div>
            )}
          </div>

          <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5">
            <p className="flex items-center gap-2 text-xs font-bold text-[#173F35]">
              <Lock className="size-4 text-[#23866B]" /> Entorno de demostración
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[#64706A]">
              Este flujo no procesa dinero real ni solicita datos financieros auténticos. Usa el selector de
              resultado para probar pagos aprobados y rechazados.{" "}
              {policyHours > 0 ? `Puedes cancelar hasta ${policyHours} horas antes del inicio.` : ""}
            </p>
          </div>
        </div>

        <aside className="min-w-0">
          <div className="sticky top-24">
            {!booking ? (
              <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-6 text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#F2F1E9] text-[#23866B]">
                  <CreditCard className="size-5" />
                </span>
                <h2 className="mt-3 text-lg font-extrabold text-[#173F35]">Pago simulado</h2>
                <p className="mt-1.5 text-sm text-[#64706A]">
                  Primero elige un horario disponible y confirma la reserva. Luego podrás simular el pago con tarjeta, PSE, Nequi o Daviplata.
                </p>
                <ul className="mt-4 space-y-2 text-left text-xs text-[#4C5A54]">
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-[#23866B]" /> Bloqueo inmediato del horario</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-[#23866B]" /> Comprobante con referencia ficticia</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="size-3.5 text-[#23866B]" /> Historial en tu perfil</li>
                </ul>
              </div>
            ) : (
              <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5 md:p-6">
                <PaymentForm
                  bookingId={booking.id}
                  amountLabel={venue.priceLabel}
                  defaultName={booking.client?.name ?? user?.fullName ?? ""}
                  defaultPhone={booking.client?.phone ?? user?.phone ?? ""}
                  onApproved={(payment) => navigate(`/pago/${payment.id}?nuevo=1`)}
                />
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
