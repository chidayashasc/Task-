import { X } from "lucide-react";
import { useState, useEffect } from "react";
import type { FormEvent } from "react";
import type { WorkHeader } from "../types";

interface HeaderModalProps {
  isOpen: boolean;
  editingHeader: WorkHeader | null;
  allHeaders: WorkHeader[];
  itemCountInHeader: number;
  onClose: () => void;
  onSave: (name: string, description: string) => void;
  onDelete?: (headerId: string, reassignToHeaderId: string | null) => void;
}

export function HeaderModal({
  isOpen,
  editingHeader,
  allHeaders,
  itemCountInHeader,
  onClose,
  onSave,
  onDelete,
}: HeaderModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [reassignTargetId, setReassignTargetId] = useState<string>("");

  const otherHeaders = allHeaders.filter((h) => h.id !== editingHeader?.id);

  useEffect(() => {
    if (isOpen) {
      setName(editingHeader?.name ?? "");
      setDescription(editingHeader?.description ?? "");
      setConfirmingDelete(false);
      setReassignTargetId(otherHeaders[0]?.id ?? "");
    }
  }, [isOpen, editingHeader]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) return;
    onSave(trimmedName, description.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="header-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2
            id="header-modal-title"
            className="font-display text-base font-semibold text-slate-900"
          >
            {editingHeader ? "Edit Work Header" : "New Work Header"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!confirmingDelete ? (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            <div>
              <label
                htmlFor="header-name-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Header Name
              </label>
              <input
                id="header-name-input"
                type="text"
                required
                autoFocus
                maxLength={60}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Marketing & Content"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label
                htmlFor="header-desc-input"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Classification Hint (Optional)
              </label>
              <textarea
                id="header-desc-input"
                rows={3}
                maxLength={240}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what tasks belong here so new pending work routes accurately..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15 resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {editingHeader && onDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(true)}
                  className="text-xs font-medium text-red-600 hover:text-red-700 whitespace-nowrap"
                >
                  Delete Header
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-medium transition-colors whitespace-nowrap"
                >
                  {editingHeader ? "Save Changes" : "Create Header"}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="p-5 space-y-4">
            <p className="text-sm text-slate-700 leading-relaxed">
              Delete <span className="font-semibold">{editingHeader?.name}</span>?{" "}
              {itemCountInHeader > 0 ? (
                <>
                  This header currently contains{" "}
                  <span className="font-mono tabular-nums font-medium">
                    {itemCountInHeader}
                  </span>{" "}
                  {itemCountInHeader === 1 ? "item" : "items"}.{" "}
                  {otherHeaders.length > 0
                    ? "Choose where to move them:"
                    : "Those items will also be removed."}
                </>
              ) : (
                "This header has no tasks."
              )}
            </p>

            {itemCountInHeader > 0 && otherHeaders.length > 0 && (
              <div>
                <label
                  htmlFor="reassign-header-select"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Reassign tasks to
                </label>
                <select
                  id="reassign-header-select"
                  value={reassignTargetId}
                  onChange={(e) => setReassignTargetId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {otherHeaders.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                  <option value="">Delete tasks with header</option>
                </select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  if (editingHeader && onDelete) {
                    onDelete(
                      editingHeader.id,
                      itemCountInHeader > 0 && reassignTargetId
                        ? reassignTargetId
                        : null
                    );
                    onClose();
                  }
                }}
                className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
