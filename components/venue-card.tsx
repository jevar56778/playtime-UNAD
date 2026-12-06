import { ArrowUpRight, CalendarClock, MapPin, Users } from "lucide-react";
import type { Venue } from "@/lib/types";
import { Link } from "@/lib/router";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export function VenueImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  if (!src) {
    return (
      <div className={cn("grid place-items-center bg-[linear-gradient(135deg,#173F35,#23866B)] text-[#C3D96F]", className)}>
        <span className="text-2xl font-black tracking-[0.2em]">PT</span>
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={cn("h-full w-full object-cover", className)}
    />
  );
}

export function VenueCard({ venue }: { venue: Venue }) {
  return (
    <Link
      to={`/escenario/${venue.id}`}
      className="pt-card pt-card-hover group flex flex-col overflow-hidden"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[#E9E8DF]">
        <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.04]">
          <VenueImage src={venue.photoUrl} alt={venue.name} />
        </div>
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <span className="rounded-full bg-[#173F35]/90 px-2.5 py-1 text-[0.62rem] font-bold uppercase tracking-[0.12em] text-[#F7F8F5] backdrop-blur">
            {venue.typeLabel}
          </span>
          <span className="rounded-full bg-white/95 px-2.5 py-1 text-[0.68rem] font-extrabold text-[#173F35] shadow-sm">
            {venue.priceLabel} <span className="font-medium text-[#64706A]">/ hora</span>
          </span>
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-[0.98rem] font-bold leading-snug text-[#173F35]">{venue.name}</h3>
          <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-[#23866B] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
        <p className="mt-1 flex items-center gap-1 text-xs text-[#64706A]">
          <MapPin className="size-3.5 text-[#23866B]" /> {venue.neighborhood} · {venue.address}
        </p>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#5D6A63]">{venue.description}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
          <span className="inline-flex items-center gap-1.5 text-[0.7rem] font-semibold text-[#4C5A54]">
            <Users className="size-3.5 text-[#23866B]" /> {venue.capacity} personas
          </span>
          {venue.nextSlot ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EFE9] px-2.5 py-1 text-[0.66rem] font-bold text-[#173F35]">
              <CalendarClock className="size-3.5" />
              {formatDate(venue.nextSlot.date, "short")} · {venue.nextSlot.startTime}
            </span>
          ) : (
            <span className="text-[0.66rem] font-semibold text-[#8A948F]">Agenda abierta</span>
          )}
        </div>
      </div>
    </Link>
  );
}
