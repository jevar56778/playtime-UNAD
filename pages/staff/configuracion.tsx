import { useEffect, useState } from "react";
import { Lock, Save, Settings2 } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useApi } from "@/lib/use-api";
import type { Settings } from "@/lib/types";
import { ErrorNote, Field, LoadingBlock, PageHeader, Panel } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface SettingsForm {
  cancellationHours: string;
  bookingDaysAhead: string;
  supportEmail: string;
  supportPhone: string;
  siteNotice: string;
}

export function StaffSettingsPage() {
  const { can, settings: authSettings, setSettings } = useAuth();
  const { data, loading, error, reload } = useApi<{ settings: Settings; demoSeeded: boolean }>("/api/settings");
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState<{ field?: string; message: string } | null>(null);
  const readOnly = !can("settings.write");

  useEffect(() => {
    const settings = data?.settings ?? authSettings;
    if (settings) {
      setForm({
        cancellationHours: String(settings.cancellationHours),
        bookingDaysAhead: String(settings.bookingDaysAhead),
        supportEmail: settings.supportEmail,
        supportPhone: settings.supportPhone,
        siteNotice: settings.siteNotice ?? "",
      });
    }
  }, [data, authSettings]);

  const save = async () => {
    if (!form) return;
    setSaving(true);
    setFieldError(null);
    try {
      const result = await api<{ settings: Settings }>("/api/settings", {
        method: "PATCH",
        body: {
          cancellationHours: Number(form.cancellationHours),
          bookingDaysAhead: Number(form.bookingDaysAhead),
          supportEmail: form.supportEmail.trim(),
          supportPhone: form.supportPhone.trim(),
          siteNotice: form.siteNotice.trim(),
        },
      });
      setSettings?.(result.settings);
      toast.success("Configuración guardada y publicada en el sitio.");
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      const message = apiError?.message ?? "No se pudo guardar la configuración.";
      setFieldError({ field: apiError?.field, message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Sistema"
        title="Configuración"
        description="Reglas de reserva, cancelación y datos de contacto que se muestran en el sitio público."
      />

      {error ? (
        <ErrorNote message={error.message} onRetry={reload} />
      ) : loading || !form ? (
        <LoadingBlock label="Cargando configuración…" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <Panel className="space-y-4">
            {readOnly && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                <Lock className="mt-0.5 size-4 shrink-0" />
                Tienes acceso de lectura. Solo el administrador principal puede modificar la configuración general.
              </div>
            )}
            <Field
              label="Horas mínimas para cancelar"
              htmlFor="set-cancel"
              hint="0 = se puede cancelar hasta el inicio. Máximo 168 horas (7 días)."
              error={fieldError?.field === "cancellationHours" ? fieldError.message : undefined}
            >
              <Input
                id="set-cancel"
                type="number"
                min={0}
                max={168}
                value={form.cancellationHours}
                disabled={readOnly}
                onChange={(event) => setForm({ ...form, cancellationHours: event.target.value })}
              />
            </Field>
            <Field
              label="Días de anticipación para reservar"
              htmlFor="set-days"
              hint="Entre 1 y 90 días. Controla el calendario de disponibilidad."
              error={fieldError?.field === "bookingDaysAhead" ? fieldError.message : undefined}
            >
              <Input
                id="set-days"
                type="number"
                min={1}
                max={90}
                value={form.bookingDaysAhead}
                disabled={readOnly}
                onChange={(event) => setForm({ ...form, bookingDaysAhead: event.target.value })}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Correo de soporte" htmlFor="set-email" error={fieldError?.field === "supportEmail" ? fieldError.message : undefined}>
                <Input
                  id="set-email"
                  type="email"
                  value={form.supportEmail}
                  disabled={readOnly}
                  onChange={(event) => setForm({ ...form, supportEmail: event.target.value })}
                />
              </Field>
              <Field label="Teléfono de soporte" htmlFor="set-phone" error={fieldError?.field === "supportPhone" ? fieldError.message : undefined}>
                <Input
                  id="set-phone"
                  value={form.supportPhone}
                  disabled={readOnly}
                  onChange={(event) => setForm({ ...form, supportPhone: event.target.value })}
                />
              </Field>
            </div>
            <Field
              label="Aviso del sitio"
              htmlFor="set-notice"
              hint={`${form.siteNotice.length}/240 caracteres · aparece en la portada.`}
              error={fieldError?.field === "siteNotice" ? fieldError.message : undefined}
            >
              <Textarea
                id="set-notice"
                value={form.siteNotice}
                disabled={readOnly}
                maxLength={240}
                rows={3}
                onChange={(event) => setForm({ ...form, siteNotice: event.target.value })}
              />
            </Field>
            {fieldError && !fieldError.field && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{fieldError.message}</p>
            )}
            {!readOnly && (
              <div className="flex justify-end gap-2 border-t border-[#EEF0E8] pt-4">
                <Button
                  variant="ghost"
                  onClick={() => {
                    const settings = data?.settings;
                    if (settings) {
                      setForm({
                        cancellationHours: String(settings.cancellationHours),
                        bookingDaysAhead: String(settings.bookingDaysAhead),
                        supportEmail: settings.supportEmail,
                        supportPhone: settings.supportPhone,
                        siteNotice: settings.siteNotice ?? "",
                      });
                    }
                  }}
                >
                  Descartar cambios
                </Button>
                <Button onClick={save} disabled={saving}>
                  <Save className="size-4" /> {saving ? "Guardando…" : "Guardar configuración"}
                </Button>
              </div>
            )}
          </Panel>

          <Panel className="h-fit space-y-3 bg-[#173F35] text-[#E9E8DF]">
            <span className="grid size-10 place-items-center rounded-full bg-white/10 text-[#C3D96F]">
              <Settings2 className="size-5" />
            </span>
            <h2 className="text-lg font-bold text-white">Cómo aplican estos ajustes</h2>
            <ul className="space-y-2 text-sm text-[#C6D5CC]">
              <li>• La anticipación limita hasta qué fecha se muestra disponibilidad para reservar.</li>
              <li>• La ventana de cancelación se valida en el servidor para cada cliente.</li>
              <li>• Los datos de soporte aparecen en el pie del sitio y en la confirmación de reserva.</li>
              <li>• El aviso se muestra como banda informativa en la portada.</li>
              <li>• Cada cambio queda registrado en la auditoría del sistema.</li>
            </ul>
            <p className="rounded-lg bg-white/5 px-3 py-2 text-[0.7rem] text-[#9FB6AA]">
              Demo cargada: {data?.demoSeeded ? "sí" : "no"}. Puedes recargar los datos de demostración desde la sección Datos demo.
            </p>
          </Panel>
        </div>
      )}
    </div>
  );
}
