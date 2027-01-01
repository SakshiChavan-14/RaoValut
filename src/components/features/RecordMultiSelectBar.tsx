"use client";

import * as React from "react";
import {
  CalendarClock,
  Check,
  Copy,
  MessageCircle,
  Share2,
  Trash2,
} from "lucide-react";
import { Button, useToast } from "@/components/ui";
import { WhatsAppForwardQueueSheet } from "@/components/features/WhatsAppForwardQueueSheet";
import {
  buildWhatsAppForwardQueue,
  type DecryptRecordFn,
  type WhatsAppQueueItem,
} from "@/lib/utils/shareRecords";
import type { VaultRecord } from "@/types/vault";

export type MultiSelectBusyAction =
  | "whatsapp"
  | "share"
  | "copy"
  | "move"
  | "delete"
  | null;

export interface RecordMultiSelectBarProps {
  selectedCount: number;
  selectedRecords?: VaultRecord[];
  decryptRecordContent?: DecryptRecordFn;
  canNativeShare: boolean;
  hasSelectedFiles?: boolean;
  confirmingDelete: boolean;
  actionBusy: MultiSelectBusyAction;
  copied: boolean;
  onWhatsAppShare: () => void;
  onNativeShare: () => void;
  onCopy: () => void;
  onMoveDate?: () => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  bottomOffsetClass?: string;
}

/**
 * Shared sticky multi-select action bar for Calendar timeline and Vault folder views.
 */
export function RecordMultiSelectBar({
  selectedCount,
  selectedRecords,
  decryptRecordContent,
  canNativeShare,
  hasSelectedFiles = false,
  confirmingDelete,
  actionBusy,
  copied,
  onWhatsAppShare,
  onNativeShare,
  onCopy,
  onMoveDate,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  bottomOffsetClass = "bottom-[calc(var(--bottomnav-height)+env(safe-area-inset-bottom,0px)+10px)] md:bottom-4",
}: RecordMultiSelectBarProps) {
  const { pushToast } = useToast();
  const [queueOpen, setQueueOpen] = React.useState(false);
  const [queueItems, setQueueItems] = React.useState<WhatsAppQueueItem[]>([]);
  const [preparingQueue, setPreparingQueue] = React.useState(false);

  const selectedNotesCount = React.useMemo(
    () =>
      selectedRecords
        ? selectedRecords.filter((rec) => rec.kind === "proforma").length
        : 0,
    [selectedRecords]
  );

  const shouldUseSequentialQueue =
    !hasSelectedFiles &&
    selectedNotesCount >= 2 &&
    Boolean(selectedRecords) &&
    Boolean(decryptRecordContent);

  const handleWhatsAppClick = async () => {
    if (
      !shouldUseSequentialQueue ||
      !selectedRecords ||
      !decryptRecordContent
    ) {
      onWhatsAppShare();
      return;
    }

    setPreparingQueue(true);
    try {
      const items = await buildWhatsAppForwardQueue(
        selectedRecords,
        decryptRecordContent
      );
      if (items.length === 0) {
        pushToast("No notes available to forward.", "warning");
        return;
      }
      setQueueItems(items);
      setQueueOpen(true);
    } catch (err) {
      pushToast(
        err instanceof Error
          ? err.message
          : "Unable to prepare WhatsApp forwarding queue.",
        "warning"
      );
    } finally {
      setPreparingQueue(false);
    }
  };

  return (
    <>
      <WhatsAppForwardQueueSheet
        open={queueOpen}
        items={queueItems}
        onClose={() => setQueueOpen(false)}
      />

      {selectedCount > 0 && (
        <div
          role="region"
          aria-label="Selected items actions"
          className={`sticky z-40 rounded-[var(--radius-lg)] bg-[#172B4D] text-white p-3.5 shadow-[var(--shadow-modal)] border border-white/15 animate-sheet-up ${bottomOffsetClass}`}
        >
      {confirmingDelete ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs font-semibold text-white">
            Permanently delete {selectedCount} selected encrypted{" "}
            {selectedCount === 1 ? "item" : "items"}?
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={actionBusy === "delete"}
              onClick={onCancelDelete}
              className="bg-white/10 text-white border-white/25 hover:bg-white/20 flex-1 sm:flex-initial"
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              variant="danger"
              isLoading={actionBusy === "delete"}
              onClick={onConfirmDelete}
              className="flex-1 sm:flex-initial"
            >
              Confirm Delete
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold tracking-wide px-1 tabular-nums">
            {selectedCount} selected
          </span>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              isLoading={actionBusy === "whatsapp" || preparingQueue}
              disabled={Boolean(actionBusy) || preparingQueue}
              onClick={() => void handleWhatsAppClick()}
              className="bg-[#25D366] text-[#0B2B17] hover:bg-[#22C35E]"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              {hasSelectedFiles ? "Share File" : "WhatsApp"}
            </Button>

            {canNativeShare && !hasSelectedFiles && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                isLoading={actionBusy === "share"}
                disabled={Boolean(actionBusy)}
                onClick={onNativeShare}
                className="bg-white/10 text-white border-white/20 hover:bg-white/20"
              >
                <Share2 className="h-3.5 w-3.5" />
                More Apps
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="outline"
              isLoading={actionBusy === "copy"}
              disabled={Boolean(actionBusy)}
              onClick={onCopy}
              className="bg-white text-[var(--accent-primary)] border-white hover:bg-white/90"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </Button>

            {onMoveDate && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                isLoading={actionBusy === "move"}
                disabled={Boolean(actionBusy)}
                onClick={onMoveDate}
                className="bg-white/10 text-white border-white/25 hover:bg-white/20"
              >
                <CalendarClock className="h-3.5 w-3.5" />
                Move Date
              </Button>
            )}

            <Button
              type="button"
              size="sm"
              variant="danger"
              disabled={Boolean(actionBusy)}
              onClick={onRequestDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </div>
      )}
        </div>
      )}
    </>
  );
}
