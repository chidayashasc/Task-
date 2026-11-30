import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { FormEvent } from "react";
import type { FilterScope, WorkHeader, WorkItem } from "../types";

interface HeaderSetupPanelProps {
  headers: WorkHeader[];
  items: WorkItem[];
  activeScope: FilterScope;
  onSelectScope: (scope: FilterScope) => void;
  onAddHeadersBatch: (names: string[]) => void;
  onEditHeader: (header: WorkHeader) => void;
  onDeleteHeaderDirect: (headerId: string) => void;
  onClearAllHeaders: () => void;
}

export function HeaderSetupPanel({
  headers,
  items,
  activeScope,
  onSelectScope,
  onAddHeadersBatch,
  onEditHeader,
  onDeleteHeaderDirect,
  onClearAllHeaders,
}: HeaderSetupPanelProps) {
  const [headerInput, setHeaderInput] = useState("");
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const pendingItems = items.filter((i) => !i.completed);
  const countForHeader = (headerId: string) =>
    pendingItems.filter((i) => i.headerId === headerId).length;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const names = headerInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;
    onAddHeadersBatch(names);
    setHeaderInput("");
  };

  return (
    <section
      aria-label="Manual work headers"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Work Headers
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Define the headers you want to organize work under. Pending items classify into these headers.
          </p>
        </div>

        {headers.length > 0 && (
          <div className="flex items-center gap-2 shrink-0">
            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors whitespace-nowrap"
              >
                Clear Headers
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600">Remove all headers?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllHeaders();
                    setConfirmClearAll(false);
                  }}
                  className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-xs font-medium whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(false)}
                  className="px-2 py-1 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={headerInput}
          onChange={(e) => setHeaderInput(e.target.value)}
          placeholder="Add headers manually (e.g., Sales, Engineering, Tax Filing, Home)..."
          aria-label="Add manual work headers"
          className="flex-1 rounded-lg border border-slate-200 bg-slate-50/60 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
        />
        <button
          type="submit"
          disabled={!headerInput.trim()}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:border-slate-200 disabled:text-slate-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Header</span>
        </button>
      </form>

      {headers.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onSelectScope("pending")}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap ${
              activeScope === "pending"
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
            }`}
          >
            <span>All Headers</span>
            <span className="font-mono tabular-nums text-slate-500">
              {pendingItems.length}
            </span>
          </button>

          {headers.map((header) => {
            const isActive = activeScope === header.id;
            const count = countForHeader(header.id);
            return (
              <div
                key={header.id}
                className={`inline-flex items-center rounded-lg border transition-colors ${
                  isActive
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectScope(header.id)}
                  className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 text-xs font-medium whitespace-nowrap"
                >
                  <span className="max-w-[180px] truncate">{header.name}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {count}
                  </span>
                </button>
                <div className="flex items-center pr-1.5 border-l border-slate-200/80 pl-1 gap-0.5">
                  <button
                    type="button"
                    onClick={() => onEditHeader(header)}
                    aria-label={`Edit ${header.name}`}
                    className="p-1 rounded text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteHeaderDirect(header.id)}
                    aria-label={`Remove ${header.name}`}
                    className="p-1 rounded text-slate-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          No work headers defined yet. Enter at least one header above (comma-separated for multiple) to classify your pending work.
        </p>
      )}
    </section>
  );
}
