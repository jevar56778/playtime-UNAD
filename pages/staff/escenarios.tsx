import { useEffect, useMemo, useState } from "react";
import { ImagePlus, Pencil, Plus, Power, Search, Store, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api, uploadImage } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { money } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { UserRecord, Venue } from "@/lib/types";
import {
  EmptyState,
  ErrorNote,
  Field,
  LoadingBlock,
  PageHeader,
  Panel,
  SectionTitle,
} from "@/components/shared";
import { FilterChips } from "@/components/status-filter";
import { VenueImage } from "@/components/venue-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const DAY_LABELS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

interface VenueForm {
  name: string;
  description: string;
  type: string;
  address: string;
  neighborhood: string;
  pricePerHour: string;
  capacity: string;
  openTime: string;
  closeTime: string;
  openDays: number[];
  ownerId: string;
  active: boolean;
}

const EMPTY_FORM: VenueForm = {
  name: "",
  description: "",
  type: "futbol8",
  address: "",
  neighborhood: "",
  pricePerHour: "60000",
  capacity: "14",
  openTime: "08:00",
  closeTime: "22:00",
  openDays: [1, 2, 3, 4, 5, 6, 0],
  ownerId: "",
  active: true,
};

function fromVenue(venue: Venue): VenueForm {
  return {
    name: venue.name,
    description: venue.description,
    type: venue.type,
    address: venue.address,
    neighborhood: venue.neighborhood,
    pricePerHour: String(venue.pricePerHour),
    capacity: String(venue.capacity),
    openTime: venue.openTime,
    closeTime: venue.closeTime,
    openDays: [...venue.openDays],
    ownerId: venue.ownerId,
    active: venue.active,
  };
}

export function StaffVenuesPage() {
  const { can, hasRole } = useAuth();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [type, setType] = useState("");
  const [active, setActive] = useState("");
  const [editing, setEditing] = useState<Venue | "new" | null>(null);
  const [form, setForm] = useState<VenueForm>(EMPTY_FORM);
  const [fieldError, setFieldError] = useState<{ field?: string; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    const handle = window.setTimeout(() => setDebounced(search.trim()), 300);
    return () => window.clearTimeout(handle);
  }, [search]);

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (debounced) params.set("q", debounced);
    if (type) params.set("type", type);
    if (active) params.set("active", active);
    const text = params.toString();
    return `/api/venues${text ? `?${text}` : ""}`;
  }, [debounced, type, active]);

  const { data, loading, error, reload } = useApi<{ items: Venue[]; types: { code: string; label: string }[] }>(query);
  const isAdmin = hasRole("admin_principal", "admin_operativo");
  const ownersApi = useApi<{ items: UserRecord[] }>(isAdmin ? "/api/users?role=propietario" : null);
  const owners = ownersApi.data?.items.filter((owner) => owner.active) ?? [];
  const items = data?.items ?? [];
  const canWrite = can("venues.write") && !hasRole("empleado");
  const currentEdit = editing && editing !== "new" ? items.find((venue) => venue.id === editing.id) ?? editing : null;

  const openNew = () => {
    setForm({ ...EMPTY_FORM, ownerId: owners[0]?.id ?? "" });
    setFieldError(null);
    setEditing("new");
  };

  const openEdit = (venue: Venue) => {
    setForm(fromVenue(venue));
    setFieldError(null);
    setEditing(venue);
  };

  const save = async () => {
    setSaving(true);
    setFieldError(null);
    const payload: Record<string, unknown> = {
      name: form.name.trim(),
      description: form.description.trim(),
      type: form.type,
      address: form.address.trim(),
      neighborhood: form.neighborhood.trim(),
      pricePerHour: Number(form.pricePerHour),
      capacity: Number(form.capacity),
      openTime: form.openTime,
      closeTime: form.closeTime,
      openDays: form.openDays,
    };
    if (isAdmin) payload.ownerId = form.ownerId;
    if (editing !== "new") payload.active = form.active;
    try {
      if (editing === "new") {
        const result = await api<{ venue: Venue }>("/api/venues", { method: "POST", body: payload });
        toast.success("Escenario creado. Puedes agregar fotos desde el detalle.");
        setEditing(result.venue);
        setForm(fromVenue(result.venue));
        reload();
      } else if (editing) {
        const result = await api<{ venue: Venue }>(`/api/venues/${editing.id}`, { method: "PATCH", body: payload });
        toast.success("Cambios guardados.");
        setEditing(result.venue);
        setForm(fromVenue(result.venue));
        reload();
      }
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      const message = apiError?.message ?? "No se pudo guardar el escenario.";
      setFieldError({ field: apiError?.field, message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (venue: Venue) => {
    setBusyId(venue.id);
    try {
      await api(`/api/venues/${venue.id}`, { method: "PATCH", body: { active: !venue.active } });
      toast.success(venue.active ? "Escenario desactivado." : "Escenario activado.");
      reload();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo actualizar el estado.");
    } finally {
      setBusyId("");
    }
  };

  const uploadPhoto = async (file: File | null) => {
    if (!file || !currentEdit) return;
    setUploading(true);
    try {
      const result = await uploadImage<{ venue: Venue }>(`/api/venues/${currentEdit.id}/photos`, file);
      setEditing(result.venue);
      toast.success("Foto agregada.");
      reload();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo subir la foto.");
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = async (photoId: string) => {
    if (!currentEdit) return;
    setUploading(true);
    try {
      const result = await api<{ venue: Venue }>(`/api/venues/${currentEdit.id}/photos/${photoId}`, { method: "DELETE" });
      setEditing(result.venue);
      toast.success("Foto eliminada.");
      reload();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo eliminar la foto.");
    } finally {
      setUploading(false);
    }
  };

  const toggleDay = (day: number) => {
    setForm((current) => ({
      ...current,
      openDays: current.openDays.includes(day)
        ? current.openDays.filter((value) => value !== day)
        : [...current.openDays, day].sort((a, b) => a - b),
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operación"
        title="Escenarios"
        description={
          canWrite
            ? "Administra los escenarios deportivos, sus horarios, tarifas y fotografías."
            : "Consulta los escenarios asignados a tu operación. La edición está reservada a administradores y propietarios."
        }
        action={
          canWrite ? (
            <Button onClick={openNew}>
              <Plus className="size-4" /> Nuevo escenario
            </Button>
          ) : undefined
        }
      />

      <Panel className="space-y-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre, dirección o barrio"
              className="pl-9"
              aria-label="Buscar escenarios"
            />
          </div>
          <select
            value={type}
            onChange={(event) => setType(event.target.value)}
            aria-label="Tipo de escenario"
            className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30"
          >
            <option value="">Todos los tipos</option>
            {(data?.types ?? []).map((option) => (
              <option key={option.code} value={option.code}>
                {option.label}
              </option>
            ))}
          </select>
          <FilterChips
            value={active}
            onChange={setActive}
            options={[
              { value: "", label: "Todos" },
              { value: "true", label: "Activos" },
              { value: "false", label: "Inactivos" },
            ]}
          />
        </div>

        {error ? (
          <ErrorNote message={error.message} onRetry={reload} />
        ) : loading ? (
          <LoadingBlock label="Cargando escenarios…" />
        ) : items.length === 0 ? (
          <EmptyState
            title="No hay escenarios con estos filtros"
            description={canWrite ? "Crea el primer escenario para empezar a recibir reservas." : "Ajusta la búsqueda o los filtros."}
            icon={Store}
            action={canWrite ? <Button onClick={openNew}>Crear escenario</Button> : undefined}
          />
        ) : (
          <div className="space-y-3">
            {items.map((venue) => (
              <div
                key={venue.id}
                className="flex flex-col gap-4 rounded-xl border border-[#E1E4DA] p-3 sm:flex-row sm:items-center"
              >
                <div className="h-28 w-full shrink-0 overflow-hidden rounded-lg sm:h-20 sm:w-28">
                  <VenueImage src={venue.photoUrl} alt={venue.name} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-[#173F35]">{venue.name}</p>
                    <span className="rounded-full bg-[#E9E8DF] px-2 py-0.5 text-[0.65rem] font-bold uppercase tracking-wider text-[#4C5A54]">
                      {venue.typeLabel}
                    </span>
                    <span
                      className={
                        venue.active
                          ? "rounded-full bg-emerald-50 px-2 py-0.5 text-[0.65rem] font-bold text-emerald-700"
                          : "rounded-full bg-stone-100 px-2 py-0.5 text-[0.65rem] font-bold text-stone-600"
                      }
                    >
                      {venue.active ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <p className="truncate text-xs text-muted-foreground">
                    {venue.address} · {venue.neighborhood}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#4C5A54]">
                    <span className="font-semibold">{money(venue.pricePerHour)}/hora</span>
                    <span>{venue.openTime}–{venue.closeTime}</span>
                    <span>Cap. {venue.capacity}</span>
                    {venue.owner && <span className="hidden lg:inline">Responsable: {venue.owner.name}</span>}
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-[0.7rem] text-muted-foreground">
                    <Users className="size-3" /> {venue.stats?.bookings ?? 0} reservas · {venue.stats?.today ?? 0} hoy
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  {canWrite && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => openEdit(venue)}>
                        <Pencil className="size-3.5" /> Editar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={busyId === venue.id}
                        onClick={() => toggleActive(venue)}
                      >
                        <Power className="size-3.5" /> {venue.active ? "Desactivar" : "Activar"}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Nuevo escenario" : `Editar ${currentEdit?.name ?? "escenario"}`}</DialogTitle>
            <DialogDescription>
              Los datos se guardan en la base de datos. Los horarios se usan para calcular la disponibilidad real.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombre del escenario" htmlFor="venue-name" error={fieldError?.field === "name" ? fieldError.message : undefined}>
              <Input id="venue-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} maxLength={90} />
            </Field>
            <Field label="Tipo" htmlFor="venue-type">
              <select
                id="venue-type"
                value={form.type}
                onChange={(event) => setForm({ ...form, type: event.target.value })}
                className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
              >
                {(data?.types ?? [
                  { code: "futbol5", label: "Fútbol 5" },
                  { code: "futbol", label: "Fútbol" },
                  { code: "futbol8", label: "Fútbol 8" },
                  { code: "microfutbol", label: "Microfútbol" },
                  { code: "baloncesto", label: "Baloncesto" },
                  { code: "voleibol", label: "Voleibol" },
                  { code: "tenis", label: "Tenis" },
                  { code: "multiple", label: "Múltiple" },
                ]).map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label="Descripción"
              htmlFor="venue-description"
              hint="Mínimo 20 caracteres"
              error={fieldError?.field === "description" ? fieldError.message : undefined}
              className="sm:col-span-2"
            >
              <Textarea
                id="venue-description"
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                maxLength={1200}
                rows={3}
              />
            </Field>
            <Field label="Dirección" htmlFor="venue-address" error={fieldError?.field === "address" ? fieldError.message : undefined}>
              <Input id="venue-address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
            </Field>
            <Field label="Barrio / zona" htmlFor="venue-neighborhood" error={fieldError?.field === "neighborhood" ? fieldError.message : undefined}>
              <Input
                id="venue-neighborhood"
                value={form.neighborhood}
                onChange={(event) => setForm({ ...form, neighborhood: event.target.value })}
                maxLength={60}
              />
            </Field>
            <Field label="Precio por hora (COP)" htmlFor="venue-price" error={fieldError?.field === "pricePerHour" ? fieldError.message : undefined}>
              <Input
                id="venue-price"
                type="number"
                min={1000}
                step={1000}
                value={form.pricePerHour}
                onChange={(event) => setForm({ ...form, pricePerHour: event.target.value })}
              />
            </Field>
            <Field label="Capacidad (personas)" htmlFor="venue-capacity" error={fieldError?.field === "capacity" ? fieldError.message : undefined}>
              <Input
                id="venue-capacity"
                type="number"
                min={1}
                value={form.capacity}
                onChange={(event) => setForm({ ...form, capacity: event.target.value })}
              />
            </Field>
            <Field label="Apertura" htmlFor="venue-open">
              <Input id="venue-open" type="time" value={form.openTime} onChange={(event) => setForm({ ...form, openTime: event.target.value })} />
            </Field>
            <Field label="Cierre" htmlFor="venue-close">
              <Input id="venue-close" type="time" value={form.closeTime} onChange={(event) => setForm({ ...form, closeTime: event.target.value })} />
            </Field>
            <Field label="Días de atención" className="sm:col-span-2">
              <div className="flex flex-wrap gap-1.5">
                {DAY_LABELS.map((label, day) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={
                      form.openDays.includes(day)
                        ? "rounded-full bg-[#173F35] px-3 py-1.5 text-xs font-semibold text-white"
                        : "rounded-full border border-[#D8DBD1] bg-white px-3 py-1.5 text-xs font-semibold text-[#4C5A54]"
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </Field>
            {isAdmin && (
              <Field
                label="Propietario responsable"
                htmlFor="venue-owner"
                hint={owners.length ? undefined : "No hay propietarios activos. Crea uno en Usuarios."}
                error={fieldError?.field === "ownerId" ? fieldError.message : undefined}
                className="sm:col-span-2"
              >
                <select
                  id="venue-owner"
                  value={form.ownerId}
                  onChange={(event) => setForm({ ...form, ownerId: event.target.value })}
                  className="h-9 w-full rounded-md border border-input bg-white px-3 text-sm"
                >
                  <option value="">Selecciona un propietario</option>
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.fullName} · {owner.email}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {editing !== "new" && (
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => setForm({ ...form, active: event.target.checked })}
                  className="size-4 accent-[#23866B]"
                />
                Escenario activo (visible para reservas)
              </label>
            )}
          </div>

          {fieldError && !fieldError.field && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{fieldError.message}</p>
          )}

          {currentEdit && (
            <div className="rounded-xl border border-[#E1E4DA] p-4">
              <SectionTitle
                title="Fotografías"
                description="Máximo 6 imágenes por escenario. La primera se usa como portada."
                action={
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#D8DBD1] px-3 py-1.5 text-xs font-semibold hover:bg-[#F7F8F5]">
                    <ImagePlus className="size-3.5" />
                    {uploading ? "Procesando…" : "Agregar foto"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      disabled={uploading || (currentEdit.photos?.length ?? 0) >= 6}
                      onChange={(event) => {
                        void uploadPhoto(event.target.files?.[0] ?? null);
                        event.target.value = "";
                      }}
                    />
                  </label>
                }
              />
              {(currentEdit.photos ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D8DBD1] py-6 text-center text-xs text-muted-foreground">
                  Sin fotos todavía. Se mostrará la imagen de portada por defecto.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {(currentEdit.photos ?? []).map((photo) => (
                    <div key={photo.id} className="group relative overflow-hidden rounded-lg">
                      <div className="aspect-[4/3]">
                        <VenueImage src={photo.url} alt="Foto del escenario" />
                      </div>
                      <button
                        type="button"
                        onClick={() => removePhoto(photo.id)}
                        disabled={uploading}
                        className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white hover:bg-rose-600"
                        aria-label="Eliminar foto"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cerrar
            </Button>
            <Button onClick={save} disabled={saving || (isAdmin && !form.ownerId)}>
              {saving ? "Guardando…" : editing === "new" ? "Crear escenario" : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
