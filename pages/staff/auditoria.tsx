import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Eye, Search } from "lucide-react";
import { formatDateTimeLong } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { AuditEntry, Role } from "@/lib/types";
import {
  EmptyState,
  ErrorNote,
  LoadingBlock,
  PageHeader,
  Panel,
  RoleBadge,
} from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const ENTITY_LABELS: Record<string, string> = {
  user: "Usuario",
  venue: "Escenario",
  booking: "Reserva",
  payment: "Pago",
  settings: "Configuración",
  role: "Rol",
};

const PAGE_SIZE = 25;

function describeDetails(detail: Record<string, unknown> | null | undefined): string {
  if (!detail) return "—";
  const entries = Object.entries(detail).slice(0, 3);
  if (!entries.length) return "—";
  return entries
    .map(([key, value]) => `${key}: ${typeof value === "object" ? JSON.stringify(value) : String(value)}`)
    .join(" · ");
}

export function StaffAuditPage() {
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<AuditEntry | null>(null);

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(handle);
  }, [search]);

  useEffect(() => {
    setPage(0);
  }, [debounced, action, from, to]);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (debounced) params.set("q", debounced);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const text = params.toString();
    return `/api/audit${text ? `?${text}` : ""}`;
  }, [action, debounced, from, to]);

  const { data, loading, error, reload } = useApi<{ items: AuditEntry[]; actions: { code: string; label: string }[] }>(query);
  const items = data?.items ?? [];
  const pages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const current = items.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sistema"
        title="Auditoría"
        description="Registro de accesos, cambios de usuarios y roles, escenarios, reservas, pagos y configuración. Solo visible para quienes tienen el permiso de auditoría."
      />

      <Panel className="space-y-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_150px_150px]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por actor, entidad o detalle"
              className="pl-9"
              aria-label="Buscar auditoría"
            />
          </div>
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
            aria-label="Acción"
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          >
            <option value="">Todas las acciones</option>
            {(data?.actions ?? []).map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
          <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" />
          <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" />
        </div>

        {error ? (
          <ErrorNote message={error.message} onRetry={reload} />
        ) : loading ? (
          <LoadingBlock label="Cargando registros…" />
        ) : items.length === 0 ? (
          <EmptyState
            title="No hay registros para estos filtros"
            description="La auditoría se alimenta automáticamente con las operaciones del sistema."
            icon={ClipboardList}
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Acción</TableHead>
                    <TableHead>Entidad</TableHead>
                    <TableHead>Detalle</TableHead>
                    <TableHead className="text-right">Ver</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {current.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                        {formatDateTimeLong(entry.createdAt)}
                      </TableCell>
                      <TableCell>
                        <p className="text-sm font-semibold text-[#173F35]">{entry.actorName}</p>
                        <RoleBadge role={entry.actorRole as Role} />
                      </TableCell>
                      <TableCell className="text-xs font-semibold">{entry.actionLabel}</TableCell>
                      <TableCell className="text-xs">
                        {ENTITY_LABELS[entry.entity] ?? entry.entity}
                        {entry.entityId && <span className="block max-w-[180px] truncate font-mono text-[0.65rem] text-muted-foreground">{entry.entityId}</span>}
                      </TableCell>
                      <TableCell className="max-w-[280px] truncate text-xs text-muted-foreground">
                        {describeDetails(entry.details)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <Button variant="ghost" size="icon-sm" onClick={() => setDetail(entry)} aria-label="Ver detalle">
                            <Eye className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="space-y-2 md:hidden">
              {current.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setDetail(entry)}
                  className="w-full rounded-xl border border-[#E1E4DA] p-3 text-left"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#173F35]">{entry.actionLabel}</p>
                    <span className="text-[0.65rem] text-muted-foreground">{formatDateTimeLong(entry.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {entry.actorName} · {ENTITY_LABELS[entry.entity] ?? entry.entity}
                  </p>
                  <p className="mt-1 line-clamp-2 text-[0.7rem] text-muted-foreground">{describeDetails(entry.details)}</p>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[#EEF0E8] pt-3">
              <p className="text-xs text-muted-foreground">
                {page * PAGE_SIZE + 1}–{Math.min(items.length, (page + 1) * PAGE_SIZE)} de {items.length}
              </p>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>
                  Anterior
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pages - 1}
                  onClick={() => setPage((value) => Math.min(pages - 1, value + 1))}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          </>
        )}
      </Panel>

      <Dialog open={Boolean(detail)} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{detail?.actionLabel}</DialogTitle>
            <DialogDescription>
              {detail ? `${detail.actorName} · ${formatDateTimeLong(detail.createdAt)}` : ""}
            </DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#F7F8F5] px-3 py-2">
                  <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Entidad</p>
                  <p className="font-semibold">{ENTITY_LABELS[detail.entity] ?? detail.entity}</p>
                </div>
                <div className="rounded-lg bg-[#F7F8F5] px-3 py-2">
                  <p className="text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Identificador</p>
                  <p className="truncate font-mono text-xs">{detail.entityId || "—"}</p>
                </div>
              </div>
              <div>
                <p className="mb-1 text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">Detalle</p>
                <pre className="max-h-64 overflow-auto rounded-lg bg-[#173F35] p-3 text-xs text-[#D9E4DD]">
                  {JSON.stringify(detail.details ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
