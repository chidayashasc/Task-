import { Download, Smartphone, X } from "lucide-react";
import { useState } from "react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>
    );
  }

  if (isIOS || isAndroid) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors whitespace-nowrap"
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>Install on Phone</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[1px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
          >
            <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl shadow-lg p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3
                  id="pwa-guide-title"
                  className="font-display text-base font-semibold text-slate-900"
                >
                  Install WorkLedger on Your Phone
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  aria-label="Close instructions"
                  className="p-1 rounded text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-600 leading-relaxed">
                  <li>
                    Open this page in <span className="font-medium text-slate-900">Safari</span>.
                  </li>
                  <li>
                    Tap the <span className="font-medium text-slate-900">Share</span> button at the bottom.
                  </li>
                  <li>
                    Scroll down and tap <span className="font-medium text-slate-900">Add to Home Screen</span>.
                  </li>
                </ol>
              ) : (
                <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-600 leading-relaxed">
                  <li>
                    Make sure you opened the link in{" "}
                    <span className="font-medium text-slate-900">Chrome</span>{" "}
                    (if opened inside WhatsApp/Gmail, tap <span className="font-medium text-slate-900">⋮ → Open in Chrome</span>).
                  </li>
                  <li>
                    Tap <span className="font-medium text-slate-900">⋮</span> in the top-right corner of Chrome.
                  </li>
                  <li>
                    Tap <span className="font-medium text-slate-900">Add to Home screen</span> or{" "}
                    <span className="font-medium text-slate-900">Install app</span>.
                  </li>
                </ol>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full mt-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
