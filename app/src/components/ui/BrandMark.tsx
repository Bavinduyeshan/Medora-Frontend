import { useId } from "react";
import { cn } from "@/lib/utils";

/** The Medora logo mark: an "M" standing on a heartbeat. */
export function MedoraMark({
  className,
  title = "Medora",
}: {
  className?: string;
  title?: string | null;
}) {
  // Unique gradient ids so several marks can share a page.
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox="0 0 512 512"
      className={cn("h-10 w-10 shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <defs>
        <linearGradient
          id={`${id}-bg`}
          x1="40"
          y1="16"
          x2="472"
          y2="496"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#3D7EFF" />
          <stop offset="0.52" stopColor="#1E55D8" />
          <stop offset="1" stopColor="#0A2672" />
        </linearGradient>
        <linearGradient
          id={`${id}-shine`}
          x1="0"
          y1="0"
          x2="0"
          y2="512"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.18" />
          <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill={`url(#${id}-bg)`} />
      <rect width="512" height="512" rx="116" fill={`url(#${id}-shine)`} />
      <path
        d="M136 316 V126 L256 270 L376 126 V316"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="46"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M104 374 H176 L204 300 L236 420 L264 374 H408"
        fill="none"
        stroke="#2DD4BF"
        strokeWidth="28"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BrandMark({
  className,
  compact = false,
  inverse = false,
}: {
  className?: string;
  compact?: boolean;
  inverse?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <MedoraMark
        className={cn(
          "h-10 w-10",
          inverse && "drop-shadow-[0_6px_14px_rgba(5,26,69,0.35)]",
        )}
        title={compact ? "Medora" : null}
      />
      {!compact && (
        <span
          className={cn(
            "text-[25px] font-bold tracking-[-0.045em]",
            inverse ? "text-white" : "text-ink-950",
          )}
        >
          medora<span className="text-[#2DD4BF]">.</span>
        </span>
      )}
    </span>
  );
}
