import {
  CheckCircle2,
  FolderKanban,
  Layers,
  Pencil,
  Plus,
  X,
} from "lucide-react";
import type { FilterScope, WorkHeader, WorkItem } from "../types";
import { PWAInstallButton } from "./PWAInstallButton";

interface SidebarProps {
  headers: WorkHeader[];
  items: WorkItem[];
  activeScope: FilterScope;
  onSelectScope: (scope: FilterScope) => void;
  onOpenNewHeader: () => void;
  onEditHeader: (header: WorkHeader) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  headers,
  items,
  activeScope,
  onSelectScope,
  onOpenNewHeader,
  onEditHeader,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pendingCount = items.filter((item) => !item.completed).length;
  const completedCount = items.filter((item) => item.completed).length;

  const getHeaderPendingCount = (headerId: string) =>
    items.filter((item) => !item.completed && item.headerId === headerId).length;

  const handleSelect = (scope: FilterScope) => {
    onSelectScope(scope);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-200 shrink-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSelect("pending");
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          WorkLedger
        </a>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation"
          className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
        <nav aria-label="Primary Views" className="space-y-1">
          <button
            type="button"
            onClick={() => handleSelect("pending")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeScope === "pending"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <Layers className="w-4 h-4 shrink-0" />
              <span className="truncate">All Pending Work</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500 ml-2 shrink-0">
              {pendingCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSelect("completed")}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeScope === "completed"
                ? "bg-blue-50 text-blue-700"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <span className="flex items-center gap-2.5 truncate">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="truncate">Completed</span>
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500 ml-2 shrink-0">
              {completedCount}
            </span>
          </button>
        </nav>

        <div>
          <div className="flex items-center justify-between px-3 mb-2">
            <h2 className="text-xs font-semibold text-slate-500 tracking-tight">
              Work Headers
            </h2>
            <button
              type="button"
              onClick={onOpenNewHeader}
              aria-label="Create new work header"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>

          <div className="space-y-1">
            {headers.map((header) => {
              const count = getHeaderPendingCount(header.id);
              const isActive = activeScope === header.id;
              return (
                <div
                  key={header.id}
                  className={`group flex items-center justify-between rounded-lg transition-colors ${
                    isActive
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleSelect(header.id)}
                    className="flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2 text-left text-sm font-medium"
                  >
                    <FolderKanban className="w-4 h-4 shrink-0 opacity-75" />
                    <span className="truncate">{header.name}</span>
                  </button>

                  <div className="flex items-center gap-1 pr-2 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditHeader(header);
                      }}
                      aria-label={`Edit ${header.name} header`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded text-slate-400 hover:text-slate-700 transition-opacity"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono text-xs tabular-nums text-slate-500 w-5 text-right">
                      {count}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-3 border-t border-slate-200 space-y-2">
        <PWAInstallButton />
        <button
          type="button"
          onClick={onOpenNewHeader}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Work Header
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[264px] shrink-0 h-screen sticky top-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-xl">
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
