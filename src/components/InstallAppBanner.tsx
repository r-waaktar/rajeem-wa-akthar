"use client";

import React, { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function InstallAppBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  if (dismissed) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  return (
    <div className="bg-gradient-to-l from-emerald-600 to-teal-600 text-white rounded-2xl p-3.5 px-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
          <Smartphone className="w-5 h-5" />
        </div>
        <div className="text-xs sm:text-sm">
          <div className="font-extrabold">تطبيق «رجيم وأكثر» للأندرويد (الإصدار 2.0)</div>
          <div className="text-emerald-100 text-[11px]">
            حمّل أحدث نسخة APK أو ثبّت التطبيق على جهازك لمتابعة اشتراكك ووجباتك بسهولة
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <a
          href="/downloads/rajeem-wa-akthar.apk"
          download="rajeem-wa-akthar-v2.0.apk"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white text-emerald-700 hover:bg-emerald-50 text-xs font-extrabold shadow-sm"
        >
          <Download className="w-3.5 h-3.5" />
          تحميل APK (v2.0)
        </a>
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-800/60 hover:bg-emerald-800 text-white text-xs font-extrabold border border-white/25"
          >
            تثبيت سريع
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="إغلاق"
          className="p-1.5 rounded-lg hover:bg-white/15 text-white/80 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
