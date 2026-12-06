import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CalendarClock,
  CircleDollarSign,
  Clock3,
  Percent,
  UserCog,
  Users,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Link, navigate } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate, formatDateTime, money } from "@/lib/format";
import type { DashboardData } from "@/lib/types";
import { PageHeader, Panel, StatCard, ErrorNote, LoadingBlock, BookingStatusBadge, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  pendiente: "#D9A441",
  confirmada: "#23866B",
  cancelada: "#B3402F",
  finalizada: "#8A948F",
};

function ChartCard({
  title,
  description,
  children,
  action,
  className,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <Panel className={cn("min-w-0", className)}>
      <div className="mb-4 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-[#173F35]">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-[#64706A]">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </Panel>
  );
}

export function DashboardPage() {
  const { user, hasRole, can } = useAuth();
  const { data, loading, error, reload } = useApi<DashboardData>("/api/dashboard");

  if (loading) return <LoadingBlock label="Calculando indicadores…" />;
  if (error || !data) return <ErrorNote message={error?.message ?? "No se pudo cargar el panel."} onRetry={reload} />;

  const k = data.kpis;
  const charts = data.charts;
  const usersKpi = typeof k.users === "object" && k.users ? k.users : null;
  const revenue = typeof k.revenueMonth === "number" ? k.revenueMonth : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Panel · ${user?.roleLabel}`}
        title={`Hola, ${user?.firstName}`}
        description={
          hasRole("propietario")
            ? "Indicadores de tus escenarios, reservas e ingresos simulados."
            : hasRole("empleado")
              ? "Operación diaria de los escenarios que tienes asignados."
              : "Estado general de PLAYTIME: usuarios, escenarios, reservas e ingresos."
        }
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => navigate("/panel/reservas")}>
              <CalendarCheck className="size-4" /> Reservas
            </Button>
            {can("reports.read") && (
              <Button className="bg-[#23866B] font-bold hover:bg-[#1c6f59]" onClick={() => navigate("/panel/reportes")}>
                Reportes <ArrowRight className="size-4" />
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {usersKpi && (
          <StatCard label="Usuarios" value={usersKpi.total} hint={`${usersKpi.active} activos`} icon={Users} tone="dark" />
        )}
        <StatCard label="Escenarios" value={`${k.activeVenues ?? 0}/${k.venues ?? 0}`} hint="Activos sobre el total" icon={Building2} tone="emerald" />
        <StatCard label="Reservas hoy" value={k.bookingsToday ?? 0} hint={`${k.pendingToday ?? 0} pendientes · ${k.confirmedToday ?? 0} confirmadas`} icon={CalendarClock} tone="lime" />
        {k.canSeePayments ? (
          <StatCard label="Ingresos del mes" value={money(revenue)} hint="Pagos aprobados simulados" icon={CircleDollarSign} />
        ) : (
          <StatCard label="Ocupación de hoy" value={`${k.occupancy ?? 0}%`} hint="Bloques reservados / disponibles" icon={Percent} />
        )}
        {typeof k.employees === "number" && (
          <StatCard label="Empleados" value={k.employees} hint="Asignados a tus escenarios" icon={UserCog} />
        )}
        {k.canSeePayments && (
          <StatCard label="Ocupación de hoy" value={`${k.occupancy ?? 0}%`} hint="Bloques reservados / disponibles" icon={Percent} tone="emerald" />
        )}
        <StatCard label="Pendientes de pago" value={k.pending ?? 0} hint="Reservas por confirmar" icon={Clock3} />
        <StatCard label="Confirmadas" value={k.confirmed ?? 0} hint="Reservas activas confirmadas" icon={CalendarCheck} />
      </div>

      {charts && (
        <div className="grid gap-5 xl:grid-cols-2">
          <ChartCard title="Reservas · últimos 14 días" description="Volumen diario de reservas en tu alcance">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.bookingsByDay} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E6DD" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64706A" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                  <YAxis tick={{ fontSize: 10, fill: "#64706A" }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #D8DBD1", fontSize: 12 }} />
                  <Bar dataKey="total" name="Reservas" fill="#23866B" radius={[4, 4, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          {k.canSeePayments && (
            <ChartCard title="Ingresos simulados · últimos 14 días" description="Pagos aprobados por día">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.revenueByDay} margin={{ top: 6, right: 6, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#23866B" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="#23866B" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4E6DD" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#64706A" }} tickLine={false} axisLine={false} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 10, fill: "#64706A" }} tickLine={false} axisLine={false} tickFormatter={(value) => `${Math.round(Number(value) / 1000)}k`} />
                    <Tooltip
                      contentStyle={{ borderRadius: 10, border: "1px solid #D8DBD1", fontSize: 12 }}
                      formatter={(value) => [money(Number(value)), "Ingresos"]}
                    />
                    <Area type="monotone" dataKey="total" stroke="#23866B" strokeWidth={2.5} fill="url(#revenueFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </ChartCard>
          )}

          <ChartCard title="Reservas por hora" description="Distribución de bloques reservados">
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={charts.byHour} margin={{ top: 6, right: 6, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4E6DD" vertical={false} />
                  <XAxis dataKey="hour" tick={{ fontSize: 9, fill: "#64706A" }} tickLine={false} axisLine={false} interval={1} />
                  <YAxis tick={{ fontSize: 10, fill: "#64706A" }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #D8DBD1", fontSize: 12 }} />
                  <Bar dataKey="total" name="Reservas" fill="#173F35" radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>

          <ChartCard title="Reservas por estado" description="Foto general del historial">
            <div className="grid grid-cols-[1fr_1fr] items-center gap-2">
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={charts.byStatus} dataKey="total" nameKey="label" innerRadius={46} outerRadius={78} paddingAngle={3}>
                      {charts.byStatus.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status] ?? "#8A948F"} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 10, border: "1px solid #D8DBD1", fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2">
                {charts.byStatus.map((entry) => (
                  <li key={entry.status} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-[#4C5A54]">
                      <span className="size-2.5 rounded-full" style={{ background: STATUS_COLORS[entry.status] ?? "#8A948F" }} />
                      {entry.label}
                    </span>
                    <span className="font-extrabold text-[#173F35]">{entry.total}</span>
                  </li>
                ))}
              </ul>
            </div>
          </ChartCard>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <Panel className="min-w-0">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#173F35]">Reservas recientes</h2>
              <p className="text-xs text-[#64706A]">Últimos movimientos de tus escenarios</p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate("/panel/reservas")}>
              Ver todas <ArrowRight className="size-3.5" />
            </Button>
          </div>
          {data.recentBookings?.length ? (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-[#F2F1E9]">
                    <TableHead className="px-3">Reserva</TableHead>
                    <TableHead>Cliente</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentBookings.slice(0, 6).map((booking) => (
                    <TableRow key={booking.id}>
                      <TableCell className="px-3">
                        <p className="text-xs font-bold text-[#173F35]">{booking.venue?.name}</p>
                        <p className="text-[0.64rem] text-[#8A948F]">{booking.code} · {formatDateTime(booking.createdAt)}</p>
                      </TableCell>
                      <TableCell className="text-xs">{booking.client?.name}</TableCell>
                      <TableCell className="text-xs">{formatDate(booking.date, "short")} · {booking.startTime}</TableCell>
                      <TableCell><BookingStatusBadge status={booking.status} label={booking.statusLabel} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <EmptyState title="Aún no hay reservas" description="Cuando los clientes reserven en tus escenarios aparecerán aquí." className="py-8" />
          )}
        </Panel>

        <Panel className="min-w-0">
          <div className="mb-4">
            <h2 className="text-sm font-bold text-[#173F35]">Escenarios con más reservas</h2>
            <p className="text-xs text-[#64706A]">Ranking por volumen histórico</p>
          </div>
          {charts?.topVenues?.length ? (
            <ol className="space-y-2.5">
              {charts.topVenues.map((venue, index) => {
                const max = Math.max(...charts.topVenues.map((item) => item.total), 1);
                return (
                  <li key={venue.id} className="rounded-xl border border-[#E1E3DA] p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-bold text-[#173F35]">
                        <span className="grid size-5 place-items-center rounded-full bg-[#173F35] text-[0.6rem] text-[#C3D96F]">{index + 1}</span>
                        {venue.name}
                      </span>
                      <span className="text-xs font-extrabold text-[#173F35]">{venue.total}</span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#E9E8DF]">
                      <div className="h-full rounded-full bg-[#23866B]" style={{ width: `${Math.max(6, (venue.total / max) * 100)}%` }} />
                    </div>
                    {k.canSeePayments && <p className="mt-1 text-[0.64rem] text-[#64706A]">{money(venue.revenue)} en ingresos aprobados</p>}
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="py-8 text-center text-xs text-[#64706A]">Sin datos de escenarios todavía.</p>
          )}
          <Link to="/panel/escenarios" className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#23866B] hover:underline">
            Administrar escenarios <ArrowRight className="size-3.5" />
          </Link>
        </Panel>
      </div>
    </div>
  );
}
