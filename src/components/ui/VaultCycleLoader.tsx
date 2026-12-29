"use client";

import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface VaultCycleLoaderProps {
  label?: string;
  sublabel?: string;
  className?: string;
}

/**
 * Custom circular track & bicycle rider SVG loader for vault decryption and session checks.
 */
export function VaultCycleLoader({
  label = "Decrypting locally...",
  sublabel,
  className,
}: VaultCycleLoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center py-12 px-4 text-center select-none",
        className
      )}
    >
      <div className="relative h-28 w-28">
        <svg
          viewBox="0 0 120 120"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          {/* Outer circular track ring */}
          <circle
            cx="60"
            cy="60"
            r="44"
            fill="none"
            stroke="var(--accent-tint-strong)"
            strokeWidth="8"
          />

          {/* Dashed road markings */}
          <circle
            cx="60"
            cy="60"
            r="44"
            fill="none"
            stroke="var(--accent-secondary)"
            strokeWidth="1.75"
            strokeDasharray="5 7"
            strokeLinecap="round"
            className="vault-track-dash"
          />

          {/* Inner subtle hub ring */}
          <circle
            cx="60"
            cy="60"
            r="32"
            fill="var(--bg-canvas)"
            stroke="var(--border-subtle)"
            strokeWidth="1"
          />

          {/* Orbiting bicycle & rider riding clockwise along the r=44 track */}
          <g className="vault-cycle-orbit">
            <g transform="translate(60, 16)">
              {/* Rear wheel (cx=-7, cy=0) */}
              <g transform="translate(-7, 0)">
                <circle
                  cx="0"
                  cy="0"
                  r="4.2"
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="1.6"
                />
                <g className="vault-wheel-spin">
                  <line
                    x1="-3"
                    y1="0"
                    x2="3"
                    y2="0"
                    stroke="var(--accent-secondary)"
                    strokeWidth="0.9"
                  />
                  <line
                    x1="0"
                    y1="-3"
                    x2="0"
                    y2="3"
                    stroke="var(--accent-secondary)"
                    strokeWidth="0.9"
                  />
                </g>
              </g>

              {/* Front wheel (cx=7, cy=0) */}
              <g transform="translate(7, 0)">
                <circle
                  cx="0"
                  cy="0"
                  r="4.2"
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="1.6"
                />
                <g className="vault-wheel-spin">
                  <line
                    x1="-3"
                    y1="0"
                    x2="3"
                    y2="0"
                    stroke="var(--accent-secondary)"
                    strokeWidth="0.9"
                  />
                  <line
                    x1="0"
                    y1="-3"
                    x2="0"
                    y2="3"
                    stroke="var(--accent-secondary)"
                    strokeWidth="0.9"
                  />
                </g>
              </g>

              {/* Bike frame */}
              <path
                d="M-7 0 L-1 -5 L5 -5 L7 0 M-1 -5 L1 0 L-7 0 M5 -5 L4 -7.5 L6.5 -7.5"
                fill="none"
                stroke="var(--accent-primary)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Stylized rider */}
              <g className="vault-rider-bob">
                {/* Torso & arms leaning toward handlebars */}
                <path
                  d="M-2.2 -6 L1.5 -10.5 L4.5 -7.5"
                  fill="none"
                  stroke="var(--accent-primary)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Pedaling leg */}
                <path
                  d="M-2.2 -6 L0.8 -2.5 L0.8 0"
                  fill="none"
                  stroke="var(--accent-secondary)"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Helmet / head */}
                <circle cx="2.2" cy="-13.2" r="2.2" fill="var(--accent-primary)" />
              </g>
            </g>
          </g>
        </svg>
      </div>

      <p className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
        {label}
      </p>
      {sublabel && (
        <p className="mt-1 text-xs text-[var(--text-muted)] max-w-xs">
          {sublabel}
        </p>
      )}
    </div>
  );
}
