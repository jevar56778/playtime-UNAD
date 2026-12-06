import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2, LogIn, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Link, navigate, parseLocation, useLocation } from "@/lib/router";
import { AuthShell } from "@/components/auth-shell";
import { Field, RoleBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginPage() {
  const { user, demo, login } = useAuth();
  const location = useLocation();
  const next = parseLocation(location).query.get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const destination = (role: string) => {
    if (next && next.startsWith("/")) return next;
    return role === "cliente" ? "/mis-reservas" : "/panel";
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const signed = await login(email.trim(), password);
      toast.success(`Bienvenido, ${signed.firstName}.`);
      navigate(destination(signed.role));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (accountEmail: string) => {
    if (!demo?.password) return;
    setEmail(accountEmail);
    setPassword(demo.password);
    setSubmitting(true);
    setError(null);
    try {
      const signed = await login(accountEmail, demo.password);
      toast.success(`Sesión iniciada como ${signed.roleLabel}.`);
      navigate(destination(signed.role));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  };

  const verifyDemo = async () => {
    try {
      const result = await api<{ ok: boolean; service: string }>("/api/health");
      toast.success("Servicio disponible", { description: `Hora del servidor: ${new Date().toLocaleTimeString("es-CO")} · ${result.service ?? "playtime"}` });
    } catch {
      toast.error("No se pudo contactar el servicio.");
    }
  };

  if (user) {
    return (
      <AuthShell
        title="Ya tienes una sesión activa"
        subtitle={`Estás conectado como ${user.fullName} (${user.roleLabel}).`}
        footer={<Link to="/" className="font-semibold text-[#23866B] hover:underline">Volver al sitio</Link>}
      >
        <div className="space-y-3">
          <Button className="w-full bg-[#23866B] hover:bg-[#1c6f59]" onClick={() => navigate(destination(user.role))}>
            Continuar como {user.firstName}
          </Button>
          <Button variant="outline" className="w-full" onClick={() => navigate("/perfil")}>Ver mi perfil</Button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Ingresa a PLAYTIME"
      subtitle="Administra tus reservas o accede al panel de gestión."
      footer={
        <span>
          ¿Aún no tienes cuenta?{" "}
          <Link to={`/registro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-[#23866B] hover:underline">
            Regístrate gratis
          </Link>
        </span>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <Field label="Correo electrónico" htmlFor="login-email">
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="tu@correo.com"
            required
          />
        </Field>
        <Field label="Contraseña" htmlFor="login-password">
          <div className="relative">
            <Input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Mínimo 10 caracteres"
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

        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{error}</p>}

        <Button type="submit" disabled={submitting} className="w-full bg-[#173F35] font-bold hover:bg-[#102E27]">
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
          {submitting ? "Ingresando…" : "Ingresar"}
        </Button>
      </form>

      {demo?.seeded && demo.accounts.length > 0 && (
        <div className="mt-6 rounded-xl border border-[#CBE0D6] bg-[#E3EFE9] p-4">
          <p className="flex items-center gap-1.5 text-[0.68rem] font-bold uppercase tracking-[0.12em] text-[#173F35]">
            <Sparkles className="size-3.5 text-[#23866B]" /> Cuentas de demostración
          </p>
          <p className="mt-1 text-[0.68rem] text-[#4C5A54]">
            Contraseña para todas: <span className="font-mono font-bold">{demo.password}</span>. Pulsa una cuenta para entrar.
          </p>
          <div className="mt-3 grid gap-1.5">
            {demo.accounts.map((account) => (
              <button
                key={account.email}
                type="button"
                disabled={submitting}
                onClick={() => void quickLogin(account.email)}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#CBE0D6] bg-white px-3 py-2 text-left transition-colors hover:border-[#23866B] disabled:opacity-60"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-[#173F35]">{account.name}</span>
                  <span className="block truncate text-[0.62rem] text-[#64706A]">{account.email}</span>
                </span>
                <RoleBadge role={account.role} label={account.roleLabel} />
              </button>
            ))}
          </div>
          <button type="button" onClick={() => void verifyDemo()} className="mt-2 text-[0.62rem] font-semibold text-[#23866B] underline-offset-2 hover:underline">
            Verificar conexión con el servicio
          </button>
        </div>
      )}
    </AuthShell>
  );
}
