import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeVariant =
  | "navy"
  | "blue"
  | "neutral"
  | "success"
  | "warning"
  | "danger";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const badgeClasses: Record<BadgeVariant, string> = {
  navy: "bg-[var(--accent-primary)] text-white",
  blue: "bg-[var(--accent-tint)] text-[var(--accent-secondary)] border border-[var(--accent-tint-strong)]",
  neutral:
    "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-subtle)]",
  success:
    "bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]",
  warning:
    "bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[var(--radius-pill)] text-xs font-semibold tracking-tight tabular-nums",
        badgeClasses[variant],
        className
      )}
      {...props}
    />
  );
}
