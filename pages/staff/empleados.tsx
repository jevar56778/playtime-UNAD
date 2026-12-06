import { useMemo, useState } from "react";
import { MapPin, Pencil, Plus, Search, UserCog, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { formatDate, initials } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { UserRecord, Venue } from "@/lib/types";
import {
  EmptyState,
  ErrorNote,
  Field,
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface EmployeeForm {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  password: string;
  venueIds: string[];
  active: boolean;
}

const EMPTY_FORM: EmployeeForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  address: "",
  password: "",
  venueIds: [],
  active: true,
};

export function StaffEmployeesPage() {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<UserRecord | "new" | null>(null);
  const [form, setForm] = useState<EmployeeForm>(EMPTY_FORM);
  const [errorField, setErrorField] = useState<{ field?: string; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  const { data, loading, error, reload } = useApi<{ items: UserRecord[]; venues: Venue[] }>("/api/employees");
  const employees = data?.items ?? [];
  const venues = data?.venues ?? [];

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return employees;
    return employees.filter((employee) =>
      [employee.fullName, employee.email, employee.phone, ...(employee.venueNames ?? [])].some((value) =>
        String(value ?? "").toLowerCase().includes(term),
      ),
    );
  }, [employees, search]);

  const openNew = () => {
    setForm({ ...EMPTY_FORM, venueIds: venues.length === 1 ? [venues[0].id] : [] });
    setErrorField(null);
    setEditing("new");
  };

  const openEdit = (employee: UserRecord) => {
    setForm({
      firstName: employee.firstName,
      lastName: employee.lastName,
      email: employee.email,
      phone: employee.phone,
      address: employee.address,
      password: "",
      venueIds: employee.venueIds ?? [],
      active: employee.active,
    });
    setErrorField(null);
    setEditing(employee);
  };

  const save = async () => {
    setSaving(true);
    setErrorField(null);
    try {
      if (editing === "new") {
        await api("/api/users", {
          method: "POST",
          body: {
            firstName: form.firstName.trim(),
            lastName: form.lastName.trim(),
            email: form.email.trim(),
            phone: form.phone.trim(),
            address: form.address.trim(),
            password: form.password,
            role: "empleado",
            venueIds: form.venueIds,
          },
        });
        toast.success("Empleado creado con sus escenarios asignados.");
      } else if (editing) {
        const payload: Record<string, unknown> = {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          venueIds: form.venueIds,
        };
        if (form.password) payload.password = form.password;
        await api(`/api/users/${editing.id}`, { method: "PATCH", body: payload });
        if (form.active !== editing.active) {
          await api(`/api/users/${editing.id}`, { method: "PATCH", body: { active: form.active } });
        }
        toast.success("Datos del empleado actualizados.");
      }
      setEditing(null);
      reload();
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : null;
      const message = apiError?.message ?? "No se pudo guardar el empleado.";
      setErrorField({ field: apiError?.field, message });
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (employee: UserRecord) => {
    setBusyId(employee.id);
    try {
      await api(`/api/users/${employee.id}`, { method: "PATCH", body: { active: !employee.active } });
      toast.success(employee.active ? "Empleado desactivado." : "Empleado activado.");
      reload();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : "No se pudo actualizar el empleado.");
    } finally {
      setBusyId("");
    }
  };

  const toggleVenue = (venueId: string) => {
    setForm((current) => ({
      ...current,
      venueIds: current.venueIds.includes(venueId)
        ? current.venueIds.filter((id) => id !== venueId)
        : [...current.venueIds, venueId],
    }));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Equipo"
        title="Empleados"
        description="Crea empleados y asigna los escenarios que pueden operar. Cada empleado solo verá reservas y movimientos de sus escenarios asignados."
        action={
          <Button onClick={openNew}>
            <UserPlus className="size-4" /> Nuevo empleado
          </Button>
        }
      />

      <Panel className="space-y-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre, correo o escenario"
            className="pl-9"
            aria-label="Buscar empleados"
          />
        </div>

        {error ? (
          <ErrorNote message={error.message} onRetry={reload} />
        ) : loading ? (
          <LoadingBlock label="Cargando empleados…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={employees.length ? "Sin resultados" : "Aún no hay empleados"}
            description={
              employees.length
                ? "Prueba con otro término de búsqueda."
                : "Crea el primer empleado y asígnale desde qué escenarios puede operar."
            }
            icon={UserCog}
            action={
              !employees.length ? (
                <Button onClick={openNew}>
                  <Plus className="size-4" /> Crear empleado
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filtered.map((employee) => (
              <div key={employee.id} className="rounded-xl border border-[#E1E4DA] p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#E3EFE9] text-sm font-bold text-[#173F35]">
                      {employee.photoUrl ? (
                        <img src={employee.photoUrl} alt={employee.fullName} className="size-full object-cover" />
                      ) : (
                        initials(employee.fullName)
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-[#173F35]">{employee.fullName}</p>
                      <p className="truncate text-xs text-muted-foreground">{employee.email}</p>
                      <p className="text-xs text-muted-foreground">{employee.phone}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <RoleBadge role={employee.role} label={employee.roleLabel} />
                    <span
                      className={
                        employee.active
                          ? "text-[0.68rem] font-bold text-emerald-700"
                          : "text-[0.68rem] font-bold text-stone-500"
                      }
                    >
                      {employee.active ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                </div>
                <div className="mt-3">
                  <p className="flex items-center gap-1 text-[0.65rem] font-bold uppercase tracking-wider text-muted-foreground">
                    <MapPin className="size-3" /> Escenarios asignados
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(employee.venueNames ?? []).length ? (
                      employee.venueNames?.map((name) => (
                        <span key={name} className="rounded-full bg-[#F1F2EA] px-2 py-0.5 text-[0.7rem] font-medium text-[#4C5A54]">
                          {name}
                        </span>
                      ))
                    ) : (
                      <span className="text-[0.7rem] font-medium text-amber-700">Sin escenarios asignados</span>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#EEF0E8] pt-3">
                  <p className="text-[0.68rem] text-muted-foreground">Alta: {formatDate(employee.createdAt.slice(0, 10), "plain")}</p>
                  <div className="flex gap-1">
                    <Button variant="outline" size="sm" onClick={() => openEdit(employee)}>
                      <Pencil className="size-3.5" /> Editar
                    </Button>
                    <Button variant="ghost" size="sm" disabled={busyId === employee.id} onClick={() => toggleActive(employee)}>
                      {employee.active ? "Desactivar" : "Activar"}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Dialog open={Boolean(editing)} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" || !editing ? "Nuevo empleado" : `Editar ${editing.fullName}`}</DialogTitle>
            <DialogDescription>
              El empleado podrá consultar y operar únicamente los escenarios que le asignes.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Nombres" htmlFor="emp-first" error={errorField?.field === "firstName" ? errorField.message : undefined}>
              <Input id="emp-first" value={form.firstName} onChange={(event) => setForm({ ...form, firstName: event.target.value })} />
            </Field>
            <Field label="Apellidos" htmlFor="emp-last" error={errorField?.field === "lastName" ? errorField.message : undefined}>
              <Input id="emp-last" value={form.lastName} onChange={(event) => setForm({ ...form, lastName: event.target.value })} />
            </Field>
            <Field label="Correo electrónico" htmlFor="emp-email" error={errorField?.field === "email" ? errorField.message : undefined}>
              <Input id="emp-email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
            </Field>
            <Field label="Teléfono" htmlFor="emp-phone" error={errorField?.field === "phone" ? errorField.message : undefined}>
              <Input id="emp-phone" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
            </Field>
            <Field
              label="Dirección"
              htmlFor="emp-address"
              error={errorField?.field === "address" ? errorField.message : undefined}
              className="sm:col-span-2"
            >
              <Input id="emp-address" value={form.address} onChange={(event) => setForm({ ...form, address: event.target.value })} />
            </Field>
            <Field
              label={editing === "new" ? "Contraseña temporal" : "Nueva contraseña (opcional)"}
              htmlFor="emp-password"
              hint="Mínimo 10 caracteres. El empleado puede cambiarla después."
              error={errorField?.field === "password" ? errorField.message : undefined}
              className="sm:col-span-2"
            >
              <Input
                id="emp-password"
                type="password"
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                autoComplete="new-password"
              />
            </Field>
            <div className="sm:col-span-2">
              <p className="mb-1.5 text-xs font-semibold text-[#34433D]">Escenarios asignados</p>
              {venues.length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#D8DBD1] px-3 py-3 text-xs text-muted-foreground">
                  No hay escenarios disponibles para asignar.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {venues.map((venue) => (
                    <label
                      key={venue.id}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#E1E4DA] px-3 py-2 text-xs hover:bg-[#F7F8F5]"
                    >
                      <input
                        type="checkbox"
                        checked={form.venueIds.includes(venue.id)}
                        onChange={() => toggleVenue(venue.id)}
                        className="size-4 accent-[#23866B]"
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-[#173F35]">{venue.name}</span>
                        <span className="block text-[0.68rem] text-muted-foreground">{venue.neighborhood}</span>
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {errorField?.field === "venueIds" && <p className="mt-1 text-xs text-rose-600">{errorField.message}</p>}
            </div>
            {editing !== "new" && (
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => setForm({ ...form, active: event.target.checked })}
                  className="size-4 accent-[#23866B]"
                />
                Empleado activo (puede iniciar sesión)
              </label>
            )}
          </div>

          {errorField && !errorField.field && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">{errorField.message}</p>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={saving || (editing === "new" && form.password.length < 10)}>
              {saving ? "Guardando…" : editing === "new" ? "Crear empleado" : "Guardar cambios"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
