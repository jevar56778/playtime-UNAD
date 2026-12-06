import { useState } from "react";
import { Copy, Database, ExternalLink, RefreshCw, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Link } from "@/lib/router";
import { PageHeader, Panel, RoleBadge, SectionTitle } from "@/components/shared";
import { Button } from "@/components/ui/button";

export function StaffDemoPage() {
  const { demo, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const seed = async () => {
    setBusy(true);
    try {
      const result = await api<{ seeded: boolean; message?: string }>("/api/demo/seed", { method: "POST" });
      setMessage(result.message ?? (result.seeded ? "Datos de demostración cargados." : "Los datos ya existían."));
      toast.success(result.message ?? "Datos de demostración listos.");
      await refresh();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudieron cargar los datos demo.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiado.`);
    } catch {
      toast.error("No se pudo copiar al portapapeles.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sistema"
        title="Datos de demostración"
        description="Cuentas ficticias y movimientos de ejemplo para probar todos los roles. No uses estas credenciales en un entorno real."
        action={
          <Button onClick={seed} disabled={busy}>
            <RefreshCw className={busy ? "size-4 animate-spin" : "size-4"} /> {busy ? "Cargando…" : "Cargar datos demo"}
          </Button>
        }
      />

      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <ShieldAlert className="mt-0.5 size-5 shrink-0" />
        <div>
          <p className="font-semibold">Datos ficticios para pruebas</p>
          <p className="mt-0.5 text-xs">
            Las reservas, pagos y usuarios demo son simulados. Los pagos no procesan dinero real ni solicitan datos financieros
            sensibles. La carga es idempotente: si ya existen, no se duplican.
          </p>
        </div>
      </div>

      {message && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">{message}</p>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Panel className="space-y-3">
          <SectionTitle title="Contraseña de las cuentas demo" description="Todas las cuentas de ejemplo comparten esta contraseña." />
          <div className="rounded-xl bg-[#173F35] px-4 py-5 text-center text-white">
            <p className="text-[0.65rem] font-bold uppercase tracking-[0.18em] text-[#C3D96F]">Contraseña demo</p>
            <p className="mt-2 font-mono text-2xl font-bold tracking-wide">{demo?.password || "Playtime2026"}</p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => copy(demo?.password || "Playtime2026", "Contraseña")}
            >
              <Copy className="size-3.5" /> Copiar contraseña
            </Button>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-[#F7F8F5] px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-[#34433D]">
              <Database className="size-3.5" /> Estado demo
            </span>
            <span className={demo?.seeded ? "font-bold text-emerald-700" : "font-bold text-stone-500"}>
              {demo?.seeded ? "Cargado" : "No cargado"}
            </span>
          </div>
          <Button asChild variant="outline" className="w-full">
            <Link to="/ingresar">
              Ir a iniciar sesión <ExternalLink className="size-3.5" />
            </Link>
          </Button>
        </Panel>

        <Panel>
          <SectionTitle
            title="Cuentas de demostración"
            description="Cada fila permite probar un rol. Copia el correo y úsalo con la contraseña demo."
          />
          {(demo?.accounts ?? []).length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#D8DBD1] px-4 py-8 text-center text-sm text-muted-foreground">
              Aún no hay datos demo cargados. Usa el botón “Cargar datos demo”.
            </p>
          ) : (
            <div className="space-y-2">
              {(demo?.accounts ?? []).map((account) => (
                <div key={account.email} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E1E4DA] px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#173F35]">{account.name}</p>
                      <RoleBadge role={account.role} label={account.roleLabel} />
                    </div>
                    <p className="truncate font-mono text-xs text-muted-foreground">{account.email}</p>
                    <p className="text-[0.7rem] text-muted-foreground">{account.detail}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => copy(account.email, "Correo")}>
                    <Copy className="size-3.5" /> Correo
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <Panel className="space-y-2">
        <SectionTitle title="Qué incluye la demo" />
        <ul className="grid gap-2 text-sm text-[#4C5A54] sm:grid-cols-2">
          <li>• Administrador principal + administrador operativo con permisos delegados.</li>
          <li>• Dos propietarios con escenarios propios y sus empleados.</li>
          <li>• Tres clientes con reservas en distintos estados.</li>
          <li>• Seis escenarios en Pitalito con fotos, tarifas y horarios.</li>
          <li>• Pagos simulados aprobados, rechazados y reembolsados.</li>
          <li>• Registros de auditoría de las operaciones realizadas.</li>
        </ul>
      </Panel>
    </div>
  );
}
