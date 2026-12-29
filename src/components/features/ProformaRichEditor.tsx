"use client";

import * as React from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Eraser,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Minus,
  Palette,
  Pilcrow,
  Printer,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Table,
  Underline,
  Undo2,
} from "lucide-react";
import { cn } from "@/lib/utils/cn";
import {
  ensureProformaHtml,
  extractPlainTextFromHtml,
  sanitizeRichHtml,
} from "@/lib/utils/sanitizeRichHtml";

export interface ProformaRichEditorProps {
  label?: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  error?: string;
  disabled?: boolean;
  /** Change this key when loading a different record into the editor. */
  editorKey?: string;
  /** "compact" for bottom sheets; "page" for full-page Word-style document sheet. */
  variant?: "compact" | "page";
  /** Override whether the toolbar includes the Print button (default true in compact, false in page). */
  showPrintButton?: boolean;
  /** Optional header element rendered inside the printable A4 sheet above the document body. */
  sheetHeader?: React.ReactNode;
}

const DEFAULT_TABLE_HTML =
  "<table><thead><tr><th>Field / Topic</th><th>Details</th><th>Remarks</th></tr></thead><tbody><tr><td>Entry 1</td><td>Details</td><td>—</td></tr></tbody></table><p><br></p>";

const TEXT_COLOR_SWATCHES = [
  { label: "Navy", value: "#172B4D" },
  { label: "Red", value: "#B91C1C" },
  { label: "Green", value: "#0F766E" },
  { label: "Amber", value: "#B45309" },
] as const;

const HIGHLIGHT_SWATCHES = [
  { label: "Yellow Highlight", value: "#FEF08A" },
  { label: "Mint Highlight", value: "#D1FAE5" },
  { label: "Sky Highlight", value: "#DBEAFE" },
] as const;

export function ProformaRichEditor({
  label = "Structured Document",
  value,
  onChange,
  placeholder = "Start typing formatted dossier notes...",
  error,
  disabled = false,
  editorKey = "default",
  variant = "compact",
  showPrintButton,
  sheetHeader,
}: ProformaRichEditorProps) {
  const editorRef = React.useRef<HTMLDivElement | null>(null);
  const lastSyncKeyRef = React.useRef<string | null>(null);
  const colorPopoverRef = React.useRef<HTMLDivElement | null>(null);
  const [colorMenuOpen, setColorMenuOpen] = React.useState(false);
  const [isEmpty, setIsEmpty] = React.useState(
    () => extractPlainTextFromHtml(value).length === 0
  );

  const isPage = variant === "page";
  const renderPrintBtn = showPrintButton ?? !isPage;

  // Close color popover on outside click / Escape
  React.useEffect(() => {
    if (!colorMenuOpen) return;
    const handlePointer = (e: MouseEvent) => {
      if (
        colorPopoverRef.current &&
        !colorPopoverRef.current.contains(e.target as Node)
      ) {
        setColorMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setColorMenuOpen(false);
    };
    window.addEventListener("mousedown", handlePointer);
    window.addEventListener("keydown", handleEscape);
    return () => {
      window.removeEventListener("mousedown", handlePointer);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [colorMenuOpen]);

  // Sync initial/external HTML only when editorKey changes or content is cleared externally
  React.useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const shouldResetFromEmpty =
      value === "" && extractPlainTextFromHtml(el.innerHTML).length > 0;

    if (lastSyncKeyRef.current !== editorKey || shouldResetFromEmpty) {
      const safeInitial = ensureProformaHtml(value);
      el.innerHTML = safeInitial;
      lastSyncKeyRef.current = editorKey;
      setIsEmpty(
        extractPlainTextFromHtml(safeInitial).length === 0 &&
          !/<table\b/i.test(safeInitial)
      );
    }
  }, [editorKey, value]);

  const emitCleanedHtml = React.useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const cleaned = sanitizeRichHtml(el.innerHTML);
    const plain = extractPlainTextFromHtml(cleaned);
    const empty = plain.length === 0 && !/<table\b/i.test(cleaned);
    setIsEmpty(empty);
    onChange(empty ? "" : cleaned);
  }, [onChange]);

  const runCommand = (command: string, commandValue?: string) => {
    if (disabled) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    try {
      document.execCommand("styleWithCSS", false, "true");
    } catch {
      // Fallback gracefully when styleWithCSS is unsupported
    }
    document.execCommand(command, false, commandValue);
    emitCleanedHtml();
  };

  const handleInsertTable = () => {
    if (disabled) return;
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const inserted = document.execCommand("insertHTML", false, DEFAULT_TABLE_HTML);
    if (!inserted) {
      el.innerHTML = `${el.innerHTML}${DEFAULT_TABLE_HTML}`;
    }
    emitCleanedHtml();
  };

  const handleClearColor = () => {
    runCommand("foreColor", "#202938");
    runCommand("hiliteColor", "transparent");
    setColorMenuOpen(false);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.preventDefault();
    const htmlData = e.clipboardData.getData("text/html");
    const textData = e.clipboardData.getData("text/plain");
    if (htmlData) {
      const safe = sanitizeRichHtml(htmlData);
      document.execCommand("insertHTML", false, safe);
    } else if (textData) {
      document.execCommand("insertText", false, textData);
    }
    emitCleanedHtml();
  };

  const handlePrint = () => {
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  const toolbarId = React.useId();

  const toolbarEl = (
    <div
      role="toolbar"
      aria-label="Document formatting"
      className={cn(
        "flex flex-wrap items-center gap-0.5 sm:gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5 print:hidden",
        isPage &&
          "sm:sticky sm:top-[61px] z-20 rounded-t-xl border border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-md shadow-[var(--shadow-xs)] max-w-3xl mx-auto mb-4"
      )}
    >
      {/* Undo / Redo */}
      <ToolbarButton
        label="Undo"
        onAction={() => runCommand("undo")}
        disabled={disabled}
      >
        <Undo2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Redo"
        onAction={() => runCommand("redo")}
        disabled={disabled}
      >
        <Redo2 className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarDivider />

      {/* Headings & Paragraph */}
      <ToolbarButton
        label="Heading 1"
        onAction={() => runCommand("formatBlock", "H1")}
        disabled={disabled}
      >
        <Heading1 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 2"
        onAction={() => runCommand("formatBlock", "H2")}
        disabled={disabled}
      >
        <Heading2 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Heading 3"
        onAction={() => runCommand("formatBlock", "H3")}
        disabled={disabled}
      >
        <Heading3 className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Body Paragraph"
        onAction={() => runCommand("formatBlock", "P")}
        disabled={disabled}
      >
        <Pilcrow className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarDivider />

      {/* Inline Styles */}
      <ToolbarButton
        label="Bold"
        onAction={() => runCommand("bold")}
        disabled={disabled}
      >
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Italic"
        onAction={() => runCommand("italic")}
        disabled={disabled}
      >
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Underline"
        onAction={() => runCommand("underline")}
        disabled={disabled}
      >
        <Underline className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Strikethrough"
        onAction={() => runCommand("strikeThrough")}
        disabled={disabled}
      >
        <Strikethrough className="h-4 w-4" />
      </ToolbarButton>

      {/* Text Color & Highlight Marker Popover */}
      <div className="relative" ref={colorPopoverRef}>
        <ToolbarButton
          label="Text Color & Highlight"
          onAction={() => setColorMenuOpen((prev) => !prev)}
          disabled={disabled}
        >
          <Palette className="h-4 w-4" />
        </ToolbarButton>

        {colorMenuOpen && (
          <div
            role="dialog"
            aria-label="Color and highlight swatches"
            className="absolute left-0 mt-1.5 w-56 max-w-[calc(100vw-2rem)] rounded-[var(--radius-md)] bg-[var(--bg-canvas)] border border-[var(--border-default)] shadow-[var(--shadow-modal)] p-3 space-y-2.5 z-40"
          >
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Text Color
              </p>
              <div className="flex flex-wrap gap-1.5">
                {TEXT_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    title={swatch.label}
                    aria-label={`Text color ${swatch.label}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runCommand("foreColor", swatch.value);
                      setColorMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: swatch.value }}
                    />
                    {swatch.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                <Highlighter className="h-3 w-3" />
                Highlight Marker
              </p>
              <div className="flex flex-wrap gap-1.5">
                {HIGHLIGHT_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.value}
                    type="button"
                    title={swatch.label}
                    aria-label={swatch.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      runCommand("hiliteColor", swatch.value);
                      setColorMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                  >
                    <span
                      className="h-3 w-3 rounded-sm border border-[var(--border-default)] shrink-0"
                      style={{ backgroundColor: swatch.value }}
                    />
                    {swatch.label.replace(" Highlight", "")}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleClearColor}
              className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[var(--radius-sm)] border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              Clear Color
            </button>
          </div>
        )}
      </div>

      <ToolbarDivider />

      {/* Alignment */}
      <ToolbarButton
        label="Align Left"
        onAction={() => runCommand("justifyLeft")}
        disabled={disabled}
      >
        <AlignLeft className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Align Center"
        onAction={() => runCommand("justifyCenter")}
        disabled={disabled}
      >
        <AlignCenter className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Align Right"
        onAction={() => runCommand("justifyRight")}
        disabled={disabled}
      >
        <AlignRight className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Justify"
        onAction={() => runCommand("justifyFull")}
        disabled={disabled}
      >
        <AlignJustify className="h-4 w-4" />
      </ToolbarButton>

      <ToolbarDivider />

      {/* Lists, Quote, Divider, Table, Clear Format */}
      <ToolbarButton
        label="Bullet List"
        onAction={() => runCommand("insertUnorderedList")}
        disabled={disabled}
      >
        <List className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Numbered List"
        onAction={() => runCommand("insertOrderedList")}
        disabled={disabled}
      >
        <ListOrdered className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Blockquote"
        onAction={() => runCommand("formatBlock", "BLOCKQUOTE")}
        disabled={disabled}
      >
        <Quote className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Horizontal Divider"
        onAction={() => runCommand("insertHorizontalRule")}
        disabled={disabled}
      >
        <Minus className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Insert Table"
        onAction={handleInsertTable}
        disabled={disabled}
      >
        <Table className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        label="Clear Formatting"
        onAction={() => runCommand("removeFormat")}
        disabled={disabled}
      >
        <RemoveFormatting className="h-4 w-4" />
      </ToolbarButton>

      {renderPrintBtn && (
        <>
          <div className="flex-1" />
          <ToolbarButton
            label="Print or Save as PDF"
            onAction={handlePrint}
            disabled={disabled}
          >
            <Printer className="h-4 w-4" />
            <span className="hidden sm:inline text-xs font-semibold">Print</span>
          </ToolbarButton>
        </>
      )}
    </div>
  );

  if (isPage) {
    return (
      <div className="w-full space-y-2">
        {toolbarEl}

        <div className="proforma-print-area max-w-3xl mx-auto bg-white shadow-sm border border-[var(--border-subtle)] rounded-xl p-6 sm:p-10 min-h-[70vh]">
          {sheetHeader}
          <div className="relative">
            {isEmpty && (
              <p
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-0 text-base text-[var(--text-muted)]"
              >
                {placeholder}
              </p>
            )}
            <div
              id={toolbarId}
              ref={editorRef}
              role="textbox"
              aria-multiline="true"
              aria-label={label}
              aria-invalid={Boolean(error)}
              contentEditable={!disabled}
              suppressContentEditableWarning
              onInput={emitCleanedHtml}
              onBlur={emitCleanedHtml}
              onPaste={handlePaste}
              className={cn(
                "proforma-prose min-h-[58vh] text-base focus:outline-none",
                disabled && "opacity-60 pointer-events-none"
              )}
            />
          </div>
        </div>

        {error && (
          <p
            className="max-w-3xl mx-auto text-xs font-medium text-[var(--status-danger)] print:hidden"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={toolbarId}
          className="block text-sm font-medium text-[var(--text-primary)]"
        >
          {label}
        </label>
      )}

      <div
        className={cn(
          "rounded-[var(--radius-md)] border bg-[var(--bg-canvas)] overflow-hidden transition-colors",
          error
            ? "border-[var(--status-danger)]"
            : "border-[var(--border-default)] focus-within:border-[var(--border-focus)]"
        )}
      >
        {toolbarEl}

        {/* Editable Document Canvas */}
        <div className="relative">
          {isEmpty && (
            <p
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-3 text-base text-[var(--text-muted)]"
            >
              {placeholder}
            </p>
          )}
          <div
            id={toolbarId}
            ref={editorRef}
            role="textbox"
            aria-multiline="true"
            aria-label={label}
            aria-invalid={Boolean(error)}
            contentEditable={!disabled}
            suppressContentEditableWarning
            onInput={emitCleanedHtml}
            onBlur={emitCleanedHtml}
            onPaste={handlePaste}
            className={cn(
              "proforma-prose proforma-print-area min-h-[180px] max-h-[42dvh] overflow-y-auto px-3.5 py-3 text-base focus:outline-none",
              disabled && "opacity-60 pointer-events-none"
            )}
          />
        </div>
      </div>

      {error && (
        <p className="text-xs font-medium text-[var(--status-danger)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function ToolbarDivider() {
  return (
    <span
      className="h-5 w-px bg-[var(--border-default)] mx-0.5 shrink-0"
      aria-hidden="true"
    />
  );
}

function ToolbarButton({
  label,
  onAction,
  disabled,
  children,
}: {
  label: string;
  onAction: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(e) => {
        // Keep focus & text selection inside contentEditable
        e.preventDefault();
      }}
      onClick={onAction}
      className="inline-flex items-center justify-center gap-1 min-h-9 min-w-9 px-2 rounded-[var(--radius-sm)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] active:scale-95 transition-colors cursor-pointer disabled:opacity-50"
    >
      {children}
    </button>
  );
}
