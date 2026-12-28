"use client";

import * as React from "react";
import { CheckCircle2, AlertTriangle, Info, X } from "lucide-react";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastApi {
  toast: (message: string, kind?: ToastKind) => void;
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = React.createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = React.useContext(ToastContext);
  if (!ctx) {
    return {
      toast: (m) => console.warn("[toast بدون مزوّد]", m),
      success: (m) => console.warn("[toast بدون مزوّد]", m),
      error: (m) => console.warn("[toast بدون مزوّد]", m),
    };
  }
  return ctx;
}

const STYLES: Record<ToastKind, { icon: React.ReactNode; border: string; fg: string }> = {
  success: {
    icon: <CheckCircle2 className="size-4 shrink-0 text-[#047857]" />,
    border: "border-l-4",
    fg: "text-foreground",
  },
  error: {
    icon: <AlertTriangle className="size-4 shrink-0 text-[#B91C1C]" />,
    border: "border-l-4",
    fg: "text-foreground",
  },
  info: {
    icon: <Info className="size-4 shrink-0 text-[#1D4ED8]" />,
    border: "border-l-4",
    fg: "text-foreground",
  },
};

let counter = 0;

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([]);

  const toast = React.useCallback((message: string, kind: ToastKind = "info") => {
    const id = ++counter;
    setItems((prev) => [...prev.slice(-3), { id, kind, message }]);
    setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const api = React.useMemo<ToastApi>(
    () => ({
      toast,
      success: (m: string) => toast(m, "success"),
      error: (m: string) => toast(m, "error"),
    }),
    [toast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-4 bottom-20 z-[90] flex flex-col items-center gap-2 sm:bottom-6 lg:inset-x-0">
        <div className="flex w-full max-w-md flex-col gap-2">
          {items.map((t) => {
            const s = STYLES[t.kind];
            return (
              <div
                key={t.id}
                role="status"
                dir="rtl"
                className="pointer-events-auto flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm shadow-card"
              >
                {s.icon}
                <span className="flex-1">{t.message}</span>
                <button
                  type="button"
                  aria-label="إغلاق التنبيه"
                  className="text-muted-foreground transition hover:text-foreground"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
                >
                  <X className="size-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </ToastContext.Provider>
  );
}
