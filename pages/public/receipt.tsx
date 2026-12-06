import { ArrowLeft, CheckCircle2, Download, Printer, ReceiptText } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Link, navigate, parseLocation, useLocation } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate, formatDateTimeLong } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { BrandMark } from "@/components/brand";
import { PaymentStatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { ErrorNote, LoadingBlock } from "@/components/shared";

export function ReceiptPage({ id }: { id: string }) {
  const { user, isStaff } = useAuth();
  const location = useLocation();
  const isNew = parseLocation(location).query.get("nuevo") === "1";
  const { data, loading, error, reload } = useApi<{ payment: Payment }>(`/api/payments/${id}`);

  if (loading) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <LoadingBlock label="Cargando comprobante…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-dvh">
        <SiteHeader />
        <div className="pt-container py-16">
          <ErrorNote message={error?.message ?? "No encontramos este pago."} onRetry={reload} />
          <Button variant="outline" className="mt-4" onClick={() => navigate("/mis-pagos")}>Volver a mis pagos</Button>
        </div>
      </div>
    );
  }

  const payment = data.payment;

  return (
    <div className="min-h-dvh bg-[#F2F1E9]">
      <div className="no-print"><SiteHeader /></div>

      <div className="pt-container max-w-3xl py-8 md:py-12">
        {isNew && payment.status === "aprobado" && (
          <div className="no-print mb-5 flex items-center gap-3 rounded-[var(--radius)] border border-[#CBE0D6] bg-[#E3EFE9] px-5 py-4">
            <CheckCircle2 className="size-6 shrink-0 text-[#23866B]" />
            <div>
              <p className="font-bold text-[#173F35]">¡Pago aprobado y reserva confirmada!</p>
              <p className="text-xs text-[#4C5A54]">Guarda este comprobante. También está disponible en “Mis pagos”.</p>
            </div>
          </div>
        )}

        <div className="print-sheet overflow-hidden rounded-[calc(var(--radius)+6px)] border border-[#D8DBD1] bg-white shadow-sm">
          <div className="flex items-center justify-between gap-4 bg-[#173F35] px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <BrandMark tone="light" />
              <div>
                <p className="text-sm font-extrabold tracking-[0.16em]">PLAYTIME</p>
                <p className="text-[0.62rem] text-[#B7C9C0]">Pitalito, Huila · Colombia</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[0.6rem] font-bold uppercase tracking-[0.14em] text-[#C3D96F]">Comprobante de pago</p>
              <p className="text-[0.7rem] text-[#B7C9C0]">Simulación sin valor fiscal</p>
            </div>
          </div>

          <div className="p-6 md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#64706A]">Referencia</p>
                <p className="text-xl font-extrabold tracking-tight text-[#173F35]">{payment.reference}</p>
                <p className="mt-1 text-xs text-[#64706A]">Reserva {payment.bookingCode}</p>
              </div>
              <PaymentStatusBadge status={payment.status} label={payment.statusLabel} />
            </div>

            <dl className="mt-6 grid gap-4 rounded-xl bg-[#F7F8F5] p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Escenario</dt>
                <dd className="mt-1 font-bold text-[#173F35]">{payment.venueName}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Fecha de juego</dt>
                <dd className="mt-1 font-bold text-[#173F35]">{formatDate(payment.bookingDate, "long")}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Horario</dt>
                <dd className="mt-1 font-bold text-[#173F35]">{payment.startTime} – {payment.endTime}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Método simulado</dt>
                <dd className="mt-1 font-bold text-[#173F35]">
                  {payment.methodLabel}
                  {payment.cardLast4 ? ` ·· ${payment.cardLast4}` : ""}
                  {payment.bank ? ` · ${payment.bank}` : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Pagador</dt>
                <dd className="mt-1 font-bold text-[#173F35]">{payment.payerName}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Teléfono</dt>
                <dd className="mt-1 font-bold text-[#173F35]">{payment.payerPhone}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Creado</dt>
                <dd className="mt-1 font-medium text-[#4C5A54]">{formatDateTimeLong(payment.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#64706A]">Procesado</dt>
                <dd className="mt-1 font-medium text-[#4C5A54]">{formatDateTimeLong(payment.processedAt)}</dd>
              </div>
            </dl>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-[#D8DBD1] px-5 py-4">
              <div>
                <p className="text-[0.62rem] font-bold uppercase tracking-[0.14em] text-[#64706A]">Total pagado (simulado)</p>
                <p className="text-2xl font-extrabold text-[#173F35]">{payment.amountLabel}</p>
              </div>
              <ReceiptText className="size-8 text-[#23866B]" />
            </div>

            {payment.status === "rechazado" && (
              <p className="mt-4 rounded-lg bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
                Este intento fue rechazado por la pasarela simulada. La reserva permanece pendiente de pago.
              </p>
            )}
            {payment.status === "reembolsado" && (
              <p className="mt-4 rounded-lg bg-violet-50 px-4 py-3 text-xs font-medium text-violet-700">
                Este pago fue reembolsado{payment.refundReason ? `: ${payment.refundReason}` : "."}
              </p>
            )}

            <p className="mt-6 border-t border-dashed border-[#D8DBD1] pt-4 text-center text-[0.65rem] leading-relaxed text-[#8A948F]">
              Comprobante generado por PLAYTIME. Pago simulado para demostración técnica; no se realizó ningún cargo real.
              Soporte: reservas@playtime.co
            </p>
          </div>
        </div>

        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3">
          <Button variant="outline" onClick={() => navigate(isStaff ? "/panel/pagos" : "/mis-pagos")}>
            <ArrowLeft className="size-4" /> {isStaff ? "Volver a pagos" : "Volver a mis pagos"}
          </Button>
          <div className="flex gap-2">
            {!isStaff && (
              <Link to="/mis-reservas">
                <Button variant="outline">Ver mis reservas</Button>
              </Link>
            )}
            <Button className="bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => window.print()}>
              <Printer className="size-4" /> Imprimir
            </Button>
            <Button variant="outline" onClick={() => window.print()} aria-label="Descargar como PDF">
              <Download className="size-4" /> PDF
            </Button>
          </div>
        </div>
        {!user && (
          <p className="no-print mt-4 text-center text-xs text-[#64706A]">
            <Link to="/ingresar" className="font-semibold text-[#23866B] hover:underline">Inicia sesión</Link> para ver este comprobante en tu historial.
          </p>
        )}
      </div>
    </div>
  );
}
