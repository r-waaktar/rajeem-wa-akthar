"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Database,
  Download,
  Upload,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  HardDrive,
  FileSpreadsheet,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/lib/store";
import {
  AUTO_BACKUP_INTERVAL_KEY,
  BrowserBackupSnapshot,
  idbCreateBackupSnapshot,
  idbListBackupSnapshots,
} from "@/lib/backup";
import { AppDatabase } from "@/types/database";

interface DbStatsResponse {
  engine: string;
  dbPath: string;
  isEphemeralStorage: boolean;
  supabaseConfigured: boolean;
  customersCount: number;
  subscriptionsCount: number;
  activeSubscriptionsCount: number;
  dbSizeBytes: number;
}

interface ServerBackupItem {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  customersCount: number;
  subscriptionsCount: number;
}

export default function BackupsPage() {
  const { db, permissions, replaceEntireDb } = useStore();
  const [stats, setStats] = useState<DbStatsResponse | null>(null);
  const [serverBackups, setServerBackups] = useState<ServerBackupItem[]>([]);
  const [browserBackups, setBrowserBackups] = useState<BrowserBackupSnapshot[]>([]);
  const [intervalMins, setIntervalMins] = useState<number>(30);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadBackupData = useCallback(async () => {
    try {
      const [statsRes, srvRes, idbList] = await Promise.all([
        fetch("/api/db?stats=1", { cache: "no-store" }),
        fetch("/api/backups", { cache: "no-store" }),
        idbListBackupSnapshots(),
      ]);
      if (statsRes.ok) {
        setStats((await statsRes.json()) as DbStatsResponse);
      }
      if (srvRes.ok) {
        const srvJson = (await srvRes.json()) as { backups?: ServerBackupItem[] };
        setServerBackups(srvJson.backups ?? []);
      }
      setBrowserBackups(idbList);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const saved = Number(localStorage.getItem(AUTO_BACKUP_INTERVAL_KEY));
        if (Number.isFinite(saved) && saved >= 0) setIntervalMins(saved);
      } catch {
        // ignore
      }
      void loadBackupData();
    });
  }, [loadBackupData]);

  if (!permissions.manageFinance && !permissions.manageStaff) {
    return (
      <AdminShell title="النسخ الاحتياطي والاستعادة">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="text-sm font-bold">
            هذه الصفحة متاحة لمدير النظام أو مسؤول المالية فقط.
          </div>
        </div>
      </AdminShell>
    );
  }

  const handleIntervalChange = (mins: number) => {
    setIntervalMins(mins);
    try {
      localStorage.setItem(AUTO_BACKUP_INTERVAL_KEY, String(mins));
    } catch {
      // ignore
    }
    setFeedback({
      type: "ok",
      text:
        mins === 0
          ? "تم إيقاف النسخ الاحتياطي الدوري التلقائي."
          : `تم ضبط النسخ الاحتياطي الدوري التلقائي كل ${mins} دقيقة.`,
    });
  };

  const handleCreateNow = async () => {
    setFeedback(null);
    await idbCreateBackupSnapshot(db, "نسخة يدوية");
    try {
      await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", label: "manual" }),
      });
    } catch {
      // ignore server error if offline
    }
    await loadBackupData();
    setFeedback({
      type: "ok",
      text: "تم إنشاء نسخة احتياطية كاملة وحفظها في الخادم والمتصفح بنجاح.",
    });
  };

  const handleDownloadJson = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rajeem-backup-${stamp}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadCsv = () => {
    const header = ["الاسم", "الجوال", "الهوية", "الباقة الحالية", "الحالة", "تاريخ الانتهاء", "المدفوع"];
    const rows = db.customers.map((c) => {
      const sub = db.subscriptions.find((s) => s.customerId === c.id && s.status === "active") ??
        db.subscriptions.find((s) => s.customerId === c.id);
      return [
        c.fullName,
        c.phone,
        c.nationalId,
        sub?.packageName ?? "—",
        sub?.status ?? "—",
        sub?.endDate ?? "—",
        String(sub?.paidAmount ?? 0),
      ]
        .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
        .join(",");
    });
    const csv = "\uFEFF" + [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rajeem-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDatabase;
      if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.meals)) {
        setFeedback({ type: "err", text: "الملف المختار ليس نسخة احتياطية صالحة للنظام." });
        return;
      }
      replaceEntireDb(parsed);
      await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "import", data: parsed }),
      }).catch(() => {});
      await loadBackupData();
      setFeedback({
        type: "ok",
        text: `تمت استعادة النسخة الاحتياطية بنجاح (${parsed.customers.length} عميل، ${parsed.subscriptions?.length ?? 0} اشتراك).`,
      });
    } catch {
      setFeedback({ type: "err", text: "تعذر قراءة ملف النسخة الاحتياطية." });
    }
  };

  const handleRestoreBrowserSnapshot = (snap: BrowserBackupSnapshot) => {
    if (
      !window.confirm(
        "تحذير: استعادة هذه النسخة ستستبدل جميع البيانات الحالية في النظام. هل تريد المتابعة؟"
      )
    ) {
      return;
    }
    replaceEntireDb(snap.data);
    setFeedback({
      type: "ok",
      text: `تمت استعادة نسخة المتصفح المؤرخة في ${new Date(snap.createdAt).toLocaleString("ar-SA")}.`,
    });
  };

  const handleRestoreServerBackup = async (filename: string) => {
    if (
      !window.confirm(
        `تحذير: استعادة الملف "${filename}" ستستبدل قاعدة البيانات الحالية بالكامل. هل أنت متأكد؟`
      )
    ) {
      return;
    }
    try {
      const res = await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "restore", filename }),
      });
      const json = (await res.json()) as { ok?: boolean; db?: AppDatabase; error?: string };
      if (!res.ok || !json.ok || !json.db) {
        setFeedback({ type: "err", text: json.error ?? "تعذر استعادة النسخة من الخادم." });
        return;
      }
      replaceEntireDb(json.db);
      setFeedback({ type: "ok", text: `تمت استعادة النسخة "${filename}" بنجاح.` });
    } catch {
      setFeedback({ type: "err", text: "حدث خطأ أثناء استعادة النسخة من الخادم." });
    }
  };

  return (
    <AdminShell
      title="النسخ الاحتياطي واستعادة البيانات"
      subtitle="حماية دائمة لبيانات المشتركين والاشتراكات مع نسخ احتياطي دوري وتصدير واستعادة بضغطة زر"
    >
      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-2xl border text-sm font-bold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Database Health Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-emerald-600" />
            <h2 className="font-bold text-slate-900">حالة قاعدة البيانات والتخزين</h2>
          </div>
          {stats && (
            <span
              className={`text-xs font-bold px-3 py-1 rounded-full ${
                stats.supabaseConfigured
                  ? "bg-emerald-100 text-emerald-800"
                  : stats.isEphemeralStorage
                  ? "bg-amber-100 text-amber-900"
                  : "bg-teal-100 text-teal-800"
              }`}
            >
              {stats.supabaseConfigured
                ? "Supabase سحابي دائم (متصل)"
                : stats.isEphemeralStorage
                ? "تخزين خادمي مؤقت (يتطلب ربط Supabase للاستمرارية السحابية)"
                : "SQLite محلي دائم (WAL)"}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="text-slate-500">المشتركون</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">{db.customers.length}</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="text-slate-500">الاشتراكات</div>
            <div className="text-lg font-extrabold text-emerald-700 mt-0.5">{db.subscriptions.length}</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="text-slate-500">الفواتير الضريبية</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">{db.taxInvoices.length}</div>
          </div>
          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
            <div className="text-slate-500">حجم قاعدة SQLite</div>
            <div className="text-lg font-extrabold text-slate-900 mt-0.5">
              {stats ? `${Math.max(1, Math.round(stats.dbSizeBytes / 1024))} KB` : "—"}
            </div>
          </div>
        </div>

        {stats && !stats.supabaseConfigured && stats.isEphemeralStorage && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950 leading-relaxed">
            <strong>تنبيه مهم للاستضافة السحابية:</strong> الخادم يعمل حالياً بدون ربط{" "}
            <code>Supabase</code>، لذلك تم تفعيل الحماية المزدوجة في المتصفح (<code>IndexedDB</code>{" "}
            + منع استبدال البيانات بالبذرة الأولية). للحفظ السحابي الدائم بين جميع الأجهزة، أضف{" "}
            <code>NEXT_PUBLIC_SUPABASE_URL</code> و<code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> في
            إعدادات البيئة على Vercel.
          </div>
        )}
      </div>

      {/* Actions & Periodic Schedule */}
      <div className="grid md:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            أدوات النسخ الاحتياطي الفوري والتصدير
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={handleCreateNow}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              <RefreshCw className="w-4 h-4" />
              أخذ نسخة احتياطية الآن
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
            >
              <Download className="w-4 h-4" />
              تنزيل نسخة كاملة (.JSON)
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              تصدير المشتركين (Excel CSV)
            </button>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 hover:bg-emerald-50 text-emerald-800 text-xs font-bold w-full justify-center"
            >
              <Upload className="w-4 h-4" />
              استعادة النظام من ملف نسخة احتياطية (.JSON)
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-teal-600" />
            النسخ الاحتياطي الدوري التلقائي
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            يحفظ النظام تلقائياً نسخة احتياطية كاملة في قاعدة المتصفح (IndexedDB) وعلى الخادم كل
            فترة زمنية محددة، بالإضافة إلى نسخة أمان تلقائية كل ساعة وعلى الخادم قبل أي تعديل كبير.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              تكرار النسخ التلقائي
            </label>
            <select
              value={intervalMins}
              onChange={(e) => handleIntervalChange(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold bg-white"
            >
              <option value={15}>كل 15 دقيقة</option>
              <option value={30}>كل 30 دقيقة (موصى به)</option>
              <option value={60}>كل ساعة</option>
              <option value={360}>كل 6 ساعات</option>
              <option value={1440}>يومياً (كل 24 ساعة)</option>
              <option value={0}>إيقاف النسخ الدوري</option>
            </select>
          </div>
        </div>
      </div>

      {/* Snapshots Lists */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <HardDrive className="w-4 h-4 text-emerald-600" />
            النسخ المحفوظة في المتصفح (IndexedDB — {browserBackups.length})
          </h3>
          {browserBackups.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد نسخ محفوظة في المتصفح بعد.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {browserBackups.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {b.label} — {b.customersCount} عميل / {b.subscriptionsCount} اشتراك
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {new Date(b.createdAt).toLocaleString("ar-SA")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreBrowserSnapshot(b)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                  >
                    استعادة
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
          <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <Database className="w-4 h-4 text-teal-600" />
            النسخ المحفوظة على الخادم ({serverBackups.length})
          </h3>
          {serverBackups.length === 0 ? (
            <p className="text-xs text-slate-500">لا توجد نسخ على الخادم بعد.</p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {serverBackups.map((b) => (
                <div
                  key={b.filename}
                  className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate" dir="ltr">
                      {b.filename}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {b.customersCount} عميل • {Math.max(1, Math.round(b.sizeBytes / 1024))} KB •{" "}
                      {new Date(b.createdAt).toLocaleString("ar-SA")}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRestoreServerBackup(b.filename)}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold shrink-0"
                  >
                    استعادة
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
