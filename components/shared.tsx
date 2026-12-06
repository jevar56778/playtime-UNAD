import type { ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Inbox,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BOOKING_TONES, PAYMENT_TONES, ROLE_TONES } from "@/lib/format";
import { Button } from "@/components/ui/button";

export function BookingStatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold",
        BOOKING_TONES[status] ?? "bg-muted text-muted-foreground border-border",
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {label ?? status}
    </span>
  );
}

export function PaymentStatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold",
        PAYMENT_TONES[status] ?? "bg-muted text-muted-foreground border-border",
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-70" />
      {label ?? status}
    </span>
  );
}

export function RoleBadge({ role, label }: { role: string; label?: string }) {
  const fallback: Record<string, string> = {
    admin_principal: "Administrador principal",
    admin_operativo: "Administrador operativo",
    propietario: "Propietario",
    empleado: "Empleado",
    cliente: "Cliente",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-1 text-[0.7rem] font-semibold",
        ROLE_TONES[role] ?? "bg-muted text-muted-foreground border-border",
      )}
    >
      {label ?? fallback[role] ?? role}
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="pt-label mb-2">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-[#173F35] md:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  tone?: "default" | "dark" | "lime" | "emerald";
}) {
  const tones = {
    default: "bg-white border-[#D8DBD1] text-[#173F35]",
    dark: "bg-[#173F35] border-transparent text-[#F7F8F5]",
    lime: "bg-[#C3D96F] border-transparent text-[#173F35]",
    emerald: "bg-[#E3EFE9] border-[#CBE0D6] text-[#173F35]",
  };
  return (
    <div className={cn("rounded-[var(--radius)] border p-4 md:p-5", tones[tone])}>
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-[0.68rem] font-bold uppercase tracking-[0.12em]", tone === "dark" ? "text-[#BFD0C7]" : "text-[#64706A]")}>
          {label}
        </p>
        {Icon && (
          <span className={cn("grid size-8 place-items-center rounded-full", tone === "dark" ? "bg-white/10" : "bg-[#173F35]/5")}>
            <Icon className="size-4" />
          </span>
        )}
      </div>
      <p className="mt-3 text-2xl font-extrabold tracking-tight tabular-nums md:text-[1.7rem]">{value}</p>
      {hint && <p className={cn("mt-1 text-xs", tone === "dark" ? "text-[#BFD0C7]" : "text-[#64706A]")}>{hint}</p>}
    </div>
  );
}

export function Panel({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <div className={cn("rounded-[var(--radius)] border border-[#D8DBD1] bg-white", padded && "p-5 md:p-6", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-base font-bold tracking-tight text-[#173F35]">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-3 rounded-[var(--radius)] border border-dashed border-[#C9CEC2] bg-[#F7F8F5] px-6 py-12 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-full bg-[#E9E8DF] text-[#23866B]">
        <Icon className="size-5" />
      </span>
      <div>
        <p className="font-semibold text-[#173F35]">{title}</p>
        {description && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function LoadingBlock({ label = "Cargando información…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
      <Loader2 className="size-5 animate-spin text-[#23866B]" />
      {label}
    </div>
  );
}

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <span className="flex items-center gap-2">
        <AlertTriangle className="size-4 shrink-0" />
        {message}
      </span>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Reintentar
        </Button>
      )}
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-[#34433D]">
        {label}
      </label>
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

export function ArrowLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {children}
      <ArrowRight className="size-4" />
    </span>
  );
}
