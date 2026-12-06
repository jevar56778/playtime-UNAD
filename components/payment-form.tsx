import { useState, type FormEvent } from "react";
import { BadgeCheck, CreditCard, Landmark, Loader2, Smartphone, XCircle } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import type { Payment, PaymentResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared";

const BANKS = ["Bancolombia", "Davivienda", "BBVA", "Banco de Bogotá", "Nequi", "Daviplata"];

const METHODS = [
  { value: "tarjeta", label: "Tarjeta", icon: CreditCard, hint: "Últimos 4 dígitos" },
  { value: "pse", label: "PSE", icon: Landmark, hint: "Débito bancario" },
  { value: "nequi", label: "Nequi", icon: Smartphone, hint: "Billetera móvil" },
  { value: "daviplata", label: "Daviplata", icon: Smartphone, hint: "Billetera móvil" },
];

export function PaymentForm({
  bookingId,
  amountLabel,
  defaultName,
  defaultPhone,
  onApproved,
}: {
  bookingId: string;
  amountLabel: string;
  defaultName: string;
  defaultPhone: string;
  onApproved: (payment: Payment) => void;
}) {
  const [method, setMethod] = useState("tarjeta");
  const [payerName, setPayerName] = useState(defaultName);
  const [payerPhone, setPayerPhone] = useState(defaultPhone);
  const [cardLast4, setCardLast4] = useState("4321");
  const [bank, setBank] = useState(BANKS[0]);
  const [outcome, setOutcome] = useState<"aprobado" | "rechazado">("aprobado");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rejected, setRejected] = useState(false);

  const pay = async (event: FormEvent) => {
    event.preventDefault();
    setProcessing(true);
    setError(null);
    setRejected(false);
    try {
      const result = await api<PaymentResult>(`/api/bookings/${bookingId}/payments`, {
        method: "POST",
        body: {
          method,
          payerName,
          payerPhone,
          bank: method === "pse" ? bank : "",
          cardLast4: method === "tarjeta" ? cardLast4 : "",
          simulatedResult: outcome,
        },
      });
      if (result.payment.status === "aprobado") {
        toast.success("Pago aprobado. Reserva confirmada.");
        onApproved(result.payment);
      } else {
        setRejected(true);
        setError("El pago simulado fue rechazado. La reserva sigue pendiente; puedes reintentar.");
      }
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "No se pudo procesar el pago simulado.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={pay}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="pt-label">Pago simulado</p>
          <h2 className="text-lg font-extrabold text-[#173F35]">Elige el medio de pago</h2>
        </div>
        <span className="rounded-full bg-[#F2F1E9] px-3 py-1 text-sm font-extrabold text-[#173F35]">{amountLabel}</span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        {METHODS.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setMethod(item.value)}
            className={cn(
              "rounded-xl border px-3 py-2.5 text-left transition-colors",
              method === item.value ? "border-[#23866B] bg-[#E3EFE9]" : "border-[#D8DBD1] bg-white hover:border-[#9BB9AB]",
            )}
          >
            <item.icon className={cn("size-4", method === item.value ? "text-[#23866B]" : "text-[#64706A]")} />
            <span className="mt-1 block text-xs font-bold text-[#173F35]">{item.label}</span>
            <span className="block text-[0.6rem] text-[#64706A]">{item.hint}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        <Field label="Nombre del pagador" htmlFor="pay-name">
          <Input id="pay-name" value={payerName} onChange={(event) => setPayerName(event.target.value)} required />
        </Field>
        <Field label="Teléfono de contacto" htmlFor="pay-phone">
          <Input id="pay-phone" value={payerPhone} onChange={(event) => setPayerPhone(event.target.value)} required />
        </Field>

        {method === "tarjeta" && (
          <Field label="Últimos 4 dígitos (ficticios)" htmlFor="pay-last4" hint="No uses tarjetas reales. Ejemplo: 4321.">
            <Input
              id="pay-last4"
              value={cardLast4}
              onChange={(event) => setCardLast4(event.target.value.replace(/\D/g, "").slice(0, 4))}
              inputMode="numeric"
              pattern="\d{4}"
              required
            />
          </Field>
        )}

        {method === "pse" && (
          <Field label="Banco (simulado)" htmlFor="pay-bank">
            <select
              id="pay-bank"
              value={bank}
              onChange={(event) => setBank(event.target.value)}
              className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
            >
              {BANKS.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </Field>
        )}

        <Field label="Resultado de la simulación" htmlFor="pay-outcome" hint="Controla si la pasarela ficticia aprueba o rechaza.">
          <select
            id="pay-outcome"
            value={outcome}
            onChange={(event) => setOutcome(event.target.value as "aprobado" | "rechazado")}
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
          >
            <option value="aprobado">Pago aprobado</option>
            <option value="rechazado">Pago rechazado</option>
          </select>
        </Field>
      </div>

      {error && (
        <div className={cn("mt-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium", rejected ? "border-rose-200 bg-rose-50 text-rose-700" : "border-amber-200 bg-amber-50 text-amber-800")}>
          {rejected && <XCircle className="mt-0.5 size-4 shrink-0" />}
          {error}
        </div>
      )}

      <Button type="submit" disabled={processing} className="mt-4 w-full bg-[#173F35] font-bold hover:bg-[#102E27]">
        {processing ? <Loader2 className="size-4 animate-spin" /> : <BadgeCheck className="size-4" />}
        {processing ? "Procesando pago simulado…" : rejected ? "Reintentar pago simulado" : `Pagar ${amountLabel}`}
      </Button>
      <p className="mt-2 text-center text-[0.62rem] text-[#8A948F]">
        Simulación sin cargos reales. Nunca ingreses datos financieros auténticos.
      </p>
    </form>
  );
}
