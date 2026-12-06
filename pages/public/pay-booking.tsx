import { ArrowLeft, CheckCircle2, CreditCard } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Link, navigate } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { VenueImage } from "@/components/venue-card";
import { PaymentForm } from "@/components/payment-form";
import { BookingStatusBadge, ErrorNote, LoadingBlock } from "@/components/shared";

export function PayBookingPage({ id }: { id: string }) {
  const { user, isStaff } = useAuth();
  const { data, loading, error, reload } = useApi<{ booking: Booking }>(`/api/bookings/${id}`);

  if (loading) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <LoadingBlock label="Cargando reserva…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="pt-container py-16">
          <ErrorNote message={error?.message ?? "No encontramos la reserva."} onRetry={reload} />
          <ButtonRow />
        </div>
      </div>
    );
  }

  const booking = data.booking;
  const owner = booking.clientId === user?.id;
  const canPay = owner && booking.status === "pendiente" && !isStaff;
  const approvedPayment = booking.payments?.find((payment) => payment.status === "aprobado");

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <div className="pt-container max-w-4xl py-8 md:py-10">
        <Link to="/mis-reservas" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#173F35] hover:underline">
          <ArrowLeft className="size-3.5" /> Volver a mis reservas
        </Link>

        <div className="mt-4 grid gap-5 md:grid-cols-[1fr_0.9fr]">
          <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="pt-label">Reserva</p>
                <h1 className="text-xl font-extrabold text-[#173F35]">{booking.code}</h1>
              </div>
              <BookingStatusBadge status={booking.status} label={booking.statusLabel} />
            </div>

            <div className="mt-4 overflow-hidden rounded-xl border border-[#E1E3DA]">
              <div className="aspect-[16/9] bg-[#E9E8DF]">
                <VenueImage src={booking.venue?.photoUrl ?? ""} alt={booking.venue?.name ?? ""} />
              </div>
            </div>

            <div className="mt-4 space-y-2 text-sm">
              <p className="font-bold text-[#173F35]">{booking.venue?.name}</p>
              <p className="text-xs text-[#64706A]">{booking.venue?.address} · {booking.venue?.neighborhood}</p>
              <div className="mt-3 grid gap-2 rounded-lg bg-[#F7F8F5] p-3 text-xs sm:grid-cols-2">
                <p><span className="font-bold text-[#4C5A54]">Fecha:</span> {formatDate(booking.date, "long")}</p>
                <p><span className="font-bold text-[#4C5A54]">Hora:</span> {booking.startTime} – {booking.endTime}</p>
                <p><span className="font-bold text-[#4C5A54]">Cliente:</span> {booking.client?.name}</p>
                <p><span className="font-bold text-[#4C5A54]">Total:</span> {booking.priceLabel}</p>
              </div>
              {booking.notes && <p className="text-xs text-[#64706A]">Notas: {booking.notes}</p>}
            </div>

            {approvedPayment && (
              <div className="mt-4 rounded-lg border border-[#CBE0D6] bg-[#E3EFE9] p-3 text-xs text-[#173F35]">
                <p className="flex items-center gap-1.5 font-bold">
                  <CheckCircle2 className="size-3.5 text-[#23866B]" /> Esta reserva ya tiene un pago aprobado
                </p>
                <Link to={`/pago/${approvedPayment.id}`} className="mt-1 inline-block font-semibold text-[#23866B] hover:underline">
                  Ver comprobante {approvedPayment.reference}
                </Link>
              </div>
            )}
          </div>

          <div className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-5">
            {canPay ? (
              <PaymentForm
                bookingId={booking.id}
                amountLabel={booking.priceLabel}
                defaultName={booking.client?.name ?? user?.fullName ?? ""}
                defaultPhone={booking.client?.phone ?? user?.phone ?? ""}
                onApproved={(payment) => navigate(`/pago/${payment.id}?nuevo=1`)}
              />
            ) : (
              <div className="text-center">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-[#F2F1E9] text-[#23866B]">
                  <CreditCard className="size-5" />
                </span>
                <h2 className="mt-3 text-lg font-extrabold text-[#173F35]">
                  {approvedPayment ? "Pago completado" : "No se puede pagar esta reserva"}
                </h2>
                <p className="mt-1.5 text-sm text-[#64706A]">
                  {approvedPayment
                    ? "La reserva ya está confirmada. Puedes ver el comprobante en Mis pagos."
                    : booking.status === "pendiente"
                      ? "Solo el cliente titular puede completar este pago."
                      : "El estado actual de la reserva no admite pagos."}
                </p>
                {!approvedPayment && booking.status === "pendiente" && !owner && (
                  <p className="mt-2 text-xs text-[#8A948F]">Inicia sesión con la cuenta que creó la reserva.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ButtonRow() {
  return (
    <Link to="/mis-reservas">
      <button className="mt-4 rounded-md border border-[#D8DBD1] bg-white px-4 py-2 text-sm font-semibold text-[#173F35] hover:bg-[#F2F1E9]">
        Volver a mis reservas
      </button>
    </Link>
  );
}
