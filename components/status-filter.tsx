import { cn } from "@/lib/utils";

export function FilterChips({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.value || "todos"}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
            value === option.value
              ? "border-[#173F35] bg-[#173F35] text-white"
              : "border-[#D8DBD1] bg-white text-[#4C5A54] hover:border-[#23866B]",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
