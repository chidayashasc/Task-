import { AlertCircle, ArrowUpRight, Loader2 } from "lucide-react";
import type { KeyboardEvent, RefObject } from "react";

interface CaptureBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  onLoadSample: () => void;
  hasHeaders: boolean;
  allowNewHeaders: boolean;
  onToggleAllowNewHeaders: (value: boolean) => void;
  isClassifying: boolean;
  error: string | null;
  onDismissError: () => void;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}

export function CaptureBar({
  value,
  onChange,
  onSubmit,
  onLoadSample,
  hasHeaders,
  allowNewHeaders,
  onToggleAllowNewHeaders,
  isClassifying,
  error,
  onDismissError,
  inputRef,
}: CaptureBarProps) {
  const canSubmit = Boolean(value.trim()) && (hasHeaders || allowNewHeaders);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isClassifying && canSubmit) {
        onSubmit();
      }
    }
  };

  return (
    <section
      aria-label="Enter pending work"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-4">
          <label
            htmlFor="pending-work-input"
            className="font-display text-sm font-semibold text-slate-900"
          >
            Enter Pending Work
          </label>
          <span className="text-xs text-slate-500 hidden sm:inline">
            Enter to classify · Shift+Enter for multiple lines
          </span>
        </div>

        <textarea
          ref={inputRef}
          id="pending-work-input"
          rows={3}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            if (error) onDismissError();
          }}
          onKeyDown={handleKeyDown}
          disabled={isClassifying}
          placeholder="Type a task or paste a list of pending work (e.g., Fix checkout bug by Friday, Send Q4 invoice to Acme, Order office monitor arms)..."
          className="w-full resize-y min-h-[82px] rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 transition-colors disabled:opacity-60"
        />

        {error && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {canSubmit && !isClassifying && (
                <button
                  type="button"
                  onClick={onSubmit}
                  className="text-xs font-semibold text-red-800 underline underline-offset-2 hover:text-red-950 whitespace-nowrap"
                >
                  Retry
                </button>
              )}
              <button
                type="button"
                onClick={onDismissError}
                className="text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={allowNewHeaders}
              onChange={(e) => onToggleAllowNewHeaders(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600/20"
            />
            <span>Allow creating new headers if none match</span>
          </label>

          <div className="flex items-center gap-2.5 ml-auto">
            {!value.trim() && (
              <button
                type="button"
                onClick={onLoadSample}
                disabled={isClassifying}
                className="px-3 py-2 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                Insert Sample List
              </button>
            )}

            <button
              type="button"
              onClick={onSubmit}
              disabled={isClassifying || !canSubmit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              {isClassifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Classifying...</span>
                </>
              ) : (
                <>
                  <span>Classify & Add</span>
                  <ArrowUpRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
