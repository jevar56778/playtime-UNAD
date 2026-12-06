import { useRef, useState, type FormEvent } from "react";
import { Camera, KeyRound, Loader2, Save, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError, uploadImage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDateTime, initials } from "@/lib/format";
import type { SessionUser } from "@/lib/types";
import { RoleBadge, Field, PageHeader, Panel } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({
    firstName: user?.firstName ?? "",
    lastName: user?.lastName ?? "",
    phone: user?.phone ?? "",
    address: user?.address ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [changing, setChanging] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  if (!user) return null;

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await api<{ user: SessionUser }>("/api/auth/profile", {
        method: "PATCH",
        body: form,
      });
      setUser(result.user);
      toast.success("Perfil actualizado.");
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo guardar el perfil.");
    } finally {
      setSaving(false);
    }
  };

  const uploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona una imagen JPG, PNG o WebP.");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error("La imagen no puede superar 6 MB.");
      return;
    }
    setUploading(true);
    try {
      const result = await uploadImage<{ user: SessionUser }>("/api/auth/avatar", file);
      setUser(result.user);
      toast.success("Foto de perfil actualizada.");
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    if (passwords.next.length < 10) {
      setPasswordError("La nueva contraseña debe tener al menos 10 caracteres.");
      return;
    }
    if (passwords.next !== passwords.confirm) {
      setPasswordError("Las contraseñas nuevas no coinciden.");
      return;
    }
    setChanging(true);
    try {
      await api("/api/auth/password", {
        method: "POST",
        body: { currentPassword: passwords.current, newPassword: passwords.next },
      });
      setPasswords({ current: "", next: "", confirm: "" });
      toast.success("Contraseña actualizada. Se cerraron las demás sesiones.");
    } catch (caught) {
      setPasswordError(caught instanceof ApiError ? caught.message : "No se pudo cambiar la contraseña.");
    } finally {
      setChanging(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
          eyebrow="Cuenta"
          title="Mi perfil"
          description="Actualiza tus datos de contacto, tu foto y la contraseña de acceso."
          action={<RoleBadge role={user.role} label={user.roleLabel} />}
        />

        <div className="mt-6 grid gap-5 lg:grid-cols-[0.8fr_1.2fr]">
          <Panel className="text-center">
            <div className="mx-auto size-28 overflow-hidden rounded-full border-4 border-[#E3EFE9] bg-[#23866B]">
              {user.photoUrl ? (
                <img src={user.photoUrl} alt={user.fullName} className="size-full object-cover" />
              ) : (
                <span className="grid size-full place-items-center text-2xl font-extrabold text-white">
                  {initials(user.fullName)}
                </span>
              )}
            </div>
            <h2 className="mt-3 text-lg font-extrabold text-[#173F35]">{user.fullName}</h2>
            <p className="text-xs text-[#64706A]">{user.email}</p>
            <div className="mt-2 flex justify-center"><RoleBadge role={user.role} label={user.roleLabel} /></div>

            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => void uploadAvatar(event.target.files?.[0])}
            />
            <Button
              variant="outline"
              className="mt-4 w-full"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
            >
              {uploading ? <Loader2 className="size-4 animate-spin" /> : <Camera className="size-4" />}
              {uploading ? "Subiendo foto…" : "Cambiar foto"}
            </Button>
            <p className="mt-2 text-[0.65rem] text-[#8A948F]">JPG, PNG o WebP · máximo 6 MB</p>

            <div className="mt-5 space-y-1.5 rounded-xl bg-[#F7F8F5] p-3 text-left text-[0.7rem] text-[#64706A]">
              <p><span className="font-semibold text-[#4C5A54]">Miembro desde:</span> {formatDateTime(user.createdAt)}</p>
              <p><span className="font-semibold text-[#4C5A54]">Teléfono:</span> {user.phone}</p>
              <p><span className="font-semibold text-[#4C5A54]">Dirección:</span> {user.address}</p>
            </div>
            <p className="mt-3 flex items-center justify-center gap-1.5 text-[0.65rem] text-[#8A948F]">
              <ShieldCheck className="size-3.5 text-[#23866B]" /> El rol solo lo cambia un administrador autorizado
            </p>
          </Panel>

          <div className="space-y-5">
            <Panel>
              <div className="mb-4 flex items-center gap-2">
                <UserRound className="size-4 text-[#23866B]" />
                <h2 className="text-base font-bold text-[#173F35]">Datos personales</h2>
              </div>
              <form onSubmit={saveProfile} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nombre" htmlFor="profile-first">
                    <Input id="profile-first" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} required />
                  </Field>
                  <Field label="Apellido" htmlFor="profile-last">
                    <Input id="profile-last" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} required />
                  </Field>
                </div>
                <Field label="Correo electrónico" htmlFor="profile-email" hint="El correo identifica tu cuenta y no se puede cambiar aquí.">
                  <Input id="profile-email" value={user.email} disabled />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Teléfono" htmlFor="profile-phone">
                    <Input id="profile-phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} required />
                  </Field>
                  <Field label="Dirección" htmlFor="profile-address">
                    <Input id="profile-address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} required />
                  </Field>
                </div>
                <Button type="submit" disabled={saving} className="bg-[#23866B] font-bold hover:bg-[#1c6f59]">
                  {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
                  {saving ? "Guardando…" : "Guardar cambios"}
                </Button>
              </form>
            </Panel>

            <Panel>
              <div className="mb-4 flex items-center gap-2">
                <KeyRound className="size-4 text-[#23866B]" />
                <h2 className="text-base font-bold text-[#173F35]">Cambiar contraseña</h2>
              </div>
              <form onSubmit={changePassword} className="space-y-3">
                <Field label="Contraseña actual" htmlFor="pw-current">
                  <Input id="pw-current" type="password" autoComplete="current-password" value={passwords.current} onChange={(event) => setPasswords({ ...passwords, current: event.target.value })} required />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Nueva contraseña" htmlFor="pw-next" hint="Mínimo 10 caracteres.">
                    <Input id="pw-next" type="password" autoComplete="new-password" value={passwords.next} onChange={(event) => setPasswords({ ...passwords, next: event.target.value })} required />
                  </Field>
                  <Field label="Confirmar nueva" htmlFor="pw-confirm">
                    <Input id="pw-confirm" type="password" autoComplete="new-password" value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} required />
                  </Field>
                </div>
                {passwordError && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">{passwordError}</p>}
                <Button type="submit" variant="outline" disabled={changing}>
                  {changing ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
                  {changing ? "Actualizando…" : "Actualizar contraseña"}
                </Button>
              </form>
            </Panel>
          </div>
        </div>
    </div>
  );
}
