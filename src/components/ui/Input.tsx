"use client";

import * as React from "react";
import { cn } from "@/lib/utils/cn";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leadingIcon?: React.ReactNode;
  trailingAction?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      id,
      label,
      helperText,
      error,
      leadingIcon,
      trailingAction,
      containerClassName,
      className,
      ...props
    },
    ref
  ) => {
    const generatedId = React.useId();
    const inputId = id ?? generatedId;
    const messageId = `${inputId}-msg`;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            {label}
          </label>
        )}
        <div
          className={cn(
            "flex items-center min-h-12 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border px-3.5 gap-2.5",
            "transition-colors duration-[var(--duration-fast)]",
            "focus-within:bg-[var(--bg-canvas)] focus-within:border-[var(--border-focus)]",
            error
              ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)]/40"
              : "border-[var(--border-subtle)]",
            containerClassName
          )}
        >
          {leadingIcon && (
            <span className="text-[var(--text-muted)] shrink-0" aria-hidden="true">
              {leadingIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            aria-invalid={Boolean(error)}
            aria-describedby={error || helperText ? messageId : undefined}
            className={cn(
              "w-full bg-transparent text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)]",
              "focus:outline-none disabled:opacity-50",
              className
            )}
            {...props}
          />
          {trailingAction && <div className="shrink-0">{trailingAction}</div>}
        </div>
        {error ? (
          <p id={messageId} className="text-xs font-medium text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p id={messageId} className="text-xs text-[var(--text-muted)]">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ id, label, helperText, error, className, rows = 4, ...props }, ref) => {
    const generatedId = React.useId();
    const textareaId = id ?? generatedId;
    const messageId = `${textareaId}-msg`;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-medium text-[var(--text-primary)]"
          >
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          rows={rows}
          aria-invalid={Boolean(error)}
          aria-describedby={error || helperText ? messageId : undefined}
          className={cn(
            "w-full rounded-[var(--radius-md)] bg-[var(--bg-surface)] border p-3.5 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)]",
            "transition-colors duration-[var(--duration-fast)] focus:outline-none focus:bg-[var(--bg-canvas)] focus:border-[var(--border-focus)]",
            error
              ? "border-[var(--status-danger)] bg-[var(--status-danger-bg)]/40"
              : "border-[var(--border-subtle)]",
            className
          )}
          {...props}
        />
        {error ? (
          <p id={messageId} className="text-xs font-medium text-[var(--status-danger)]" role="alert">
            {error}
          </p>
        ) : helperText ? (
          <p id={messageId} className="text-xs text-[var(--text-muted)]">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = "Textarea";
