import {
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { DragEvent } from "react";
import type {
  FilterScope,
  Priority,
  ViewMode,
  WorkHeader,
  WorkItem,
} from "../types";

interface WorkLedgerViewProps {
  headers: WorkHeader[];
  items: WorkItem[];
  totalItemCount: number;
  activeScope: FilterScope;
  viewMode: ViewMode;
  searchQuery: string;
  priorityFilter: Priority | "All";
  isClassifying: boolean;
  onToggleComplete: (id: string) => void;
  onUpdateItem: (
    id: string,
    patch: Partial<
      Pick<WorkItem, "title" | "headerId" | "priority" | "dueHint" | "note">
    >
  ) => void;
  onDeleteItem: (id: string) => void;
  onAddManualItem: (title: string, headerId: string) => void;
  onEditHeader: (header: WorkHeader) => void;
  onClearFilters: () => void;
  onFocusCapture: () => void;
  onTrySampleBatch: () => void;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function priorityTextClass(priority: Priority): string {
  if (priority === "High") return "text-red-700 font-medium";
  if (priority === "Medium") return "text-amber-700 font-medium";
  return "text-slate-500";
}

export function WorkLedgerView({
  headers,
  items,
  totalItemCount,
  activeScope,
  viewMode,
  searchQuery,
  priorityFilter,
  isClassifying,
  onToggleComplete,
  onUpdateItem,
  onDeleteItem,
  onAddManualItem,
  onEditHeader,
  onClearFilters,
  onFocusCapture,
  onTrySampleBatch,
}: WorkLedgerViewProps) {
  const [collapsedHeaders, setCollapsedHeaders] = useState<
    Record<string, boolean>
  >({});
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [quickAddHeaderId, setQuickAddHeaderId] = useState<string | null>(null);
  const [quickAddTitle, setQuickAddTitle] = useState("");
  const [sortField, setSortField] = useState<"createdAt" | "priority" | "title">(
    "createdAt"
  );
  const [sortAsc, setSortAsc] = useState(false);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverHeaderId, setDragOverHeaderId] = useState<string | null>(null);

  const toggleCollapse = (headerId: string) => {
    setCollapsedHeaders((prev) => ({ ...prev, [headerId]: !prev[headerId] }));
  };

  const startEdit = (item: WorkItem) => {
    setEditingItemId(item.id);
    setEditingTitle(item.title);
  };

  const commitEdit = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      onUpdateItem(id, { title: trimmed });
    }
    setEditingItemId(null);
  };

  const submitQuickAdd = (headerId: string) => {
    const trimmed = quickAddTitle.trim();
    if (trimmed) {
      onAddManualItem(trimmed, headerId);
    }
    setQuickAddTitle("");
    setQuickAddHeaderId(null);
  };

  const handleDragStart = (e: DragEvent<HTMLElement>, itemId: string) => {
    setDraggedItemId(itemId);
    e.dataTransfer.setData("text/plain", itemId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: DragEvent<HTMLElement>, headerId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverHeaderId !== headerId) {
      setDragOverHeaderId(headerId);
    }
  };

  const handleDrop = (e: DragEvent<HTMLElement>, targetHeaderId: string) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData("text/plain") || draggedItemId;
    if (droppedId) {
      onUpdateItem(droppedId, { headerId: targetHeaderId });
    }
    setDraggedItemId(null);
    setDragOverHeaderId(null);
  };

  const hasFilters = Boolean(searchQuery.trim()) || priorityFilter !== "All";

  if (isClassifying && totalItemCount === 0) {
    return (
      <div
        className="space-y-4"
        aria-busy="true"
        aria-label="Classifying work items"
      >
        {[1, 2, 3].map((row) => (
          <div
            key={row}
            className="bg-white border border-slate-200 rounded-xl p-4 animate-pulse space-y-3"
          >
            <div className="h-4 w-44 bg-slate-200 rounded" />
            <div className="h-10 w-full bg-slate-100 rounded" />
            <div className="h-10 w-5/6 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (headers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
        <h3 className="font-display text-base font-semibold text-slate-900">
          Add your work headers first
        </h3>
        <p className="mt-2 max-w-md mx-auto text-sm text-slate-500 leading-relaxed">
          Enter the headers you want to organize your work under in the Work
          Headers section above, then enter your pending tasks to classify them.
        </p>
      </div>
    );
  }

  if (hasFilters && items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
        <h3 className="font-display text-base font-semibold text-slate-900">
          No matching tasks found
        </h3>
        <p className="mt-1.5 text-sm text-slate-500">
          Try adjusting your search term or priority filter.
        </p>
        <button
          type="button"
          onClick={onClearFilters}
          className="mt-4 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
        >
          Clear Filters
        </button>
      </div>
    );
  }

  if (activeScope === "completed" && items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
        <h3 className="font-display text-base font-semibold text-slate-900">
          No completed tasks yet
        </h3>
        <p className="mt-1.5 text-sm text-slate-500">
          Checked-off tasks will appear here.
        </p>
      </div>
    );
  }

  if (viewMode === "table") {
    if (items.length === 0) {
      return (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
          <h3 className="font-display text-base font-semibold text-slate-900">
            No pending work logged yet
          </h3>
          <p className="mt-2 max-w-md mx-auto text-sm text-slate-500 leading-relaxed">
            Enter pending work above to classify it into your headers, or switch
            to Headers view to inspect each header section.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onFocusCapture}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap"
            >
              Log First Entry
            </button>
            <button
              type="button"
              onClick={onTrySampleBatch}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-medium transition-colors whitespace-nowrap"
            >
              Classify Sample Batch
            </button>
          </div>
        </div>
      );
    }

    const priorityRank: Record<Priority, number> = {
      High: 3,
      Medium: 2,
      Low: 1,
    };
    const sorted = [...items].sort((a, b) => {
      let cmp = 0;
      if (sortField === "priority") {
        cmp = priorityRank[a.priority] - priorityRank[b.priority];
      } else if (sortField === "title") {
        cmp = a.title.localeCompare(b.title);
      } else {
        cmp = a.createdAt - b.createdAt;
      }
      return sortAsc ? cmp : -cmp;
    });

    const headerMap = new Map(headers.map((h) => [h.id, h]));

    const toggleSort = (field: "createdAt" | "priority" | "title") => {
      if (sortField === field) {
        setSortAsc(!sortAsc);
      } else {
        setSortField(field);
        setSortAsc(field === "title");
      }
    };

    return (
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-4 pr-2 w-10">
                  <span className="sr-only">Done</span>
                </th>
                <th className="py-2.5 px-3">
                  <button
                    type="button"
                    onClick={() => toggleSort("title")}
                    className="hover:text-slate-900 transition-colors"
                  >
                    Pending Work{" "}
                    {sortField === "title" ? (sortAsc ? "↑" : "↓") : ""}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap">Work Header</th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort("priority")}
                    className="hover:text-slate-900 transition-colors"
                  >
                    Priority{" "}
                    {sortField === "priority" ? (sortAsc ? "↑" : "↓") : ""}
                  </button>
                </th>
                <th className="py-2.5 px-3 whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort("createdAt")}
                    className="hover:text-slate-900 transition-colors"
                  >
                    Added{" "}
                    {sortField === "createdAt" ? (sortAsc ? "↑" : "↓") : ""}
                  </button>
                </th>
                <th className="py-2.5 pl-2 pr-4 w-20 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {sorted.map((item) => {
                const hdr = headerMap.get(item.headerId);
                return (
                  <tr
                    key={item.id}
                    className="group hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 pl-4 pr-2 align-top">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => onToggleComplete(item.id)}
                        aria-label={`Mark "${item.title}" as ${
                          item.completed ? "pending" : "completed"
                        }`}
                        className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600/20 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      {editingItemId === item.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitEdit(item.id);
                              if (e.key === "Escape") setEditingItemId(null);
                            }}
                            className="flex-1 rounded border border-blue-500 px-2 py-1 text-sm text-slate-900 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => commitEdit(item.id)}
                            aria-label="Save title"
                            className="p-1 text-blue-600 hover:text-blue-700"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div>
                          <span
                            className={
                              item.completed
                                ? "line-through text-slate-400"
                                : "text-slate-900 font-medium"
                            }
                          >
                            {item.title}
                          </span>
                          {(item.dueHint || item.note) && (
                            <p className="text-xs text-slate-500 mt-0.5">
                              {[item.dueHint, item.note]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <select
                        aria-label={`Change header for ${item.title}`}
                        value={hdr ? item.headerId : headers[0]?.id ?? ""}
                        onChange={(e) =>
                          onUpdateItem(item.id, { headerId: e.target.value })
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 focus:border-blue-600 focus:outline-none"
                      >
                        {headers.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <select
                        aria-label={`Change priority for ${item.title}`}
                        value={item.priority}
                        onChange={(e) =>
                          onUpdateItem(item.id, {
                            priority: e.target.value as Priority,
                          })
                        }
                        className={`bg-transparent text-xs cursor-pointer focus:outline-none ${priorityTextClass(
                          item.priority
                        )}`}
                      >
                        <option value="High">High priority</option>
                        <option value="Medium">Medium</option>
                        <option value="Low">Low</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-right font-mono text-xs text-slate-500 tabular-nums">
                      {formatRelativeTime(item.createdAt)}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={`Edit "${item.title}"`}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`Delete "${item.title}"`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Always show every active header when viewing All Pending Work (unless viewing Completed, where only headers with completed items show)
  const visibleHeaders =
    activeScope === "completed"
      ? headers.filter((h) => items.some((item) => item.headerId === h.id))
      : activeScope === "pending"
      ? headers
      : headers.filter((h) => h.id === activeScope);

  if (viewMode === "columns") {
    return (
      <div className="space-y-5">
        {totalItemCount === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-sm text-slate-600">
              Your headers are ready below. Enter pending work above to classify
              it automatically into these columns.
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onFocusCapture}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                Enter Work
              </button>
              <button
                type="button"
                onClick={onTrySampleBatch}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
              >
                Try Sample Batch
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {visibleHeaders.map((header) => {
            const groupItems = items.filter((item) => item.headerId === header.id);
            const isDropTarget = dragOverHeaderId === header.id;

            return (
              <section
                key={header.id}
                aria-labelledby={`col-heading-${header.id}`}
                onDragOver={(e) => handleDragOver(e, header.id)}
                onDragLeave={() => setDragOverHeaderId(null)}
                onDrop={(e) => handleDrop(e, header.id)}
                className={`bg-white border rounded-xl overflow-hidden transition-colors ${
                  isDropTarget
                    ? "border-blue-600 ring-2 ring-blue-600/15"
                    : "border-slate-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2
                      id={`col-heading-${header.id}`}
                      className="font-display text-sm font-semibold text-slate-900 truncate"
                    >
                      {header.name}
                    </h2>
                    <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                      {groupItems.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {activeScope !== "completed" && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddHeaderId(header.id);
                          setQuickAddTitle("");
                        }}
                        aria-label={`Add task to ${header.name}`}
                        className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/60 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditHeader(header)}
                      aria-label={`Edit ${header.name}`}
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="divide-y divide-slate-200">
                  {groupItems.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400">
                      No pending items under {header.name}
                    </div>
                  ) : (
                    groupItems.map((item) => (
                      <div
                        key={item.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, item.id)}
                        onDragEnd={() => {
                          setDraggedItemId(null);
                          setDragOverHeaderId(null);
                        }}
                        className="group px-4 py-3 hover:bg-slate-50/75 transition-colors cursor-grab active:cursor-grabbing space-y-2"
                      >
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={item.completed}
                            onChange={() => onToggleComplete(item.id)}
                            aria-label={`Mark "${item.title}" as ${
                              item.completed ? "pending" : "completed"
                            }`}
                            className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600/20 cursor-pointer shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            {editingItemId === item.id ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingTitle}
                                  onChange={(e) => setEditingTitle(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") commitEdit(item.id);
                                    if (e.key === "Escape") setEditingItemId(null);
                                  }}
                                  className="flex-1 min-w-0 rounded border border-blue-600 px-2 py-1 text-sm text-slate-900 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => commitEdit(item.id)}
                                  aria-label="Save task"
                                  className="p-1 text-blue-600"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <p
                                  className={`text-sm leading-snug ${
                                    item.completed
                                      ? "line-through text-slate-400"
                                      : "text-slate-900 font-medium"
                                  }`}
                                >
                                  {item.title}
                                </p>
                                {item.note && (
                                  <p className="mt-0.5 text-xs text-slate-500">
                                    {item.note}
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pl-6 text-xs text-slate-500">
                          <div className="flex items-center gap-1.5 min-w-0 truncate">
                            <span className={priorityTextClass(item.priority)}>
                              {item.priority}
                            </span>
                            {item.dueHint && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate text-slate-700">
                                  {item.dueHint}
                                </span>
                              </>
                            )}
                          </div>

                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                            <button
                              type="button"
                              onClick={() => startEdit(item)}
                              aria-label={`Edit "${item.title}"`}
                              className="p-1 rounded text-slate-400 hover:text-slate-700"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteItem(item.id)}
                              aria-label={`Delete "${item.title}"`}
                              className="p-1 rounded text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}

                  {quickAddHeaderId === header.id && (
                    <div className="p-3 bg-slate-50 space-y-2">
                      <input
                        type="text"
                        autoFocus
                        value={quickAddTitle}
                        onChange={(e) => setQuickAddTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") submitQuickAdd(header.id);
                          if (e.key === "Escape") setQuickAddHeaderId(null);
                        }}
                        placeholder={`Add under ${header.name}...`}
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setQuickAddHeaderId(null)}
                          className="px-2.5 py-1 rounded text-xs font-medium text-slate-600 hover:bg-slate-200/70"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => submitQuickAdd(header.id)}
                          disabled={!quickAddTitle.trim()}
                          className="px-3 py-1 rounded bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 text-white text-xs font-medium"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    );
  }

  // Grouped by Work Header (list sections)
  return (
    <div className="space-y-8">
      {totalItemCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <p className="text-sm text-slate-600">
            Your headers are listed below. Enter pending work above to classify
            it automatically, or add tasks directly under any header.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onFocusCapture}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
            >
              Enter Work
            </button>
            <button
              type="button"
              onClick={onTrySampleBatch}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
            >
              Try Sample Batch
            </button>
          </div>
        </div>
      )}

      {visibleHeaders.map((header) => {
        const groupItems = items.filter((item) => item.headerId === header.id);
        const isCollapsed = Boolean(collapsedHeaders[header.id]);
        const isDropTarget = dragOverHeaderId === header.id;

        return (
          <section
            key={header.id}
            aria-labelledby={`header-heading-${header.id}`}
            onDragOver={(e) => handleDragOver(e, header.id)}
            onDragLeave={() => setDragOverHeaderId(null)}
            onDrop={(e) => handleDrop(e, header.id)}
          >
            <div className="flex items-center justify-between gap-4 pb-2.5 border-b border-slate-200">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleCollapse(header.id)}
                  aria-expanded={!isCollapsed}
                  aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${header.name}`}
                  className="p-1 -ml-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
                >
                  {isCollapsed ? (
                    <ChevronRight className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
                <h2
                  id={`header-heading-${header.id}`}
                  className="font-display text-base font-semibold text-slate-900 truncate"
                >
                  {header.name}
                </h2>
                <span className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                  {groupItems.length}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeScope !== "completed" && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuickAddHeaderId(header.id);
                      setQuickAddTitle("");
                      if (isCollapsed) toggleCollapse(header.id);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEditHeader(header)}
                  aria-label={`Edit ${header.name}`}
                  className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {header.description && !isCollapsed && (
              <p className="mt-2 text-xs text-slate-500">{header.description}</p>
            )}

            {!isCollapsed && (
              <div
                className={`mt-2 bg-white border rounded-xl divide-y divide-slate-200 overflow-hidden transition-colors ${
                  isDropTarget
                    ? "border-blue-600 ring-2 ring-blue-600/15"
                    : "border-slate-200"
                }`}
              >
                {groupItems.length === 0 && quickAddHeaderId !== header.id && (
                  <div className="px-4 py-4 flex items-center justify-between gap-3 text-xs text-slate-400">
                    <span>No pending work under {header.name}</span>
                    {activeScope !== "completed" && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddHeaderId(header.id);
                          setQuickAddTitle("");
                        }}
                        className="text-blue-600 hover:text-blue-700 font-medium whitespace-nowrap"
                      >
                        + Add task directly
                      </button>
                    )}
                  </div>
                )}

                {groupItems.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, item.id)}
                    onDragEnd={() => {
                      setDraggedItemId(null);
                      setDragOverHeaderId(null);
                    }}
                    className="group flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 px-4 py-3 min-h-[44px] hover:bg-slate-50/75 transition-colors cursor-grab active:cursor-grabbing"
                  >
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={item.completed}
                        onChange={() => onToggleComplete(item.id)}
                        aria-label={`Mark "${item.title}" as ${
                          item.completed ? "pending" : "completed"
                        }`}
                        className="mt-1 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600/20 cursor-pointer shrink-0"
                      />

                      <div className="min-w-0 flex-1">
                        {editingItemId === item.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              value={editingTitle}
                              onChange={(e) => setEditingTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitEdit(item.id);
                                if (e.key === "Escape") setEditingItemId(null);
                              }}
                              className="flex-1 rounded-md border border-blue-600 px-2.5 py-1 text-sm text-slate-900 focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitEdit(item.id)}
                              aria-label="Save task"
                              className="p-1.5 rounded text-blue-600 hover:bg-blue-50"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingItemId(null)}
                              aria-label="Cancel edit"
                              className="p-1.5 rounded text-slate-400 hover:bg-slate-100"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <p
                              className={`text-sm leading-snug ${
                                item.completed
                                  ? "line-through text-slate-400"
                                  : "text-slate-900 font-medium"
                              }`}
                            >
                              {item.title}
                            </p>
                            {item.note && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {item.note}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pl-7 sm:pl-0 shrink-0">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <select
                          aria-label={`Priority for ${item.title}`}
                          value={item.priority}
                          onChange={(e) =>
                            onUpdateItem(item.id, {
                              priority: e.target.value as Priority,
                            })
                          }
                          className={`bg-transparent cursor-pointer focus:outline-none ${priorityTextClass(
                            item.priority
                          )}`}
                        >
                          <option value="High">High priority</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                        {item.dueHint && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-700">{item.dueHint}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>

                      <select
                        aria-label={`Move "${item.title}" to another header`}
                        value={item.headerId}
                        onChange={(e) =>
                          onUpdateItem(item.id, { headerId: e.target.value })
                        }
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:border-slate-300 focus:border-blue-600 focus:outline-none max-w-[165px] truncate"
                      >
                        {headers.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name}
                          </option>
                        ))}
                      </select>

                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label={`Edit "${item.title}"`}
                          className="p-1.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          aria-label={`Delete "${item.title}"`}
                          className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}

                {quickAddHeaderId === header.id && (
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-slate-50">
                    <input
                      type="text"
                      autoFocus
                      value={quickAddTitle}
                      onChange={(e) => setQuickAddTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") submitQuickAdd(header.id);
                        if (e.key === "Escape") setQuickAddHeaderId(null);
                      }}
                      placeholder={`Add item directly under ${header.name}...`}
                      className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => submitQuickAdd(header.id)}
                      disabled={!quickAddTitle.trim()}
                      className="px-3 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-medium whitespace-nowrap"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuickAddHeaderId(null)}
                      className="px-2.5 py-1.5 rounded-md text-xs font-medium text-slate-600 hover:bg-slate-200/70 whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
