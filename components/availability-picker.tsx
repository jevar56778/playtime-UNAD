import { useMemo, useState } from "react";
import { CalendarDays, Clock3, Loader2 } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { dayNumber, formatDate, monthShort, todayBogota, weekdayShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AvailabilityDay } from "@/lib/types";

interface AvailabilityResponse {
  venueId: string;
  from: string;
  days: number;
  availability: AvailabilityDay[];
}

export interface SlotSelection {
  date: string;
  startTime: string;
  endTime: string;
}

interface AvailabilityPickerProps {
  venueId: string;
  days?: number;
  initialDate?: string;
  initialTime?: string;
  selected?: SlotSelection | null;
  onChange?: (selection: SlotSelection | null) => void;
}

export function AvailabilityPicker({
  venueId,
  days = 14,
  initialDate,
  initialTime,
  selected,
  onChange,
}: AvailabilityPickerProps) {
  const today = todayBogota();
  const { data, loading } = useApi<AvailabilityResponse>(
    `/api/public/venues/${venueId}/availability?from=${today}&days=${days}`,
  );
  const availability = data?.availability ?? [];

  const firstUseful = useMemo(() => {
    const target = initialDate
      ? availability.find((day) => day.date === initialDate)
      : availability.find((day) => day.open && day.slots.some((slot) => slot.status === "disponible"));
    return target?.date ?? availability[0]?.date ?? today;
  }, [availability, initialDate, today]);

  const [date, setDate] = useState<string>(initialDate ?? "");
  const activeDate = date && availability.some((day) => day.date === date) ? date : firstUseful;
  const activeDay = availability.find((day) => day.date === activeDate);

  const choose = (start: string, end: string) => {
    if (!onChange) return;
    const isSame = selected?.date === activeDate && selected?.startTime === start;
    onChange(isSame ? null : { date: activeDate, startTime: start, endTime: end });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#C9CEC2] bg-white py-12 text-sm text-muted-foreground">
        <Loader2 className="size-4 animate-spin text-[#23866B]" /> Consultando disponibilidad…
      </div>
    );
  }

  if (!availability.length) {
    return (
      <div className="rounded-xl border border-dashed border-[#C9CEC2] bg-white py-10 text-center text-sm text-muted-foreground">
        No hay programación publicada para este escenario.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.12em] text-[#4C5A54]">
          <CalendarDays className="size-4 text-[#23866B]" /> Elige el día
        </p>
        <span className="text-[0.7rem] text-muted-foreground">Zona horaria de Colombia (UTC−5)</span>
      </div>

      <div className="pt-scroll-x -mx-1 flex gap-2 px-1 pb-2">
        {availability.map((day) => {
          const availableCount = day.slots.filter((slot) => slot.status === "disponible").length;
          const active = day.date === activeDate;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => setDate(day.date)}
              className={cn(
                "flex min-w-[4.35rem] shrink-0 flex-col items-center rounded-xl border px-2 py-2.5 transition-colors",
                active
                  ? "border-[#173F35] bg-[#173F35] text-white"
                  : "border-[#D8DBD1] bg-white text-[#173F35] hover:border-[#23866B]",
                !day.open && "opacity-55",
              )}
            >
              <span className={cn("text-[0.6rem] font-bold uppercase tracking-[0.1em]", active ? "text-[#C3D96F]" : "text-[#8A948F]")}>
                {day.date === today ? "HOY" : weekdayShort(day.date)}
              </span>
              <span className="mt-0.5 text-lg font-extrabold leading-none tabular-nums">{dayNumber(day.date)}</span>
              <span className={cn("text-[0.6rem] font-semibold uppercase", active ? "text-[#DDE6E1]" : "text-[#64706A]")}>
                {monthShort(day.date)}
              </span>
              <span className={cn("mt-1.5 text-[0.58rem] font-semibold", active ? "text-[#C3D96F]" : day.open ? "text-[#23866B]" : "text-[#9AA39D]")}>
                {day.open ? `${availableCount} libres` : "Cerrado"}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-[#D8DBD1] bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-bold text-[#173F35]">
            <Clock3 className="size-4 text-[#23866B]" />
            {formatDate(activeDate, "long")}
          </p>
          <span className="rounded-full bg-[#E9E8DF] px-2.5 py-1 text-[0.65rem] font-semibold text-[#4C5A54]">
            Bloques de 1 hora
          </span>
        </div>

        {!activeDay?.open ? (
          <p className="rounded-lg bg-[#F2F1E9] px-4 py-6 text-center text-sm text-[#64706A]">
            Este escenario no atiende ese día. Selecciona otra fecha.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
            {activeDay.slots.map((slot) => {
              const isSelected = selected?.date === activeDate && selected.startTime === slot.start;
              return (
                <button
                  key={slot.start}
                  type="button"
                  disabled={slot.status !== "disponible"}
                  aria-pressed={isSelected}
                  onClick={() => choose(slot.start, slot.end)}
                  className={cn(
                    "pt-slot",
                    slot.status === "disponible" && !isSelected && "pt-slot-available",
                    isSelected && "pt-slot-selected",
                    slot.status === "ocupado" && "pt-slot-busy",
                    slot.status === "pasado" && "pt-slot-past",
                  )}
                >
                  {slot.start}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-dashed border-[#E1E3DA] pt-3 text-[0.66rem] font-semibold text-[#64706A]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-[#D8DBD1] bg-white" /> Disponible
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#23866B]" /> Seleccionado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#ECECE5]" /> Ocupado
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm border border-dashed border-[#B6BCB6]" /> Ya pasó
          </span>
        </div>
        {initialTime && initialDate && activeDate === initialDate && (
          <p className="mt-2 text-[0.68rem] font-medium text-[#23866B]">
            Horario preseleccionado: {initialTime}. Confírmalo tocando el bloque.
          </p>
        )}
      </div>
    </div>
  );
}
