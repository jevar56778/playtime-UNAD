import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Link, navigate, parseLocation, useLocation } from "@/lib/router";
import { AuthShell } from "@/components/auth-shell";
import { Field } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const FIELD_MAP: Record<string, string> = {
  firstName: "firstName",
  lastName: "lastName",
  phone: "phone",
  address: "address",
  email: "email",
  password: "password",
};

export function RegisterPage() {
  const { register, user } = useAuth();
  const location = useLocation();
  const next = parseLocation(location).query.get("next");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    address: "",
    password: "",
    confirm: "",
  });
  const [showPassword, setShowPassword] = useState(false);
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
    if (form.address.trim().length < 5) nextErrors.address = "Ingresa tu dirección.";
    if (form.password.length < 10) nextErrors.password = "La contraseña debe tener al menos 10 caracteres.";
    if (form.password !== form.confirm) nextErrors.confirm = "Las contraseñas no coinciden.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    setGeneral(null);
    try {
      const created = await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        password: form.password,
      });
      toast.success(`Cuenta creada. ¡Bienvenido, ${created.firstName}!`);
      navigate(next && next.startsWith("/") ? next : "/mis-reservas");
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.field && FIELD_MAP[caught.field]) {
          setErrors({ [FIELD_MAP[caught.field]]: caught.message });
        } else {
          setGeneral(caught.message);
        }
      } else {
        setGeneral("No se pudo crear la cuenta.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (user) {
    return (
      <AuthShell
        title="Tu cuenta ya está activa"
        subtitle="No necesitas registrarte de nuevo."
        footer={<Link to="/explorar" className="font-semibold text-[#23866B] hover:underline">Explorar escenarios</Link>}
      >
        <Button className="w-full bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => navigate(user.role === "cliente" ? "/mis-reservas" : "/panel")}>
          Continuar con mi cuenta
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Crea tu cuenta de cliente"
      subtitle="Reserva canchas en Pitalito y lleva el historial de tus pagos."
      footer={
        <span>
          ¿Ya tienes cuenta?{" "}
          <Link to={`/ingresar${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[#23866B] hover:underline">
            Inicia sesión
          </Link>
        </span>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nombre" htmlFor="reg-first" error={errors.firstName}>
            <Input id="reg-first" value={form.firstName} onChange={(event) => update("firstName", event.target.value)} autoComplete="given-name" required />
          </Field>
          <Field label="Apellido" htmlFor="reg-last" error={errors.lastName}>
            <Input id="reg-last" value={form.lastName} onChange={(event) => update("lastName", event.target.value)} autoComplete="family-name" required />
          </Field>
        </div>
        <Field label="Correo electrónico" htmlFor="reg-email" error={errors.email}>
          <Input id="reg-email" type="email" value={form.email} onChange={(event) => update("email", event.target.value)} autoComplete="email" required />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Teléfono" htmlFor="reg-phone" error={errors.phone} hint="Ej. +57 320 555 0105">
            <Input id="reg-phone" value={form.phone} onChange={(event) => update("phone", event.target.value)} autoComplete="tel" required />
          </Field>
          <Field label="Dirección" htmlFor="reg-address" error={errors.address}>
            <Input id="reg-address" value={form.address} onChange={(event) => update("address", event.target.value)} autoComplete="street-address" required />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Contraseña" htmlFor="reg-password" error={errors.password} hint="Mínimo 10 caracteres.">
            <div className="relative">
              <Input
                id="reg-password"
                type={showPassword ? "text" : "password"}
                value={form.password}
                onChange={(event) => update("password", event.target.value)}
                autoComplete="new-password"
                className="pr-10"
                required
              />
              <button
                type="button"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#64706A] hover:text-[#173F35]"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
              >
                {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </Field>
          <Field label="Confirmar contraseña" htmlFor="reg-confirm" error={errors.confirm}>
            <Input
              id="reg-confirm"
              type={showPassword ? "text" : "password"}
              value={form.confirm}
              onChange={(event) => update("confirm", event.target.value)}
              autoComplete="new-password"
              required
            />
          </Field>
        </div>

        {general && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{general}</p>}

        <Button type="submit" disabled={submitting} className="w-full bg-[#173F35] font-bold hover:bg-[#102E27]">
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
          {submitting ? "Creando cuenta…" : "Crear cuenta"}
        </Button>
        <p className="text-center text-[0.65rem] leading-relaxed text-[#8A948F]">
          Al registrarte aceptas las condiciones de esta demostración. No se solicitan datos financieros reales.
        </p>
      </form>
    </AuthShell>
  );
}
