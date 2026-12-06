import { useState, type FormEvent } from "react";
import { Database, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Link, navigate } from "@/lib/router";
import { AuthShell } from "@/components/auth-shell";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SetupPage() {
  const { initialized, loading, setup, refresh } = useAuth();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    address: "",
    password: "",
    confirm: "",
  });
  const [seed, setSeed] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (key: keyof typeof form, value: string) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: "" }));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (form.firstName.trim().length < 2) nextErrors.firstName = "Ingresa tu nombre.";
    if (form.lastName.trim().length < 2) nextErrors.lastName = "Ingresa tu apellido.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) nextErrors.email = "Ingresa un correo válido.";
    if (!/^\+?\d{7,15}$/.test(form.phone.replace(/[\s()-]/g, ""))) nextErrors.phone = "Ingresa un teléfono válido.";
    if (form.address.trim().length < 5) nextErrors.address = "Ingresa una dirección.";
    if (form.password.length < 10) nextErrors.password = "Mínimo 10 caracteres.";
    if (form.password !== form.confirm) nextErrors.confirm = "Las contraseñas no coinciden.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    setGeneral(null);
    try {
      const admin = await setup({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        password: form.password,
      });
      if (seed) {
        try {
          await api("/api/demo/seed", { method: "POST" });
          await refresh();
          toast.success("Datos de demostración cargados.");
        } catch {
          toast.warning("La cuenta se creó, pero no se pudieron cargar los datos demo.", {
            description: "Puedes intentarlo desde Panel → Datos demo.",
          });
        }
      }
      toast.success(`Administrador principal creado: ${admin.email}`);
      navigate("/panel");
    } catch (caught) {
      if (caught instanceof ApiError && caught.field) {
        setErrors({ [caught.field]: caught.message });
      } else {
        setGeneral(caught instanceof ApiError ? caught.message : "No se pudo completar la configuración.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="grid min-h-dvh place-items-center bg-[#F7F8F5] text-[#173F35]">Preparando PLAYTIME…</div>;
  }

  if (initialized) {
    return (
      <AuthShell
        title="PLAYTIME ya está configurado"
        subtitle="La cuenta de administrador principal ya existe. Ingresa para continuar."
        footer={<Link to="/" className="font-semibold text-[#23866B] hover:underline">Volver al sitio</Link>}
      >
        <div className="space-y-3">
          <Button className="w-full bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => navigate("/ingresar")}>Ir a ingresar</Button>
          <Button variant="outline" className="w-full" onClick={() => navigate("/explorar")}>Explorar escenarios</Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Configura PLAYTIME"
      subtitle="Crea la cuenta de administrador principal. Es la única cuenta con control total de la plataforma."
      footer={<span>Este paso solo se muestra mientras no exista ningún usuario.</span>}
    >
      <div className="mb-5 rounded-xl border border-[#CBE0D6] bg-[#E3EFE9] p-4">
        <p className="flex items-center gap-2 text-xs font-bold text-[#173F35]">
          <ShieldCheck className="size-4 text-[#23866B]" /> Cuenta protegida
        </p>
        <p className="mt-1 text-[0.7rem] leading-relaxed text-[#4C5A54]">
          Ningún otro rol podrá modificar, desactivar ni eliminar las credenciales del administrador principal.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre" htmlFor="setup-first" error={errors.firstName}>
            <Input id="setup-first" value={form.firstName} onChange={(event) => update("firstName", event.target.value)} required />
          </Field>
          <Field label="Apellido" htmlFor="setup-last" error={errors.lastName}>
            <Input id="setup-last" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} required />
          </Field>
        </div>
        <Field label="Correo de administrador" htmlFor="setup-email" error={errors.email}>
          <Input id="setup-email" type="email" value={form.email} onChange={(event) => update("email", event.target.value)} required />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Teléfono" htmlFor="setup-phone" error={errors.phone}>
            <Input id="setup-phone" value={form.phone} onChange={(event) => update("phone", event.target.value)} required />
          </Field>
          <Field label="Dirección" htmlFor="setup-address" error={errors.address}>
            <Input id="setup-address" value={form.address} onChange={(event) => update("address", event.target.value)} required />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Contraseña" htmlFor="setup-password" error={errors.password} hint="Mínimo 10 caracteres.">
            <Input id="setup-password" type="password" value={form.password} onChange={(event) => update("password", event.target.value)} required autoComplete="new-password" />
          </Field>
          <Field label="Confirmar contraseña" htmlFor="setup-confirm" error={errors.confirm}>
            <Input id="setup-confirm" type="password" value={form.confirm} onChange={(event) => update("confirm", event.target.value)} required autoComplete="new-password" />
          </Field>
        </div>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#D8DBD1] bg-white px-3 py-3">
          <input
            type="checkbox"
            checked={seed}
            onChange={(event) => setSeed(event.target.checked)}
            className="mt-0.5 size-4 accent-[#23866B]"
          />
          <span>
            <span className="flex items-center gap-1.5 text-xs font-bold text-[#173F35]">
              <Database className="size-3.5 text-[#23866B]" /> Cargar datos de demostración
            </span>
            <span className="mt-0.5 block text-[0.68rem] leading-relaxed text-[#64706A]">
              Crea 8 usuarios demo, 6 escenarios, reservas y pagos de ejemplo para probar todos los roles.
            </span>
          </span>
        </label>

        {general && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{general}</p>}

        <Button type="submit" disabled={submitting} className="w-full bg-[#173F35] font-bold hover:bg-[#102E27]">
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          {submitting ? "Configurando plataforma…" : "Crear administrador y comenzar"}
        </Button>
      </form>
    </AuthShell>
  );
}
