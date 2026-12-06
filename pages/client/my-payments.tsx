import { useState } from "react";
import { CreditCard, ReceiptText, Search, Wallet } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { formatDate, formatDateTime, PAYMENT_STATUS_OPTIONS } from "@/lib/format";
import type { Payment } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { Link } from "@/lib/router";
import {
  EmptyState,
  ErrorNote,
  LoadingBlock,
  PageHeader,
  PaymentStatusBadge,
  StatCard,
} from "@/components/shared";
import { FilterChips } from "@/components/status-filter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export function MyPaymentsPage() {
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");

  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (method) params.set("method", method);
  if (query) params.set("q", query);
  const { data, loading, error, reload } = useApi<{ items: Payment[] }>(
    `/api/payments${params.toString() ? `?${params}` : ""}`,
  );
  const payments = data?.items ?? [];

  const approved = payments.filter((payment) => payment.status === "aprobado");
  const totalPaid = approved.reduce((sum, payment) => sum + payment.amount, 0);
  const refunded = payments.filter((payment) => payment.status === "reembolsado").reduce((sum, payment) => sum + payment.amount, 0);

  return (
    <div className="min-h-dvh">
      <SiteHeader />
      <div className="pt-container py-8">
        <PageHeader
          eyebrow="Historial"
          title="Mis pagos"
          description="Pagos simulados de tus reservas, con referencia ficticia y comprobante imprimible."
        />

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <StatCard label="Pagos aprobados" value={approved.length} hint="Transacciones simuladas exitosas" icon={CreditCard} tone="dark" />
          <StatCard label="Total pagado" value={`$ ${new Intl.NumberFormat("es-CO").format(totalPaid)}`} hint="Solo pagos aprobados" icon={Wallet} tone="lime" />
          <StatCard label="Reembolsado" value={`$ ${new Intl.NumberFormat("es-CO").format(refunded)}`} hint="Por cancelaciones" icon={ReceiptText} tone="emerald" />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <FilterChips value={status} onChange={setStatus} options={PAYMENT_STATUS_OPTIONS} />
          <select
            value={method}
            onChange={(event) => setMethod(event.target.value)}
            className="h-9 rounded-md border border-input bg-white px-2.5 text-xs"
            aria-label="Filtrar por método"
          >
            <option value="">Todos los métodos</option>
            <option value="tarjeta">Tarjeta</option>
            <option value="pse">PSE</option>
            <option value="nequi">Nequi</option>
            <option value="daviplata">Daviplata</option>
          </select>
          <form
            className="ml-auto flex items-center gap-2"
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
                placeholder="Referencia o escenario…"
                className="h-9 w-52 pl-8 text-xs"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">Buscar</Button>
          </form>
        </div>

        <div className="mt-4">
          {error && <ErrorNote message={error.message} onRetry={reload} />}
          {loading ? (
            <LoadingBlock label="Consultando tus pagos…" />
          ) : payments.length ? (
            <div className="overflow-hidden rounded-[var(--radius)] border border-[#D8DBD1] bg-white">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#F2F1E9]">
                    <TableHead className="px-4">Referencia</TableHead>
                    <TableHead>Escenario / reserva</TableHead>
                    <TableHead>Fecha de juego</TableHead>
                    <TableHead>Método</TableHead>
                    <TableHead className="text-right">Monto</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Comprobante</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="px-4">
                        <p className="font-mono text-xs font-bold text-[#173F35]">{payment.reference}</p>
                        <p className="text-[0.64rem] text-[#8A948F]">{formatDateTime(payment.createdAt)}</p>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-semibold text-[#173F35]">{payment.venueName}</p>
                        <p className="text-[0.64rem] text-[#64706A]">{payment.bookingCode}</p>
                      </TableCell>
                      <TableCell className="text-xs">
                        {formatDate(payment.bookingDate, "short")}
                        <span className="block text-[0.64rem] text-[#64706A]">{payment.startTime} – {payment.endTime}</span>
                      </TableCell>
                      <TableCell className="text-xs">
                        {payment.methodLabel}
                        {payment.cardLast4 ? ` ·· ${payment.cardLast4}` : ""}
                        {payment.bank ? ` · ${payment.bank}` : ""}
                      </TableCell>
                      <TableCell className="text-right text-xs font-bold">{payment.amountLabel}</TableCell>
                      <TableCell><PaymentStatusBadge status={payment.status} label={payment.statusLabel} /></TableCell>
                      <TableCell className="text-right">
                        <Link to={`/pago/${payment.id}`} className="text-xs font-bold text-[#23866B] hover:underline">
                          Ver
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState
              title="Todavía no hay pagos"
              description="Cuando pagues una reserva simulada aparecerá aquí con su comprobante."
              action={<Link to="/explorar"><Button className="bg-[#23866B] hover:bg-[#1c6f59]">Explorar escenarios</Button></Link>}
            />
          )}
        </div>
      </div>
    </div>
  );
}
