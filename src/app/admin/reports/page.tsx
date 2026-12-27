"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Calendar,
  Clock,
  Award,
  Printer,
  FileSpreadsheet,
  Search,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/lib/store";

type ReportTab = "by_date" | "by_expiry" | "top_subscribers";
type ExpiryFilter = "all" | "expired" | "expiring_3" | "expiring_7" | "active";

export default function CustomerReportsPage() {
  const { db, hydrated } = useStore();

  const [tab, setTab] = useState<ReportTab>("by_date");
  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("2026-01-01");
  const [toDate, setToDate] = useState("2026-12-31");
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>("all");
  const [todayIso, setTodayIso] = useState("2026-12-27");

  useEffect(() => {
    queueMicrotask(() => {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      setTodayIso(today);
      setToDate(today);
      setFromDate(`${now.getFullYear()}-01-01`);
    });
  }, []);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const todayMs = new Date(`${todayIso}T00:00:00`).getTime();

    const mapped = db.customers.map((c) => {
      const allSubs = db.subscriptions.filter((s) => s.customerId === c.id);
      const subsInRange =
        tab === "by_date"
          ? allSubs.filter((s) => {
              const d = (s.startDate || s.createdAt.slice(0, 10)).slice(0, 10);
              return d >= fromDate && d <= toDate;
            })
          : allSubs;

      const activeSub = allSubs.find((s) => s.status === "active");
      const latestSub = activeSub ?? allSubs[0];

      const subIds = new Set(allSubs.map((s) => s.id));
      const allQuotas = db.quotas.filter((qt) => subIds.has(qt.subscriptionId));
      const totalAllowed = allQuotas.reduce((acc, qt) => acc + qt.allowedCount, 0);
      const totalUsed = allQuotas.reduce((acc, qt) => acc + qt.usedCount, 0);
      const totalRemainingMeals = Math.max(0, totalAllowed - totalUsed);

      const totalAmount = allSubs.reduce((acc, s) => acc + (s.totalAmount || 0), 0);
      const totalPaid = allSubs.reduce((acc, s) => acc + (s.paidAmount || 0), 0);
      const totalRemainingAmount = Math.max(0, totalAmount - totalPaid);

      let daysUntilExpiry: number | null = null;
      if (latestSub?.endDate) {
        const endMs = new Date(`${latestSub.endDate}T00:00:00`).getTime();
        if (!Number.isNaN(endMs) && !Number.isNaN(todayMs)) {
          daysUntilExpiry = Math.round((endMs - todayMs) / 86400000);
        }
      }

      const isExpired =
        !activeSub || (daysUntilExpiry !== null && daysUntilExpiry < 0);

      return {
        customer: c,
        subsCount: allSubs.length,
        subsInRangeCount: subsInRange.length,
        activeSub,
        latestSub,
        totalAllowed,
        totalUsed,
        totalRemainingMeals,
        totalAmount,
        totalPaid,
        totalRemainingAmount,
        daysUntilExpiry,
        isExpired,
      };
    });

    const filtered = mapped.filter((item) => {
      if (q) {
        const hit =
          item.customer.fullName.toLowerCase().includes(q) ||
          item.customer.phone.toLowerCase().includes(q) ||
          item.customer.nationalId.toLowerCase().includes(q);
        if (!hit) return false;
      }

      if (tab === "by_date") {
        const custDay = item.customer.createdAt.slice(0, 10);
        return item.subsInRangeCount > 0 || (custDay >= fromDate && custDay <= toDate);
      }

      if (tab === "by_expiry") {
        if (expiryFilter === "expired") return item.isExpired;
        if (expiryFilter === "active") return !item.isExpired;
        if (expiryFilter === "expiring_3")
          return !item.isExpired && item.daysUntilExpiry !== null && item.daysUntilExpiry <= 3;
        if (expiryFilter === "expiring_7")
          return !item.isExpired && item.daysUntilExpiry !== null && item.daysUntilExpiry <= 7;
      }

      return true;
    });

    if (tab === "top_subscribers") {
      return [...filtered].sort(
        (a, b) =>
          b.subsCount - a.subsCount ||
          b.totalPaid - a.totalPaid ||
          b.totalAllowed - a.totalAllowed
      );
    }

    if (tab === "by_expiry") {
      return [...filtered].sort((a, b) => {
        const da = a.latestSub?.endDate ?? "9999-12-31";
        const dbDate = b.latestSub?.endDate ?? "9999-12-31";
        return da.localeCompare(dbDate);
      });
    }

    return filtered;
  }, [db.customers, db.subscriptions, db.quotas, query, tab, fromDate, toDate, expiryFilter, todayIso]);

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, r) => ({
        customers: acc.customers + 1,
        subs: acc.subs + r.subsCount,
        paid: acc.paid + r.totalPaid,
        remainingAmount: acc.remainingAmount + r.totalRemainingAmount,
        remainingMeals: acc.remainingMeals + r.totalRemainingMeals,
      }),
      { customers: 0, subs: 0, paid: 0, remainingAmount: 0, remainingMeals: 0 }
    );
  }, [rows]);

  const handleExportCsv = () => {
    const headers = [
      "العميل",
      "الجوال",
      "الهوية",
      "عدد الاشتراكات",
      "آخر باقة",
      "تاريخ البداية",
      "تاريخ الانتهاء",
      "الوجبات المسموحة",
      "المستهلكة",
      "المتبقية",
      "إجمالي المدفوع",
      "المتبقي المالي",
    ];
    const csvRows = rows.map((r) => [
      r.customer.fullName,
      r.customer.phone,
      r.customer.nationalId,
      String(r.subsCount),
      r.latestSub?.packageName ?? "—",
      r.latestSub?.startDate ?? "—",
      r.latestSub?.endDate ?? "—",
      String(r.totalAllowed),
      String(r.totalUsed),
      String(r.totalRemainingMeals),
      r.totalPaid.toFixed(2),
      r.totalRemainingAmount.toFixed(2),
    ]);
    const csv = [headers, ...csvRows]
      .map((line) => line.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rajeem-customers-report-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!hydrated) {
    return (
      <AdminShell title="تقارير العملاء التفصيلية">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
          جاري تحميل التقارير...
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="تقارير العملاء التفصيلية"
      subtitle="تقارير شاملة حسب التاريخ، انتهاء الاشتراك، والعملاء الأكثر اشتراكاً وإنفاقاً"
      action={
        <div className="flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-bold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            تصدير Excel (CSV)
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-10 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            طباعة التقرير
          </button>
        </div>
      }
    >
      {/* Print Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={db.themeSettings.logoUrl || "/logo.jpg"}
            alt={db.businessProfile.sellerName}
            className="w-12 h-12 rounded-xl object-cover border border-amber-300/70 bg-black shrink-0"
          />
          <div>
            <div className="font-extrabold text-slate-900 text-sm">
              {db.businessProfile.sellerName}
            </div>
            <div className="text-xs text-slate-500">
              {tab === "by_date"
                ? `تقرير العملاء حسب التاريخ (${fromDate} إلى ${toDate})`
                : tab === "by_expiry"
                ? "تقرير العملاء حسب انتهاء الاشتراك"
                : "تقرير العملاء الأكثر اشتراكاً وإنفاقاً"}
            </div>
          </div>
        </div>
        <div className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
          تاريخ التقرير: {todayIso}
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-5 space-y-4 print:hidden">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab("by_date")}
            className={`min-h-10 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === "by_date"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Calendar className="w-4 h-4" />
            حسب التاريخ
          </button>
          <button
            type="button"
            onClick={() => setTab("by_expiry")}
            className={`min-h-10 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === "by_expiry"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Clock className="w-4 h-4" />
            حسب انتهاء الاشتراك
          </button>
          <button
            type="button"
            onClick={() => setTab("top_subscribers")}
            className={`min-h-10 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              tab === "top_subscribers"
                ? "bg-emerald-600 text-white shadow-xs"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <Award className="w-4 h-4" />
            الأكثر اشتراكاً وإنفاقاً
          </button>
        </div>

        <div className="grid sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="بحث بالاسم أو الجوال أو الهوية..."
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {tab === "by_date" && (
            <>
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="rep-from" className="font-bold text-slate-600 shrink-0">
                  من:
                </label>
                <input
                  id="rep-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="rep-to" className="font-bold text-slate-600 shrink-0">
                  إلى:
                </label>
                <input
                  id="rep-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                />
              </div>
            </>
          )}

          {tab === "by_expiry" && (
            <div className="sm:col-span-2 flex flex-wrap gap-1.5">
              {[
                { id: "all", label: "الكل" },
                { id: "expiring_3", label: "ينتهي خلال 3 أيام" },
                { id: "expiring_7", label: "ينتهي خلال 7 أيام" },
                { id: "expired", label: "منتهي" },
                { id: "active", label: "نشط" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setExpiryFilter(f.id as ExpiryFilter)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                    expiryFilter === f.id
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500 font-semibold">عدد العملاء</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">{summary.customers}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500 font-semibold">إجمالي الاشتراكات</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{summary.subs}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500 font-semibold">الوجبات المتبقية</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            {summary.remainingMeals}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500 font-semibold">إجمالي المحصل</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">
            {summary.paid.toFixed(2)} <span className="text-[11px]">ر.س</span>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-[11px] text-slate-500 font-semibold">المتبقي غير المحصل</div>
          <div className="text-xl font-extrabold text-rose-600 mt-1">
            {summary.remainingAmount.toFixed(2)} <span className="text-[11px]">ر.س</span>
          </div>
        </div>
      </div>

      {/* Detailed Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2 font-bold text-slate-900 text-sm">
          <BarChart3 className="w-4 h-4 text-emerald-600" />
          <span>جدول تفاصيل العملاء ({rows.length})</span>
        </div>

        {rows.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            لا توجد بيانات مطابقة لمعايير البحث المختارة.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">#</th>
                  <th className="py-3 px-4 font-bold">العميل</th>
                  <th className="py-3 px-4 font-bold">الجوال</th>
                  <th className="py-3 px-4 font-bold">الاشتراكات</th>
                  <th className="py-3 px-4 font-bold">الباقة الحالية / الأخيرة</th>
                  <th className="py-3 px-4 font-bold">تاريخ البداية</th>
                  <th className="py-3 px-4 font-bold">تاريخ الانتهاء</th>
                  <th className="py-3 px-4 font-bold">الحالة</th>
                  <th className="py-3 px-4 font-bold">الوجبات (متبقي/كل)</th>
                  <th className="py-3 px-4 font-bold">المدفوع</th>
                  <th className="py-3 px-4 font-bold">المتبقي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr key={r.customer.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-bold text-slate-400">{idx + 1}</td>
                    <td className="py-3 px-4 font-extrabold text-slate-900">
                      <Link
                        href={`/admin/customers/${r.customer.id}`}
                        className="hover:text-emerald-700 hover:underline"
                      >
                        {r.customer.fullName}
                      </Link>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700">
                      {r.customer.phone || "—"}
                    </td>
                    <td className="py-3 px-4 font-extrabold text-emerald-700">{r.subsCount}</td>
                    <td className="py-3 px-4 text-slate-800 font-semibold">
                      {r.latestSub?.packageName ?? "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {r.latestSub?.startDate ?? "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 font-bold">
                      {r.latestSub?.endDate ?? "—"}
                    </td>
                    <td className="py-3 px-4">
                      {r.activeSub ? (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            r.daysUntilExpiry !== null && r.daysUntilExpiry <= 3
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {r.daysUntilExpiry !== null && r.daysUntilExpiry <= 3 ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <CheckCircle2 className="w-3 h-3" />
                          )}
                          نشط ({r.daysUntilExpiry ?? 0} يوم)
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800">
                          منتهي
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-800">
                      {r.totalRemainingMeals} / {r.totalAllowed}
                    </td>
                    <td className="py-3 px-4 font-bold text-emerald-700">
                      {r.totalPaid.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 font-bold text-rose-600">
                      {r.totalRemainingAmount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
