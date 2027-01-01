"use client";

import * as React from "react";
import {
  CheckCircle2,
  MessageCircle,
  SkipForward,
  X,
} from "lucide-react";
import { Badge, BottomSheet, Button } from "@/components/ui";
import {
  buildWhatsAppShareUrl,
  type WhatsAppQueueItem,
} from "@/lib/utils/shareRecords";

export interface WhatsAppForwardQueueSheetProps {
  open: boolean;
  items: WhatsAppQueueItem[];
  onClose: () => void;
}

export function WhatsAppForwardQueueSheet({
  open,
  items,
  onClose,
}: WhatsAppForwardQueueSheetProps) {
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [sentCount, setSentCount] = React.useState(0);
  const [skippedCount, setSkippedCount] = React.useState(0);

  React.useEffect(() => {
    if (open) {
      setCurrentIndex(0);
      setSentCount(0);
      setSkippedCount(0);
    }
  }, [open, items]);

  const total = items.length;
  const isComplete = total > 0 && currentIndex >= total;
  const currentItem = !isComplete ? items[currentIndex] ?? null : null;
  const progressPct =
    total > 0
      ? Math.min(100, Math.round(((Math.min(currentIndex + 1, total)) / total) * 100))
      : 0;

  const handleSendCurrent = () => {
    if (!currentItem) return;
    const url = buildWhatsAppShareUrl(currentItem.formattedMessage);
    window.open(url, "_blank", "noopener,noreferrer");
    setSentCount((prev) => prev + 1);
    setCurrentIndex((prev) => prev + 1);
  };

  const handleSkipCurrent = () => {
    if (!currentItem) return;
    setSkippedCount((prev) => prev + 1);
    setCurrentIndex((prev) => prev + 1);
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="WhatsApp Forward Queue"
      description="Send each selected note individually without combining messages."
      className="sm:max-w-xl"
    >
      {isComplete ? (
        <div className="py-4 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success)]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              Forwarding Queue Complete
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              Sent {sentCount} of {total} note{total === 1 ? "" : "s"} to WhatsApp
              {skippedCount > 0 ? ` (${skippedCount} skipped)` : ""}.
            </p>
          </div>
          <Button type="button" variant="primary" fullWidth onClick={onClose}>
            Done / Close
          </Button>
        </div>
      ) : currentItem ? (
        <div className="space-y-4">
          {/* Step Progress Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="navy" className="tabular-nums">
                Note {currentIndex + 1} of {total}
              </Badge>
              <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {sentCount} sent
                {skippedCount > 0 ? ` · ${skippedCount} skipped` : ""}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-[var(--bg-surface)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#25D366] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Current Note Preview Card */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="text-base font-bold text-[var(--text-primary)] break-words">
                  {currentItem.title}
                </h3>
                {currentItem.sectionLabel && (
                  <Badge variant="blue">{currentItem.sectionLabel}</Badge>
                )}
              </div>
              <p className="text-xs font-medium text-[var(--text-muted)]">
                {currentItem.dateWithWeekday}
              </p>
            </div>

            <div className="rounded-xl bg-white border border-[var(--border-subtle)] p-3.5 max-h-52 overflow-y-auto whitespace-pre-wrap text-sm text-[var(--text-primary)] leading-relaxed">
              {currentItem.bodyText || (
                <span className="italic text-[var(--text-muted)]">
                  (No body text)
                </span>
              )}
            </div>
          </div>

          {/* Queue Actions */}
          <div className="space-y-2.5">
            <Button
              type="button"
              fullWidth
              size="lg"
              onClick={handleSendCurrent}
              className="bg-[#25D366] text-[#0B2B17] hover:bg-[#22C35E] font-bold"
            >
              <MessageCircle className="h-4 w-4" />
              Send Note {currentIndex + 1} on WhatsApp
            </Button>

            <div className="grid grid-cols-2 gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={handleSkipCurrent}
              >
                <SkipForward className="h-4 w-4" />
                Skip
              </Button>
              <Button type="button" variant="ghost" onClick={onClose}>
                <X className="h-4 w-4" />
                Done / Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </BottomSheet>
  );
}
