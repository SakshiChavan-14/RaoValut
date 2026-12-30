import * as React from "react";
import { cn } from "@/lib/utils/cn";

export type CardSurface = "muted" | "elevated" | "tint";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  surface?: CardSurface;
  interactive?: boolean;
}

const surfaceClasses: Record<CardSurface, string> = {
  muted:
    "bg-white/85 border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.02)]",
  elevated:
    "bg-[var(--bg-surface-elevated)] border border-slate-200/80 shadow-[0_1px_3px_rgba(15,23,42,0.04)]",
  tint: "bg-[var(--accent-tint)] border border-[var(--accent-tint-strong)]",
};

export function Card({
  className,
  surface = "muted",
  interactive = false,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-2xl transition-all duration-[var(--duration-fast)] ease-[var(--ease-standard)]",
        surfaceClasses[surface],
        interactive &&
          "cursor-pointer hover:bg-slate-50/90 active:scale-[0.99]",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-4 pb-2", className)} {...props} />;
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        "text-base font-semibold tracking-tight text-[var(--text-primary)]",
        className
      )}
      {...props}
    />
  );
}

export function CardDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn("text-sm text-[var(--text-secondary)] leading-relaxed", className)}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-4 pt-2", className)} {...props} />;
}
