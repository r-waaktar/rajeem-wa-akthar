"use client";

import React from "react";
import { WifiOff, AlertTriangle, RefreshCw, X } from "lucide-react";
import { useStore } from "@/lib/store";

export function ConnectionStatusBanner() {
  const { isOnline, syncError, clearSyncError, refreshSessionData } = useStore();

  if (isOnline && !syncError) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[60] max-w-md w-[calc(100%-2rem)] print:hidden"
    >
      {!isOnline ? (
        <div className="bg-amber-950 text-amber-100 border border-amber-400/50 rounded-2xl px-4 py-3 shadow-xl flex items-center gap-3 text-xs font-bold">
          <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
          <span className="flex-1">
            أنت غير متصل بالإنترنت حالياً. قد لا تُحفظ التغييرات الجديدة حتى يعود الاتصال.
          </span>
        </div>
      ) : syncError ? (
        <div className="bg-rose-950 text-rose-100 border border-rose-400/50 rounded-2xl px-4 py-3 shadow-xl flex items-center gap-3 text-xs font-bold">
          <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
          <span className="flex-1">{syncError}</span>
          <button
            type="button"
            onClick={() => void refreshSessionData()}
            aria-label="إعادة المحاولة"
            className="px-2.5 py-1.5 rounded-lg bg-rose-800 hover:bg-rose-700 text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            تحديث
          </button>
          <button
            type="button"
            onClick={clearSyncError}
            aria-label="إغلاق التنبيه"
            className="p-1 rounded-lg hover:bg-rose-800/60 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
