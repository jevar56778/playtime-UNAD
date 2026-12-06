import { cn } from "@/lib/utils";

export function BrandMark({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <svg viewBox="0 0 40 40" className={cn("size-9", className)} aria-hidden="true">
      <rect width="40" height="40" rx="12" fill={tone === "light" ? "#173F35" : "#F7F8F5"} />
      <path d="M8 27.5 20 10l12 17.5H8Z" fill={tone === "light" ? "#23866B" : "#173F35"} opacity="0.9" />
      <circle cx="28.5" cy="12.5" r="4.2" fill="#C3D96F" />
      <path d="M16.4 24.2h4.3c2.2 0 3.8-1.4 3.8-3.5s-1.6-3.5-3.8-3.5h-4.3v7Zm2.9-2.2v-2.6h1.2c.8 0 1.3.5 1.3 1.3s-.5 1.3-1.3 1.3h-1.2Z" fill="#F7F8F5" />
    </svg>
  );
}

export function Brand({
  className,
  tone = "dark",
  compact = false,
}: {
  className?: string;
  tone?: "light" | "dark";
  compact?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <BrandMark tone={tone === "dark" ? "light" : "dark"} />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-[1.05rem] font-extrabold tracking-[0.18em]",
            tone === "dark" ? "text-[#173F35]" : "text-[#F7F8F5]",
          )}
        >
          PLAYTIME
        </span>
        {!compact && (
          <span
            className={cn(
              "mt-1 text-[0.6rem] font-semibold tracking-[0.22em] uppercase",
              tone === "dark" ? "text-[#64706A]" : "text-[#C3D96F]",
            )}
          >
            Reservas deportivas
          </span>
        )}
      </span>
    </span>
  );
}
