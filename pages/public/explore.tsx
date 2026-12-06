import { useMemo, useState, type FormEvent } from "react";
import { Filter, MapPin, Search, SlidersHorizontal, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { navigate, parseLocation, useLocation } from "@/lib/router";
import { useApi } from "@/lib/use-api";
import { formatDate, todayBogota } from "@/lib/format";
import type { PublicVenueMeta, Venue } from "@/lib/types";
import { SiteHeader } from "@/components/site-header";
import { VenueCard } from "@/components/venue-card";
import { EmptyState, ErrorNote, LoadingBlock } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/shared";

interface PublicVenues {
  items: Venue[];
  meta: PublicVenueMeta;
}

const PRICE_OPTIONS = [
  { value: "", label: "Cualquier precio" },
  { value: "60000", label: "Hasta $ 60.000" },
  { value: "80000", label: "Hasta $ 80.000" },
  { value: "100000", label: "Hasta $ 100.000" },
];

const TIME_OPTIONS = [
  { value: "", label: "Cualquier hora" },
  ...Array.from({ length: 16 }, (_, index) => {
    const hour = index + 6;
    const value = `${String(hour).padStart(2, "0")}:00`;
    return { value, label: value };
  }),
];

export function ExplorePage() {
  const { settings } = useAuth();
  const location = useLocation();
  const parsed = parseLocation(location);
  const today = todayBogota();

  const [query, setQuery] = useState(parsed.query.get("q") ?? "");
  const [type, setType] = useState(parsed.query.get("type") ?? "");
  const [neighborhood, setNeighborhood] = useState(parsed.query.get("neighborhood") ?? "");
  const [maxPrice, setMaxPrice] = useState(parsed.query.get("maxPrice") ?? "");
  const [date, setDate] = useState(parsed.query.get("date") ?? "");
  const [time, setTime] = useState(parsed.query.get("time") ?? "");
  const [showFilters, setShowFilters] = useState(false);

  const params = useMemo(() => {
    const search = new URLSearchParams();
    if (query.trim()) search.set("q", query.trim());
    if (type) search.set("type", type);
    if (neighborhood) search.set("neighborhood", neighborhood);
    if (maxPrice) search.set("maxPrice", maxPrice);
    if (date) search.set("date", date);
    if (time) search.set("time", time);
    return search.toString();
  }, [query, type, neighborhood, maxPrice, date, time]);

  const { data, loading, error, reload } = useApi<PublicVenues>(
    `/api/public/venues${params ? `?${params}` : ""}`,
  );
  const meta = data?.meta;
  const venues = data?.items ?? [];
  const activeFilters = [type, neighborhood, maxPrice, date, time].filter(Boolean).length;

  const syncUrl = (next: {
    q?: string; type?: string; neighborhood?: string; maxPrice?: string; date?: string; time?: string;
  }) => {
    const search = new URLSearchParams();
    const values = {
      q: next.q ?? query,
      type: next.type ?? type,
      neighborhood: next.neighborhood ?? neighborhood,
      maxPrice: next.maxPrice ?? maxPrice,
      date: next.date ?? date,
      time: next.time ?? time,
    };
    Object.entries(values).forEach(([key, value]) => {
      if (value) search.set(key, value);
    });
    const suffix = search.toString();
    navigate(`/explorar${suffix ? `?${suffix}` : ""}`, { scroll: false });
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    syncUrl({});
  };

  const clearFilters = () => {
    setQuery("");
    setType("");
    setNeighborhood("");
    setMaxPrice("");
    setDate("");
    setTime("");
    navigate("/explorar", { scroll: false });
  };

  const chooseType = (value: string) => {
    const next = type === value ? "" : value;
    setType(next);
    syncUrl({ type: next });
  };

  return (
    <div className="min-h-dvh">
      <SiteHeader />

      <section className="border-b border-[#D8DBD1] bg-[#E9E8DF]/60 pt-grain">
        <div className="pt-container py-9 md:py-12">
          <p className="pt-label mb-2">Agenda deportiva de Pitalito</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#173F35] md:text-4xl">
            Encuentra tu próximo escenario
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#5D6A63]">
            {settings?.bookingDaysAhead
              ? `Puedes reservar hasta con ${settings.bookingDaysAhead} días de anticipación. `
              : ""}
            Filtra por deporte, barrio, precio y disponibilidad.
          </p>

          <form onSubmit={submit} className="mt-6 rounded-[var(--radius)] border border-[#D2D5C8] bg-white p-3 shadow-sm md:p-4">
            <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_auto]">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#8A948F]" />
                <Input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Busca por nombre, barrio o dirección…"
                  className="h-11 pl-9"
                  aria-label="Buscar escenarios"
                />
              </label>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  value={date}
                  min={today}
                  onChange={(event) => {
                    setDate(event.target.value);
                    syncUrl({ date: event.target.value });
                  }}
                  className="h-11 flex-1"
                  aria-label="Fecha de reserva"
                />
                <select
                  value={time}
                  onChange={(event) => {
                    setTime(event.target.value);
                    syncUrl({ time: event.target.value });
                  }}
                  className="h-11 flex-1 rounded-md border border-input bg-white px-2 text-sm"
                  aria-label="Hora de reserva"
                >
                  {TIME_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="h-11 flex-1 bg-[#23866B] px-5 font-bold hover:bg-[#1c6f59] md:flex-none">
                  <Search className="size-4" /> Buscar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 md:hidden"
                  onClick={() => setShowFilters((value) => !value)}
                  aria-label="Mostrar filtros"
                >
                  <Filter className="size-4" />
                  {activeFilters > 0 && (
                    <span className="grid size-5 place-items-center rounded-full bg-[#23866B] text-[0.6rem] font-bold text-white">
                      {activeFilters}
                    </span>
                  )}
                </Button>
              </div>
            </div>

            <div className={`${showFilters ? "block" : "hidden"} mt-3 md:block`}>
              <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-[#E1E3DA] pt-3">
                <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-bold text-[#4C5A54]">
                  <SlidersHorizontal className="size-3.5" /> Deporte:
                </span>
                <button
                  type="button"
                  onClick={() => chooseType("")}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${!type ? "border-[#173F35] bg-[#173F35] text-white" : "border-[#D8DBD1] bg-white text-[#4C5A54] hover:border-[#23866B]"}`}
                >
                  Todos
                </button>
                {(meta?.types ?? []).map((option) => (
                  <button
                    key={option.code}
                    type="button"
                    onClick={() => chooseType(option.code)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${type === option.code ? "border-[#173F35] bg-[#173F35] text-white" : "border-[#D8DBD1] bg-white text-[#4C5A54] hover:border-[#23866B]"}`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Barrio">
                  <select
                    value={neighborhood}
                    onChange={(event) => {
                      setNeighborhood(event.target.value);
                      syncUrl({ neighborhood: event.target.value });
                    }}
                    className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                  >
                    <option value="">Todos los barrios</option>
                    {(meta?.neighborhoods ?? []).map((item) => (
                      <option key={item} value={item}>{item}</option>
                    ))}
                  </select>
                </Field>
                <Field label="Precio máximo por hora">
                  <select
                    value={maxPrice}
                    onChange={(event) => {
                      setMaxPrice(event.target.value);
                      syncUrl({ maxPrice: event.target.value });
                    }}
                    className="h-10 w-full rounded-md border border-input bg-white px-3 text-sm"
                  >
                    {PRICE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </Field>
                <div className="flex items-end">
                  <Button type="button" variant="outline" className="h-10 w-full" onClick={clearFilters}>
                    <X className="size-4" /> Limpiar filtros
                  </Button>
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>

      <section className="pt-container py-8 md:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-semibold text-[#4C5A54]">
            {loading ? "Buscando escenarios…" : `${venues.length} escenario${venues.length === 1 ? "" : "s"} disponible${venues.length === 1 ? "" : "s"}`}
            {date && !loading && <span className="ml-2 rounded-full bg-[#E3EFE9] px-2.5 py-1 text-[0.68rem] font-bold text-[#173F35]">{formatDate(date, "short")}{time ? ` · ${time}` : ""}</span>}
          </p>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#64706A]">
            <MapPin className="size-3.5 text-[#23866B]" /> Pitalito, Huila
          </span>
        </div>

        {error && <ErrorNote message={error.message} onRetry={reload} />}

        {loading ? (
          <LoadingBlock label="Consultando la agenda de Pitalito…" />
        ) : venues.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {venues.map((venue) => (
              <VenueCard key={venue.id} venue={venue} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No encontramos escenarios con esos filtros"
            description="Prueba con otro deporte, barrio o fecha. También puedes limpiar los filtros para ver toda la agenda."
            action={<Button onClick={clearFilters} className="bg-[#23866B] hover:bg-[#1c6f59]">Ver toda la agenda</Button>}
            className="bg-white"
          />
        )}
      </section>
    </div>
  );
}
