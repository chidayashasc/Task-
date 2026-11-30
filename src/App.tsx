import {
  Check,
  Columns3,
  Download,
  LayoutGrid,
  Menu,
  RefreshCw,
  Search,
  Table as TableIcon,
  WifiOff,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CaptureBar } from "./components/CaptureBar";
import { HeaderModal } from "./components/HeaderModal";
import { HeaderSetupPanel } from "./components/HeaderSetupPanel";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { Sidebar } from "./components/Sidebar";
import { WorkLedgerView } from "./components/WorkLedgerView";
import { DEFAULT_WORK_HEADERS, SAMPLE_WORK_BATCH } from "./data/defaults";
import { useOnlineStatus } from "./hooks/usePWAInstall";
import type {
  ClassifyResponse,
  FilterScope,
  Priority,
  ReclassifyResponse,
  ViewMode,
  WorkHeader,
  WorkItem,
} from "./types";

const STORAGE_KEYS = {
  headers: "workledger.headers.v1",
  items: "workledger.items.v1",
  allowNewHeaders: "workledger.allowNewHeaders.v1",
};

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function loadStoredHeaders(): WorkHeader[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.headers);
    if (raw === null) return DEFAULT_WORK_HEADERS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback to defaults if storage is unreadable
  }
  return DEFAULT_WORK_HEADERS;
}

function loadStoredItems(): WorkItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.items);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback to empty
  }
  return [];
}

function loadAllowNewHeaders(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.allowNewHeaders);
    return raw === "true";
  } catch {
    return false;
  }
}

export default function App() {
  const [headers, setHeaders] = useState<WorkHeader[]>(loadStoredHeaders);
  const [items, setItems] = useState<WorkItem[]>(loadStoredItems);
  const [allowNewHeaders, setAllowNewHeaders] = useState<boolean>(
    loadAllowNewHeaders
  );

  const [activeScope, setActiveScope] = useState<FilterScope>("pending");
  const [viewMode, setViewMode] = useState<ViewMode>("grouped");
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<Priority | "All">("All");

  const [rawInput, setRawInput] = useState("");
  const [isClassifying, setIsClassifying] = useState(false);
  const [isReclassifying, setIsReclassifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [headerModalOpen, setHeaderModalOpen] = useState(false);
  const [editingHeader, setEditingHeader] = useState<WorkHeader | null>(null);
  const isOnline = useOnlineStatus();

  const captureInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.headers, JSON.stringify(headers));
    } catch {
      // Ignore quota errors
    }
  }, [headers]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.items, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.allowNewHeaders,
        String(allowNewHeaders)
      );
    } catch {
      // Ignore quota errors
    }
  }, [allowNewHeaders]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const currentScopeLabel = useMemo(() => {
    if (activeScope === "pending") return "All Pending Work";
    if (activeScope === "completed") return "Completed";
    return headers.find((h) => h.id === activeScope)?.name ?? "Work Header";
  }, [activeScope, headers]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (activeScope === "completed") {
        if (!item.completed) return false;
      } else if (activeScope === "pending") {
        if (item.completed) return false;
      } else {
        if (item.completed || item.headerId !== activeScope) return false;
      }

      if (priorityFilter !== "All" && item.priority !== priorityFilter) {
        return false;
      }

      if (query) {
        const hdrName =
          headers.find((h) => h.id === item.headerId)?.name.toLowerCase() ?? "";
        const matches =
          item.title.toLowerCase().includes(query) ||
          item.note.toLowerCase().includes(query) ||
          item.dueHint.toLowerCase().includes(query) ||
          hdrName.includes(query);
        if (!matches) return false;
      }

      return true;
    });
  }, [items, activeScope, priorityFilter, searchQuery, headers]);

  const pendingTotal = useMemo(
    () => items.filter((i) => !i.completed).length,
    [items]
  );
  const completedTotal = useMemo(
    () => items.filter((i) => i.completed).length,
    [items]
  );

  async function classifyAndAdd(textToClassify: string) {
    const trimmed = textToClassify.trim();
    if (!trimmed) return;

    if (headers.length === 0 && !allowNewHeaders) {
      setError(
        "Please add at least one work header above before classifying pending work."
      );
      return;
    }

    setIsClassifying(true);
    setError(null);

    try {
      const response = await fetch("/api/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rawInput: trimmed,
          headers: headers.map((h) => ({
            id: h.id,
            name: h.name,
            description: h.description,
          })),
          allowNewHeaders,
        }),
      });

      const data = (await response.json()) as ClassifyResponse & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Unable to classify pending work.");
      }

      const classified = Array.isArray(data.items) ? data.items : [];
      if (classified.length === 0) {
        throw new Error("No actionable items were detected in your entry.");
      }

      const nextHeaders = [...headers];
      let createdHeaderCount = 0;

      const resolveHeaderId = (
        headerName: string,
        isNewHeader: boolean,
        newHeaderDescription: string
      ): string => {
        const normalized = headerName.trim().toLowerCase();
        const existing = nextHeaders.find(
          (h) => h.name.trim().toLowerCase() === normalized
        );
        if (existing) return existing.id;

        if ((allowNewHeaders && isNewHeader) || nextHeaders.length === 0) {
          const newHdr: WorkHeader = {
            id: makeId("hdr"),
            name: headerName.trim() || "General Work",
            description: newHeaderDescription.trim(),
            createdAt: Date.now(),
          };
          nextHeaders.push(newHdr);
          createdHeaderCount += 1;
          return newHdr.id;
        }

        return nextHeaders[0].id;
      };

      const now = Date.now();
      const newWorkItems: WorkItem[] = classified.map((c, idx) => ({
        id: makeId("task"),
        title: c.title,
        headerId: resolveHeaderId(
          c.headerName,
          c.isNewHeader,
          c.newHeaderDescription
        ),
        priority: c.priority,
        dueHint: c.dueHint,
        note: c.note,
        completed: false,
        createdAt: now + idx,
        updatedAt: now + idx,
      }));

      setHeaders(nextHeaders);
      setItems((prev) => [...newWorkItems, ...prev]);
      setRawInput("");

      if (activeScope === "completed") {
        setActiveScope("pending");
      }

      const uniqueHeadersUsed = new Set(newWorkItems.map((i) => i.headerId))
        .size;
      const headerPart =
        createdHeaderCount > 0
          ? ` (${createdHeaderCount} new ${
              createdHeaderCount === 1 ? "header" : "headers"
            } created)`
          : "";
      setNotice(
        `Classified ${newWorkItems.length} ${
          newWorkItems.length === 1 ? "item" : "items"
        } across ${uniqueHeadersUsed} ${
          uniqueHeadersUsed === 1 ? "header" : "headers"
        }${headerPart}.`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while classifying your work."
      );
    } finally {
      setIsClassifying(false);
    }
  }

  async function handleReclassifyPending() {
    const pendingItems = items.filter((i) => !i.completed);
    if (pendingItems.length === 0 || isReclassifying || headers.length === 0) {
      return;
    }

    setIsReclassifying(true);
    setError(null);

    try {
      const response = await fetch("/api/reclassify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: pendingItems.map((i) => ({
            id: i.id,
            title: i.title,
            note: i.note,
          })),
          headers: headers.map((h) => ({
            id: h.id,
            name: h.name,
            description: h.description,
          })),
          allowNewHeaders: false,
        }),
      });

      const data = (await response.json()) as ReclassifyResponse & {
        error?: string;
      };
      if (!response.ok) {
        throw new Error(data.error || "Unable to reclassify items.");
      }

      const assignmentMap = new Map(
        (data.assignments ?? []).map((a) => [a.id, a.headerName])
      );

      let movedCount = 0;
      setItems((prev) =>
        prev.map((item) => {
          const targetName = assignmentMap.get(item.id);
          if (!targetName) return item;
          const targetHeader = headers.find(
            (h) =>
              h.name.trim().toLowerCase() === targetName.trim().toLowerCase()
          );
          if (!targetHeader || targetHeader.id === item.headerId) return item;
          movedCount += 1;
          return { ...item, headerId: targetHeader.id, updatedAt: Date.now() };
        })
      );

      setNotice(
        movedCount > 0
          ? `Reclassified ${movedCount} pending ${
              movedCount === 1 ? "item" : "items"
            } across your current headers.`
          : "All pending items are already under their best matching headers."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to reclassify pending items."
      );
    } finally {
      setIsReclassifying(false);
    }
  }

  const handleAddHeadersBatch = (names: string[]) => {
    const nextHeaders = [...headers];
    let added = 0;
    const baseTime = Date.now();

    names.forEach((rawName, idx) => {
      const clean = rawName.trim();
      if (!clean) return;
      const exists = nextHeaders.some(
        (h) => h.name.trim().toLowerCase() === clean.toLowerCase()
      );
      if (!exists) {
        nextHeaders.push({
          id: makeId("hdr"),
          name: clean,
          description: "",
          createdAt: baseTime + idx,
        });
        added += 1;
      }
    });

    if (added > 0) {
      setHeaders(nextHeaders);
      setError(null);
      setNotice(
        `Added ${added} ${added === 1 ? "work header" : "work headers"}.`
      );
    }
  };

  const handleToggleComplete = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, completed: !item.completed, updatedAt: Date.now() }
          : item
      )
    );
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<
      Pick<WorkItem, "title" | "headerId" | "priority" | "dueHint" | "note">
    >
  ) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item
      )
    );
  };

  const handleDeleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddManualItem = (title: string, headerId: string) => {
    const now = Date.now();
    const newItem: WorkItem = {
      id: makeId("task"),
      title,
      headerId,
      priority: "Medium",
      dueHint: "",
      note: "",
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    setItems((prev) => [newItem, ...prev]);
  };

  const handleSaveHeader = (name: string, description: string) => {
    if (editingHeader) {
      setHeaders((prev) =>
        prev.map((h) =>
          h.id === editingHeader.id ? { ...h, name, description } : h
        )
      );
      setNotice(`Updated header "${name}".`);
    } else {
      const duplicate = headers.find(
        (h) => h.name.trim().toLowerCase() === name.trim().toLowerCase()
      );
      if (duplicate) {
        setActiveScope(duplicate.id);
        return;
      }
      const newHeader: WorkHeader = {
        id: makeId("hdr"),
        name,
        description,
        createdAt: Date.now(),
      };
      setHeaders((prev) => [...prev, newHeader]);
      setNotice(`Created work header "${name}".`);
    }
  };

  const handleDeleteHeader = (
    headerId: string,
    reassignToHeaderId: string | null
  ) => {
    setHeaders((prev) => prev.filter((h) => h.id !== headerId));
    if (reassignToHeaderId) {
      setItems((prev) =>
        prev.map((item) =>
          item.headerId === headerId
            ? { ...item, headerId: reassignToHeaderId, updatedAt: Date.now() }
            : item
        )
      );
    } else {
      setItems((prev) => prev.filter((item) => item.headerId !== headerId));
    }
    if (activeScope === headerId) {
      setActiveScope("pending");
    }
    setNotice("Work header deleted.");
  };

  const handleDeleteHeaderDirect = (headerId: string) => {
    const count = items.filter((i) => i.headerId === headerId).length;
    if (count === 0) {
      handleDeleteHeader(headerId, null);
    } else {
      const hdr = headers.find((h) => h.id === headerId);
      if (hdr) {
        setEditingHeader(hdr);
        setHeaderModalOpen(true);
      }
    }
  };

  const handleClearAllHeaders = () => {
    setHeaders([]);
    setItems([]);
    setActiveScope("pending");
    setNotice("Cleared all headers. Add your own work headers above.");
  };

  const handleExportCsv = () => {
    const headerMap = new Map(headers.map((h) => [h.id, h.name]));
    const escapeCsv = (val: string) => `"${val.replace(/"/g, '""')}"`;
    const rows = [
      ["Title", "Work Header", "Priority", "Due", "Status", "Note"].join(","),
      ...items.map((item) =>
        [
          escapeCsv(item.title),
          escapeCsv(headerMap.get(item.headerId) ?? "Unassigned"),
          escapeCsv(item.priority),
          escapeCsv(item.dueHint),
          escapeCsv(item.completed ? "Completed" : "Pending"),
          escapeCsv(item.note),
        ].join(",")
      ),
    ];
    const blob = new Blob([rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "workledger-tasks.csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleClearCompleted = () => {
    setItems((prev) => prev.filter((i) => !i.completed));
    setNotice("Cleared completed work items.");
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        headers={headers}
        items={items}
        activeScope={activeScope}
        onSelectScope={setActiveScope}
        onOpenNewHeader={() => {
          setEditingHeader(null);
          setHeaderModalOpen(true);
        }}
        onEditHeader={(header) => {
          setEditingHeader(header);
          setHeaderModalOpen(true);
        }}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary action on right */}
        <header className="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 -ml-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm min-w-0"
            >
              <span className="text-slate-400 whitespace-nowrap hidden sm:inline">
                Workspace
              </span>
              <span
                className="text-slate-300 hidden sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <h1 className="font-display font-semibold text-slate-900 truncate">
                {currentScopeLabel}
              </h1>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={items.length === 0}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1140px] mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-5">
          {!isOnline && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-800"
            >
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>Offline mode — your saved headers and tasks remain available locally.</span>
            </div>
          )}

          <div className="lg:hidden">
            <PWAInstallButton />
          </div>

          <HeaderSetupPanel
            headers={headers}
            items={items}
            activeScope={activeScope}
            onSelectScope={setActiveScope}
            onAddHeadersBatch={handleAddHeadersBatch}
            onEditHeader={(header) => {
              setEditingHeader(header);
              setHeaderModalOpen(true);
            }}
            onDeleteHeaderDirect={handleDeleteHeaderDirect}
            onClearAllHeaders={handleClearAllHeaders}
          />

          <CaptureBar
            value={rawInput}
            onChange={setRawInput}
            onSubmit={() => classifyAndAdd(rawInput)}
            onLoadSample={() => setRawInput(SAMPLE_WORK_BATCH)}
            hasHeaders={headers.length > 0}
            allowNewHeaders={allowNewHeaders}
            onToggleAllowNewHeaders={setAllowNewHeaders}
            isClassifying={isClassifying}
            error={error}
            onDismissError={() => setError(null)}
            inputRef={captureInputRef}
          />

          {notice && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-sm text-blue-900"
            >
              <span className="flex items-center gap-2">
                <Check className="w-4 h-4 text-blue-600 shrink-0" />
                <span>{notice}</span>
              </span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notification"
                className="p-1 text-blue-600 hover:text-blue-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Workspace Toolbar: Search, Filters, View Switcher, Reclassify */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-3 flex-1 min-w-0">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter tasks or headers..."
                  aria-label="Filter tasks or headers"
                  className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div
                role="group"
                aria-label="Filter by priority"
                className="inline-flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                {(["All", "High", "Medium", "Low"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(p)}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      priorityFilter === p
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <span className="text-xs text-slate-500 font-mono tabular-nums mr-1">
                {pendingTotal} pending · {completedTotal} done
              </span>

              {activeScope === "completed" && completedTotal > 0 && (
                <button
                  type="button"
                  onClick={handleClearCompleted}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0"
                >
                  Clear Completed
                </button>
              )}

              {activeScope !== "completed" &&
                pendingTotal > 0 &&
                headers.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReclassifyPending}
                    disabled={isReclassifying}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        isReclassifying ? "animate-spin" : ""
                      }`}
                    />
                    <span>
                      {isReclassifying ? "Reclassifying..." : "Reclassify All"}
                    </span>
                  </button>
                )}

              <div
                role="group"
                aria-label="View mode"
                className="inline-flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg border border-slate-200/80"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("grouped")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === "grouped"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>By Header</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("columns")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === "columns"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  <span>Columns</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    viewMode === "table"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <TableIcon className="w-3.5 h-3.5" />
                  <span>Table</span>
                </button>
              </div>
            </div>
          </div>

          <WorkLedgerView
            headers={headers}
            items={filteredItems}
            totalItemCount={items.length}
            activeScope={activeScope}
            viewMode={viewMode}
            searchQuery={searchQuery}
            priorityFilter={priorityFilter}
            isClassifying={isClassifying}
            onToggleComplete={handleToggleComplete}
            onUpdateItem={handleUpdateItem}
            onDeleteItem={handleDeleteItem}
            onAddManualItem={handleAddManualItem}
            onEditHeader={(header) => {
              setEditingHeader(header);
              setHeaderModalOpen(true);
            }}
            onClearFilters={() => {
              setSearchQuery("");
              setPriorityFilter("All");
            }}
            onFocusCapture={() => captureInputRef.current?.focus()}
            onTrySampleBatch={() => classifyAndAdd(SAMPLE_WORK_BATCH)}
          />
        </main>
      </div>

      <HeaderModal
        isOpen={headerModalOpen}
        editingHeader={editingHeader}
        allHeaders={headers}
        itemCountInHeader={
          editingHeader
            ? items.filter((i) => i.headerId === editingHeader.id).length
            : 0
        }
        onClose={() => setHeaderModalOpen(false)}
        onSave={handleSaveHeader}
        onDelete={handleDeleteHeader}
      />
    </div>
  );
}
