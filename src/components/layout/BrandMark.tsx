import { cn } from "@/lib/utils/cn";

interface BrandMarkProps {
  compact?: boolean;
  subtitle?: string;
  className?: string;
}

/**
 * RAO VAULT brand mark displaying the navy-and-gold RV shield crest.
 */
export function BrandMark({
  compact = false,
  subtitle = "Standing Order 11",
  className,
}: BrandMarkProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/icon-192x192.png"
        alt=""
        width={36}
        height={36}
        className="h-9 w-9 rounded-[10px] shadow-[var(--shadow-xs)] object-cover shrink-0"
      />
      {!compact && (
        <div className="leading-none">
          <span className="block text-[15px] font-bold tracking-[0.04em] text-[var(--accent-primary)]">
            RAO VAULT
          </span>
          <span className="block mt-0.5 text-[11px] font-medium text-[var(--text-muted)]">
            {subtitle}
          </span>
        </div>
      )}
    </div>
  );
}
