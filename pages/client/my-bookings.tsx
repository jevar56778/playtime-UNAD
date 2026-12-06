import { useMemo, useState } from "react";
import {
  CalendarDays,
  CreditCard,
  Loader2,
  MapPin,
  ReceiptText,
  Search,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Link, navigate } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate, formatDateTime, todayBogota } from "@/lib/format";
import type { Booking } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { VenueImage } from "@/components/venue-card";
import {
  BookingStatusBadge,
  EmptyState,
  ErrorNote,
  LoadingBlock,
  PageHeader,
  PaymentStatusBadge,
  StatCard,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

const FILTERS = [
  { value: "", label: "Todas" },
  { value: "pendiente", label: "Pendientes" },
  { value: "confirmada", label: "Confirmadas" },
  { value: "finalizada", label: "Finalizadas" },
  { value: "cancelada", label: "Canceladas" },
];

export function MyBookingsPage() {
  const { user, settings } = useAuth();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [reason, setReason] = useState("");
  const [working, setWorking] = useState(false);

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (query) params.set("q", query);
  const path = `/api/bookings${params.toString() ? `?${params}` : ""}`;
  const { data, loading, error, reload } = useApi<{ items: Booking[] }>(path);
  const bookings = data?.items ?? [];

  const today = todayBogota();
  const upcoming = useMemo(
    () => bookings.filter((booking) => ["pendiente", "confirmada"].includes(booking.status) && booking.date >= today),
    [bookings, today],
  );
  const pending = bookings.filter((booking) => booking.status === "pendiente").length;
  const spent = bookings
    .flatMap((booking) => booking.payments ?? [])
    .filter((payment) => payment.status === "aprobado")
    .reduce((total, payment) => total + payment.amount, 0);

  const cancelBooking = async () => {
    if (!cancelling) return;
    setWorking(true);
    try {
      await api(`/api/bookings/${cancelling.id}/cancel`, {
        method: "POST",
        body: { reason: reason.trim() || "Cancelación solicitada por el cliente" },
      });
      toast.success("Reserva cancelada. Si tenía pago aprobado, quedó marcado como reembolsado.");
      setCancelling(null);
      setReason("");
      reload();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo cancelar la reserva.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <div className="pt-container py-8">
        <PageHeader
          eyebrow="Mi actividad"
          title={`Reservas de ${user?.firstName ?? "cliente"}`}
          description="Consulta el estado de tus reservas, paga pendientes, cancela según las reglas y descarga comprobantes."
          action={
            <Link to="/explorar">
              <Button className="bg-[#23866B] font-bold hover:bg-[#1c6f59]">
                <CalendarDays className="size-4" /> Reservar otra cancha
              </Button>
            </Link>
          }
        />

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <StatCard label="Próximas reservas" value={upcoming.length} hint="Pendientes o confirmadas desde hoy" icon={CalendarDays} tone="dark" />
          <StatCard label="Pendientes de pago" value={pending} hint="Completa el pago simulado" icon={CreditCard} tone="lime" />
          <StatCard label="Total pagado" value={`$ ${new Intl.NumberFormat("es-CO").format(spent)}`} hint="Solo pagos aprobados" icon={ReceiptText} tone="emerald" />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setStatus(filter.value)}
                className={cn(
                  "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors",
                  status === filter.value
                    ? "border-[#173F35] bg-[#173F35] text-white"
                    : "border-[#D8DBD1] bg-white text-[#4C5A54] hover:border-[#23866B]",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              setQuery(search.trim());
            }}
          >
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[#8A948F]" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar por escenario…"
                className="h-9 w-52 pl-8 text-xs"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">Buscar</Button>
          </form>
        </div>

        <p className="mt-3 text-xs text-[#64706A]">
          {settings && settings.cancellationHours > 0
            ? `Puedes cancelar sin costo hasta ${settings.cancellationHours} horas antes del inicio. `
            : "Puedes cancelar desde aquí mientras la reserva esté activa. "}
          Si ya pagaste, el valor se marca como reembolsado en el entorno simulado.
        </p>

        <div className="mt-5">
          {error && <ErrorNote message={error.message} onRetry={reload} />}
          {loading ? (
            <LoadingBlock label="Consultando tus reservas…" />
          ) : bookings.length ? (
            <div className="space-y-3">
              {bookings.map((booking) => {
                const payment = booking.latestPayment;
                const active = ["pendiente", "confirmada"].includes(booking.status) && booking.date >= today;
                return (
                  <article key={booking.id} className="rounded-[var(--radius)] border border-[#D8DBD1] bg-white p-4 md:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row">
                      <div className="h-28 w-full shrink-0 overflow-hidden rounded-xl bg-[#E9E8DF] sm:h-24 sm:w-36">
                        <VenueImage src={booking.venue?.photoUrl ?? ""} alt={booking.venue?.name ?? ""} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#23866B]">{booking.code}</p>
                            <h2 className="text-base font-extrabold text-[#173F35]">{booking.venue?.name}</h2>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#64706A]">
                              <MapPin className="size-3.5" /> {booking.venue?.address} · {booking.venue?.neighborhood}
                            </p>
                          </div>
                          <BookingStatusBadge status={booking.status} label={booking.statusLabel} />
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#4C5A54]">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <CalendarDays className="size-3.5 text-[#23866B]" /> {formatDate(booking.date, "short")}
                          </span>
                          <span>{booking.startTime} – {booking.endTime}</span>
                          <span className="font-bold text-[#173F35]">{booking.priceLabel}</span>
                          <span className="text-[#8A948F]">Creada {formatDateTime(booking.createdAt)}</span>
                        </div>

                        {payment && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-[#F7F8F5] px-3 py-2 text-[0.7rem]">
                            <span className="font-semibold text-[#4C5A54]">Último pago:</span>
                            <PaymentStatusBadge status={payment.status} label={payment.statusLabel} />
                            <span className="text-[#64706A]">{payment.methodLabel} · {payment.reference}</span>
                            <Link to={`/pago/${payment.id}`} className="ml-auto font-bold text-[#23866B] hover:underline">
                              Ver comprobante
                            </Link>
                          </div>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {booking.status === "pendiente" && (
                            <Button size="sm" className="bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => navigate(`/pagar/${booking.id}`)}>
                              <CreditCard className="size-3.5" /> Pagar ahora
                            </Button>
                          )}
                          {active && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setCancelling(booking);
                                setReason("");
                              }}
                            >
                              <XCircle className="size-3.5" /> Cancelar
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" onClick={() => navigate(`/escenario/${booking.venueId}`)}>
                            Ver escenario
                          </Button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              title={query || status ? "No hay reservas con ese filtro" : "Aún no tienes reservas"}
              description="Explora los escenarios de Pitalito, elige un horario y completa el pago simulado."
              action={<Button className="bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => navigate("/explorar")}>Explorar escenarios</Button>}
            />
          )}
        </div>
      </div>

      <AlertDialog open={Boolean(cancelling)} onOpenChange={(open) => { if (!open) setCancelling(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cancelar la reserva {cancelling?.code}?</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling?.venue?.name} · {cancelling ? formatDate(cancelling.date, "long") : ""} · {cancelling?.startTime}.
              Si existe un pago aprobado, se marcará como reembolsado. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={200}
            rows={2}
            placeholder="Motivo de la cancelación (opcional)"
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={working}>Volver</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={working}
              onClick={() => void cancelBooking()}
            >
              {working ? <Loader2 className="size-4 animate-spin" /> : <XCircle className="size-4" />}
              Confirmar cancelación
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
