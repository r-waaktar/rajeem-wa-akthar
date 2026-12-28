"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  FileText,
  Receipt,
  Printer,
  AlertTriangle,
  CheckCircle2,
  PlusCircle,
  Settings,
  Scale,
  BookOpen,
  Landmark,
  Download,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { ReceiptVoucherModal, TaxInvoiceModal } from "@/components/TaxInvoiceModal";
import { PAYMENT_GATEWAY_LABELS } from "@/lib/payment-gateway";
import { useStore } from "@/lib/store";
import {
  PAYMENT_METHOD_LABELS,
  PaymentGatewayProvider,
  PaymentMethod,
  ReceiptVoucher,
  TaxInvoice,
} from "@/types/database";

type ReportPeriod = "daily" | "monthly" | "yearly" | "range" | "all";
type FinanceViewTab = "overview" | "accounting" | "vat";

export default function FinancePage() {
  const {
    db,
    permissions,
    recordSubscriptionPayment,
    updateBusinessProfile,
    updatePaymentGatewaySettings,
  } = useStore();

  const [viewTab, setViewTab] = useState<FinanceViewTab>("overview");
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [selectedDay, setSelectedDay] = useState("2026-12-07");
  const [selectedMonth, setSelectedMonth] = useState("2026-12");
  const [selectedYear, setSelectedYear] = useState("2026");
  const [dateFrom, setDateFrom] = useState("2026-12-01");
  const [dateTo, setDateTo] = useState("2026-12-31");

  useEffect(() => {
    queueMicrotask(() => {
      const now = new Date();
      const y = String(now.getFullYear());
      const m = `${y}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const d = now.toISOString().slice(0, 10);
      setSelectedDay(d);
      setSelectedMonth(m);
      setSelectedYear(y);
      setDateFrom(`${m}-01`);
      setDateTo(d);
    });
  }, []);

  const [activeInvoice, setActiveInvoice] = useState<TaxInvoice | null>(null);
  const [activeVoucher, setActiveVoucher] = useState<ReceiptVoucher | null>(null);

  // Collect partial payment modal state
  const [paySubId, setPaySubId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("mada");
  const [payNotes, setPayNotes] = useState("");

  // Business VAT settings & Payment Gateway settings
  const [bizForm, setBizForm] = useState(db.businessProfile);
  const [gwForm, setGwForm] = useState(db.paymentGateway);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const matchesPeriod = (isoDate: string) => {
    if (period === "all") return true;
    const day = isoDate.slice(0, 10);
    if (period === "daily") return day === selectedDay;
    if (period === "monthly") return day.startsWith(selectedMonth);
    if (period === "yearly") return day.startsWith(selectedYear);
    if (period === "range") {
      if (dateFrom && day < dateFrom) return false;
      if (dateTo && day > dateTo) return false;
      return true;
    }
    return true;
  };

  const filteredInvoices = useMemo(
    () => db.taxInvoices.filter((inv) => matchesPeriod(inv.issuedAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.taxInvoices, period, selectedDay, selectedMonth, selectedYear, dateFrom, dateTo]
  );

  const filteredVouchers = useMemo(
    () => db.receiptVouchers.filter((v) => matchesPeriod(v.issuedAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.receiptVouchers, period, selectedDay, selectedMonth, selectedYear, dateFrom, dateTo]
  );

  const filteredDirectSales = useMemo(
    () => db.directSales.filter((s) => matchesPeriod(s.createdAt)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [db.directSales, period, selectedDay, selectedMonth, selectedYear, dateFrom, dateTo]
  );

  const stats = useMemo(() => {
    const totalSales = filteredInvoices.reduce((acc, i) => acc + i.totalAmount, 0);
    const subscriptionSales = filteredInvoices
      .filter((i) => !i.saleType || i.saleType === "subscription")
      .reduce((acc, i) => acc + i.totalAmount, 0);
    const directSalesTotal = filteredInvoices
      .filter((i) => i.saleType === "direct")
      .reduce((acc, i) => acc + i.totalAmount, 0);
    const staffFreeMealsCount = filteredDirectSales
      .filter((s) => s.saleKind === "staff_free")
      .reduce((acc, s) => acc + s.items.reduce((q, it) => q + it.quantity, 0), 0);

    const totalVat = filteredInvoices.reduce((acc, i) => acc + i.vatAmount, 0);
    const collected = filteredVouchers.reduce((acc, v) => acc + v.amount, 0);
    const remaining = filteredInvoices.reduce((acc, i) => acc + i.remainingAmount, 0);

    const byMethod: Record<PaymentMethod, number> = { cash: 0, mada: 0, transfer: 0 };
    for (const v of filteredVouchers) {
      byMethod[v.paymentMethod] = (byMethod[v.paymentMethod] ?? 0) + v.amount;
    }

    return {
      totalSales,
      subscriptionSales,
      directSalesTotal,
      staffFreeMealsCount,
      totalVat,
      collected,
      remaining,
      byMethod,
    };
  }, [filteredInvoices, filteredVouchers, filteredDirectSales]);

  const accounting = useMemo(() => {
    const subSubtotal = filteredInvoices
      .filter((i) => !i.saleType || i.saleType === "subscription")
      .reduce((acc, i) => acc + i.subtotal, 0);
    const directSubtotal = filteredInvoices
      .filter((i) => i.saleType === "direct")
      .reduce((acc, i) => acc + i.subtotal, 0);
    const totalSubtotal = Number((subSubtotal + directSubtotal).toFixed(2));
    const totalVat = Number(stats.totalVat.toFixed(2));
    const totalDiscounts = Number(
      filteredInvoices.reduce((acc, i) => acc + (i.discountAmount ?? 0), 0).toFixed(2)
    );

    const cashCollected = Number(stats.byMethod.cash.toFixed(2));
    const bankCollected = Number((stats.byMethod.mada + stats.byMethod.transfer).toFixed(2));

    const periodDeliveryOrders = (db.deliveryOrders ?? []).filter(
      (o) => o.deliveryType === "external" && matchesPeriod(o.createdAt)
    );
    const periodSettlements = (db.driverSettlements ?? []).filter((s) =>
      matchesPeriod(s.paidAt)
    );
    const externalDeliveryExpense = Number(
      periodDeliveryOrders.reduce((acc, o) => acc + (o.externalDriverFee ?? 0), 0).toFixed(2)
    );
    const settledCash = Number(
      periodSettlements
        .filter((s) => s.paymentMethod === "cash")
        .reduce((acc, s) => acc + s.totalAmount, 0)
        .toFixed(2)
    );
    const settledBank = Number(
      periodSettlements
        .filter((s) => s.paymentMethod !== "cash")
        .reduce((acc, s) => acc + s.totalAmount, 0)
        .toFixed(2)
    );
    const externalDeliverySettled = Number((settledCash + settledBank).toFixed(2));
    const netDriverDiff = Number((externalDeliveryExpense - externalDeliverySettled).toFixed(2));
    const driverPayableCredit = netDriverDiff > 0 ? netDriverDiff : 0;
    const driverPrepaidDebit = netDriverDiff < 0 ? Math.abs(netDriverDiff) : 0;

    const netCash = Number((cashCollected - settledCash).toFixed(2));
    const cashDebit = netCash >= 0 ? netCash : 0;
    const cashCredit = netCash < 0 ? Math.abs(netCash) : 0;

    const netBank = Number((bankCollected - settledBank).toFixed(2));
    const bankDebit = netBank >= 0 ? netBank : 0;
    const bankCredit = netBank < 0 ? Math.abs(netBank) : 0;

    const netReceivableDiff = Number((stats.totalSales - stats.collected).toFixed(2));
    const receivablesDebit = netReceivableDiff > 0 ? netReceivableDiff : 0;
    const priorCollectionsCredit = netReceivableDiff < 0 ? Math.abs(netReceivableDiff) : 0;

    const trialRows = [
      { code: "1101", name: "الصندوق (النقدية بالفرع)", category: "أصول متداولة", debit: cashDebit, credit: cashCredit },
      { code: "1102", name: "البنك وحسابات مدى والتحويلات", category: "أصول متداولة", debit: bankDebit, credit: bankCredit },
      { code: "1103", name: "الذمم المدينة (عملاء الاشتراكات)", category: "أصول متداولة", debit: receivablesDebit, credit: priorCollectionsCredit },
      ...(driverPrepaidDebit > 0
        ? [{ code: "1104", name: "دفعات مقدمة لموصلين خارجيين", category: "أصول متداولة", debit: driverPrepaidDebit, credit: 0 }]
        : []),
      { code: "4103", name: "خصومات ترويجية وكوبونات مسموحة", category: "مصروفات / خصومات", debit: totalDiscounts, credit: 0 },
      { code: "5101", name: "مصروفات التوصيل الخارجي (أجور المناديب)", category: "مصروفات تشغيلية", debit: externalDeliveryExpense, credit: 0 },
      { code: "4101", name: "إيرادات مبيعات الاشتراكات (صافي قبل الضريبة)", category: "إيرادات", debit: 0, credit: Number((subSubtotal + totalDiscounts).toFixed(2)) },
      { code: "4102", name: "إيرادات المبيعات المباشرة — الكاشير (قبل الضريبة)", category: "إيرادات", debit: 0, credit: Number(directSubtotal.toFixed(2)) },
      { code: "2101", name: "ضريبة القيمة المضافة المستحقة (مخرجات 15%)", category: "التزامات متداولة", debit: 0, credit: totalVat },
      { code: "2102", name: "مستحقات موصلين خارجيين (غير مسددة)", category: "التزامات متداولة", debit: 0, credit: driverPayableCredit },
    ];

    const totalDebit = Number(trialRows.reduce((a, r) => a + r.debit, 0).toFixed(2));
    const totalCredit = Number(trialRows.reduce((a, r) => a + r.credit, 0).toFixed(2));

    const totalAssets = Number((cashDebit + bankDebit + receivablesDebit + driverPrepaidDebit).toFixed(2));
    const totalLiabilities = Number((totalVat + priorCollectionsCredit + driverPayableCredit + cashCredit + bankCredit).toFixed(2));
    const netEquity = Number((totalAssets - totalLiabilities).toFixed(2));
    const netOperatingProfit = Number((totalSubtotal - externalDeliveryExpense).toFixed(2));

    return {
      subSubtotal: Number(subSubtotal.toFixed(2)),
      directSubtotal: Number(directSubtotal.toFixed(2)),
      totalSubtotal,
      totalVat,
      totalDiscounts,
      externalDeliveryExpense,
      externalDeliverySettled,
      driverPayableCredit,
      netOperatingProfit,
      cashDebit,
      bankDebit,
      receivablesDebit,
      totalAssets,
      totalLiabilities,
      netEquity,
      trialRows,
      totalDebit,
      totalCredit,
      isBalanced: Math.abs(totalDebit - totalCredit) < 0.05,
    };
  }, [filteredInvoices, stats, db.deliveryOrders, db.driverSettlements, period, selectedDay, selectedMonth, selectedYear, dateFrom, dateTo]);

  if (!permissions.manageFinance) {
    return (
      <AdminShell title="المالية والفواتير الضريبية">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              الإدارة المالية والفواتير متاحة لـ <strong>مدير النظام</strong> أو{" "}
              <strong>موظف الاشتراكات</strong> فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const handleCollectPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paySubId) return;
    const res = recordSubscriptionPayment(paySubId, {
      amount: Number(payAmount),
      paymentMethod: payMethod,
      notes: payNotes,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error ?? "تعذر تسجيل السداد." });
      return;
    }
    setPaySubId(null);
    setPayAmount(0);
    setPayNotes("");
    setFeedback({
      type: "ok",
      text: `تم تسجيل السداد وإصدار سند القبض #${res.data?.voucherNumber} بنجاح.`,
    });
  };

  return (
    <AdminShell
      title="المالية والفواتير الضريبية والتقارير"
      subtitle="متابعة المبيعات اليومية والشهرية والسنوية، تحصيل الدفعات الجزئية، الفواتير الضريبية (ZATCA QR)، وسندات القبض"
      action={
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl print:hidden"
        >
          <Printer className="w-4 h-4" />
          طباعة التقرير المالي
        </button>
      }
    >
      {db.businessProfile.vatNumber === "310123456700003" && (
        <div className="mb-5 px-4 py-3 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 text-xs font-bold flex items-start gap-2 print:hidden">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            تنبيه: الرقم الضريبي المستخدم حالياً هو رقم تجريبي افتراضي (310123456700003). يرجى
            تحديثه بالرقم الضريبي الرسمي للمنشأة (15 رقماً) من قسم إعدادات المنشأة أسفل الصفحة قبل
            إصدار فواتير رسمية.
          </span>
        </div>
      )}

      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border text-sm font-bold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {/* Finance Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-5 print:hidden">
        <button
          type="button"
          onClick={() => setViewTab("overview")}
          className={`min-h-10 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            viewTab === "overview"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Wallet className="w-4 h-4" />
          الملخص والفواتير والسندات
        </button>
        <button
          type="button"
          onClick={() => setViewTab("accounting")}
          className={`min-h-10 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            viewTab === "accounting"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Scale className="w-4 h-4" />
          القائمة المحاسبية (ميزان المراجعة والقوائم المالية)
        </button>
        <button
          type="button"
          onClick={() => setViewTab("vat")}
          className={`min-h-10 px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
            viewTab === "vat"
              ? "bg-emerald-600 text-white shadow-xs"
              : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Landmark className="w-4 h-4" />
          تقرير ضريبة القيمة المضافة (VAT)
        </button>
      </div>

      {/* Period Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
          {[
            { id: "daily", label: "تقرير يومي" },
            { id: "monthly", label: "تقرير شهري" },
            { id: "yearly", label: "تقرير سنوي" },
            { id: "range", label: "بين تاريخين" },
            { id: "all", label: "كل الفترات" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPeriod(tab.id as ReportPeriod)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                period === tab.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {period === "daily" && (
            <input
              type="date"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 font-bold"
            />
          )}
          {period === "monthly" && (
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 font-bold"
            />
          )}
          {period === "yearly" && (
            <input
              type="number"
              min={2020}
              max={2035}
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-28 px-3 py-2 rounded-xl border border-slate-200 font-bold text-center"
            />
          )}
          {period === "range" && (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-slate-600 font-bold">من:</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 font-bold"
              />
              <label className="text-slate-600 font-bold">إلى:</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 font-bold"
              />
            </div>
          )}
        </div>
      </div>

      {/* Report Header with Live Store Logo (Visible on Screen & Print) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src={db.themeSettings.logoUrl || "/logo.jpg"}
            alt={db.businessProfile.sellerName}
            className="w-14 h-14 rounded-xl object-cover border border-amber-300/70 bg-black shrink-0"
          />
          <div>
            <div className="font-extrabold text-slate-900 text-base">
              {db.businessProfile.sellerName}
            </div>
            <div className="text-xs text-slate-500">
              التقرير المالي • الرقم الضريبي: {db.businessProfile.vatNumber}
            </div>
          </div>
        </div>
        <div className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
          {period === "daily"
            ? `التقرير اليومي: ${selectedDay}`
            : period === "monthly"
            ? `التقرير الشهري: ${selectedMonth}`
            : period === "yearly"
            ? `التقرير السنوي: ${selectedYear}`
            : "التقرير الشامل (كل الفترات)"}
        </div>
      </div>

      {viewTab === "accounting" && (
        <div className="space-y-6 mb-6">
          {/* Trial Balance */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                <Scale className="w-4 h-4 text-emerald-600" />
                ميزان المراجعة (مربوط تكاملياً بفواتير وسندات النظام)
              </div>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full ${
                  accounting.isBalanced
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {accounting.isBalanced ? "الميزان متوازن 100%" : "فارق تقريب طفيف"}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4 font-bold">رقم الحساب</th>
                    <th className="py-2.5 px-4 font-bold">اسم الحساب</th>
                    <th className="py-2.5 px-4 font-bold">التصنيف</th>
                    <th className="py-2.5 px-4 font-bold">مدين (ر.س)</th>
                    <th className="py-2.5 px-4 font-bold">دائن (ر.س)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {accounting.trialRows.map((row) => (
                    <tr key={row.code} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono font-bold text-slate-500">
                        {row.code}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{row.name}</td>
                      <td className="py-2.5 px-4 text-slate-600">{row.category}</td>
                      <td className="py-2.5 px-4 font-bold text-emerald-700">
                        {row.debit > 0 ? row.debit.toFixed(2) : "—"}
                      </td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">
                        {row.credit > 0 ? row.credit.toFixed(2) : "—"}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-100 font-extrabold text-slate-900">
                    <td className="py-3 px-4" colSpan={3}>
                      الإجمالي
                    </td>
                    <td className="py-3 px-4 text-emerald-800">
                      {accounting.totalDebit.toFixed(2)} ر.س
                    </td>
                    <td className="py-3 px-4 text-slate-900">
                      {accounting.totalCredit.toFixed(2)} ر.س
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Financial Statements: Income Statement & Balance Sheet */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm border-b border-slate-100 pb-2.5">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                قائمة الدخل (الأرباح والخسائر — صافي بدون الضريبة)
              </h2>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">إيرادات الاشتراكات (قبل الخصم والضريبة):</span>
                  <strong className="text-slate-900">
                    {(accounting.subSubtotal + accounting.totalDiscounts).toFixed(2)} ر.س
                  </strong>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-600">إيرادات المبيعات المباشرة (الكاشير):</span>
                  <strong className="text-slate-900">
                    {accounting.directSubtotal.toFixed(2)} ر.س
                  </strong>
                </div>
                <div className="flex justify-between py-1 text-rose-700">
                  <span>(-) خصومات ترويجية وكوبونات مسموحة:</span>
                  <strong>-{accounting.totalDiscounts.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between py-1 text-amber-800">
                  <span>(-) مصروفات التوصيل الخارجي:</span>
                  <strong>-{accounting.externalDeliveryExpense.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between py-2 border-t border-slate-200 text-sm font-extrabold text-emerald-800">
                  <span>صافي الربح التشغيلي (قبل الضريبة):</span>
                  <span>{accounting.netOperatingProfit.toFixed(2)} ر.س</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm border-b border-slate-100 pb-2.5">
                <Landmark className="w-4 h-4 text-emerald-600" />
                قائمة المركز المالي (الأصول والالتزامات)
              </h2>
              <div className="space-y-2 text-xs">
                <div className="font-bold text-slate-700">الأصول المتداولة:</div>
                <div className="flex justify-between pr-3">
                  <span className="text-slate-600">الصندوق (النقدية):</span>
                  <strong>{accounting.cashDebit.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between pr-3">
                  <span className="text-slate-600">البنك / مدى والتحويلات:</span>
                  <strong>{accounting.bankDebit.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between pr-3">
                  <span className="text-slate-600">الذمم المدينة (العملاء):</span>
                  <strong>{accounting.receivablesDebit.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between py-1.5 border-t border-slate-100 font-extrabold text-slate-900">
                  <span>إجمالي الأصول:</span>
                  <span>{accounting.totalAssets.toFixed(2)} ر.س</span>
                </div>

                <div className="font-bold text-slate-700 pt-2">الالتزامات وحقوق النشاط:</div>
                <div className="flex justify-between pr-3 text-rose-700">
                  <span>ضريبة القيمة المضافة المستحقة (ZATCA):</span>
                  <strong>{accounting.totalVat.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between pr-3 text-amber-800">
                  <span>مستحقات موصلين خارجيين (غير مسددة):</span>
                  <strong>{accounting.driverPayableCredit.toFixed(2)} ر.س</strong>
                </div>
                <div className="flex justify-between py-1.5 border-t border-slate-100 font-extrabold text-emerald-800">
                  <span>صافي حقوق النشاط بعد الالتزامات:</span>
                  <span>{accounting.netEquity.toFixed(2)} ر.س</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {viewTab === "vat" && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Landmark className="w-5 h-5 text-emerald-600" />
                تقرير إقرار ضريبة القيمة المضافة (15%) — ZATCA
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {period === "range"
                  ? `ملخص المبيعات والضريبة المستحقة للفترة من ${dateFrom || "..."} إلى ${dateTo || "..."}`
                  : period === "daily"
                  ? `ملخص المبيعات والضريبة ليوم ${selectedDay}`
                  : period === "monthly"
                  ? `ملخص المبيعات والضريبة لشهر ${selectedMonth}`
                  : period === "yearly"
                  ? `ملخص المبيعات والضريبة لسنة ${selectedYear}`
                  : "ملخص المبيعات والضريبة لكل الفترات"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {period !== "range" && (
                <button
                  type="button"
                  onClick={() => setPeriod("range")}
                  className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold"
                >
                  تحديد فترة بين تاريخين
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const header = [
                    "رقم الفاتورة",
                    "التاريخ",
                    "العميل",
                    "النوع",
                    "المبلغ قبل الضريبة",
                    "الضريبة 15%",
                    "الإجمالي شامل الضريبة",
                  ];
                  const rows = filteredInvoices.map((inv) => [
                    inv.invoiceNumber,
                    inv.issuedAt.slice(0, 10),
                    inv.customerName,
                    inv.saleType === "direct" ? "بيع مباشر" : "اشتراك",
                    inv.subtotal.toFixed(2),
                    inv.vatAmount.toFixed(2),
                    inv.totalAmount.toFixed(2),
                  ]);
                  const csv =
                    "\uFEFF" +
                    [header, ...rows]
                      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
                      .join("\n");
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `vat-report-${period === "range" ? `${dateFrom}_to_${dateTo}` : period}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                تصدير CSV
              </button>
              <div className="text-xs font-mono font-bold bg-slate-100 px-3 py-1.5 rounded-lg text-slate-800">
                الرقم الضريبي: {db.businessProfile.vatNumber}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-50 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-bold">البند الضريبي</th>
                  <th className="py-3 px-4 font-bold">المبلغ الخاضع (قبل الضريبة)</th>
                  <th className="py-3 px-4 font-bold">ضريبة القيمة المضافة (15%)</th>
                  <th className="py-3 px-4 font-bold">الإجمالي شامل الضريبة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    مبيعات الاشتراكات الخاضعة للنسبة الأساسية (15%)
                  </td>
                  <td className="py-3 px-4 font-bold">{accounting.subSubtotal.toFixed(2)} ر.س</td>
                  <td className="py-3 px-4 font-bold text-emerald-700">
                    {(stats.subscriptionSales - accounting.subSubtotal).toFixed(2)} ر.س
                  </td>
                  <td className="py-3 px-4 font-bold">{stats.subscriptionSales.toFixed(2)} ر.س</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-slate-900">
                    المبيعات المباشرة — الكاشير (15%)
                  </td>
                  <td className="py-3 px-4 font-bold">{accounting.directSubtotal.toFixed(2)} ر.س</td>
                  <td className="py-3 px-4 font-bold text-emerald-700">
                    {(stats.directSalesTotal - accounting.directSubtotal).toFixed(2)} ر.س
                  </td>
                  <td className="py-3 px-4 font-bold">{stats.directSalesTotal.toFixed(2)} ر.س</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-bold text-slate-700">
                    صرف وجبات الموظفين المجانية ({stats.staffFreeMealsCount} وجبة)
                  </td>
                  <td className="py-3 px-4">0.00 ر.س</td>
                  <td className="py-3 px-4">0.00 ر.س</td>
                  <td className="py-3 px-4">0.00 ر.س</td>
                </tr>
                <tr className="bg-emerald-50 font-extrabold text-emerald-950 text-sm">
                  <td className="py-3.5 px-4">إجمالي ضريبة القيمة المضافة المستحقة للسداد</td>
                  <td className="py-3.5 px-4">{accounting.totalSubtotal.toFixed(2)} ر.س</td>
                  <td className="py-3.5 px-4 text-emerald-800">{accounting.totalVat.toFixed(2)} ر.س</td>
                  <td className="py-3.5 px-4">{stats.totalSales.toFixed(2)} ر.س</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="pt-2">
            <h3 className="text-xs font-extrabold text-slate-800 mb-2">
              تفصيل الفواتير الضريبية خلال الفترة ({filteredInvoices.length} فاتورة)
            </h3>
            {filteredInvoices.length === 0 ? (
              <div className="text-xs text-slate-500 py-4 text-center bg-slate-50 rounded-xl border border-slate-100">
                لا توجد فواتير ضريبية في هذه الفترة.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-80 border border-slate-100 rounded-xl">
                <table className="w-full text-xs text-right">
                  <thead className="bg-slate-50 text-slate-600 sticky top-0">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">رقم الفاتورة</th>
                      <th className="py-2.5 px-3 font-bold">التاريخ</th>
                      <th className="py-2.5 px-3 font-bold">العميل</th>
                      <th className="py-2.5 px-3 font-bold">النوع</th>
                      <th className="py-2.5 px-3 font-bold">قبل الضريبة</th>
                      <th className="py-2.5 px-3 font-bold">الضريبة 15%</th>
                      <th className="py-2.5 px-3 font-bold">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="py-2 px-3 font-mono font-bold text-slate-800">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-2 px-3 text-slate-600">{inv.issuedAt.slice(0, 10)}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">
                          {inv.customerName}
                        </td>
                        <td className="py-2 px-3 text-slate-600">
                          {inv.saleType === "direct" ? "بيع مباشر" : "اشتراك"}
                        </td>
                        <td className="py-2 px-3">{inv.subtotal.toFixed(2)} ر.س</td>
                        <td className="py-2 px-3 font-bold text-emerald-700">
                          {inv.vatAmount.toFixed(2)} ر.س
                        </td>
                        <td className="py-2 px-3 font-bold text-slate-900">
                          {inv.totalAmount.toFixed(2)} ر.س
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-600" />
            إجمالي المبيعات الكلي
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {stats.totalSales.toFixed(2)} <span className="text-xs">ر.س</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-emerald-600" />
            المبالغ المحصلة فعلياً
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {stats.collected.toFixed(2)} <span className="text-xs">ر.س</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">المتبقي (الآجل / الجزئي)</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">
            {stats.remaining.toFixed(2)} <span className="text-xs">ر.س</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">ضريبة القيمة المضافة (15%)</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {stats.totalVat.toFixed(2)} <span className="text-xs">ر.س</span>
          </div>
        </div>
      </div>

      {/* Sales Breakdown: Subscriptions vs Direct Sales vs Staff Free Meals */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4 grid sm:grid-cols-3 gap-4 text-xs">
        <div className="bg-emerald-50/70 border border-emerald-100 rounded-xl p-3 flex items-center justify-between">
          <span className="font-bold text-emerald-900">مبيعات الاشتراكات</span>
          <strong className="text-sm text-emerald-800">
            {stats.subscriptionSales.toFixed(2)} ر.س
          </strong>
        </div>
        <div className="bg-teal-50/70 border border-teal-100 rounded-xl p-3 flex items-center justify-between">
          <span className="font-bold text-teal-900">المبيعات المباشرة (الكاشير)</span>
          <strong className="text-sm text-teal-800">
            {stats.directSalesTotal.toFixed(2)} ر.س
          </strong>
        </div>
        <div className="bg-amber-50/70 border border-amber-100 rounded-xl p-3 flex items-center justify-between">
          <span className="font-bold text-amber-900">الوجبات المجانية للموظفين</span>
          <strong className="text-sm text-amber-800">
            {stats.staffFreeMealsCount} وجبة
          </strong>
        </div>
      </div>

      {/* Payment Methods Breakdown */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 grid sm:grid-cols-3 gap-4 text-xs">
        {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((method) => (
          <div
            key={method}
            className="bg-slate-50 rounded-xl p-3 flex items-center justify-between"
          >
            <span className="font-bold text-slate-700">
              {PAYMENT_METHOD_LABELS[method]}
            </span>
            <strong className="text-sm text-slate-900">
              {stats.byMethod[method].toFixed(2)} ر.س
            </strong>
          </div>
        ))}
      </div>

      {/* Partial Payment Collection Modal/Card */}
      {paySubId && (
        <form
          onSubmit={handleCollectPayment}
          className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-5 mb-6 space-y-3"
        >
          <div className="font-extrabold text-emerald-950 text-sm">
            تحصيل دفعة سداد وإصدار سند قبض
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                المبلغ المدفوع (ر.س)
              </label>
              <input
                type="number"
                min={1}
                step="0.01"
                value={payAmount}
                onChange={(e) => setPayAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                طريقة الدفع
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm font-bold"
              >
                <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                <option value="mada">{PAYMENT_METHOD_LABELS.mada}</option>
                <option value="transfer">{PAYMENT_METHOD_LABELS.transfer}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ملاحظة السند
              </label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                placeholder="سداد المتبقي من الاشتراك..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
            >
              تأكيد التحصيل وإصدار سند قبض
            </button>
            <button
              type="button"
              onClick={() => setPaySubId(null)}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Tax Invoices Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
        <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
          <FileText className="w-5 h-5 text-emerald-600" />
          الفواتير الضريبية المبسطة ({filteredInvoices.length})
        </h2>

        {filteredInvoices.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد فواتير في الفترة المحددة.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredInvoices.map((inv) => (
              <div
                key={inv.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm text-slate-900">
                      #{inv.invoiceNumber} — {inv.customerName}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        inv.saleType === "direct"
                          ? "bg-teal-100 text-teal-800"
                          : inv.saleType === "staff_free"
                          ? "bg-purple-100 text-purple-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {inv.saleType === "direct"
                        ? "مبيعات مباشرة"
                        : inv.saleType === "staff_free"
                        ? "وجبة موظفين مجانية"
                        : "اشتراك"}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        inv.paymentStatus === "paid"
                          ? "bg-emerald-100 text-emerald-800"
                          : inv.paymentStatus === "partial"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                      }`}
                    >
                      {inv.paymentStatus === "paid"
                        ? "مسددة بالكامل"
                        : inv.paymentStatus === "partial"
                        ? `سداد جزئي (متبقي ${inv.remainingAmount} ر.س)`
                        : "غير مسددة"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    {inv.packageName} • الإجمالي: <strong>{inv.totalAmount} ر.س</strong> •
                    المدفوع: <strong className="text-emerald-700">{inv.paidAmount} ر.س</strong> •{" "}
                    {new Date(inv.issuedAt).toLocaleDateString("ar-SA")}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  {inv.remainingAmount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaySubId(inv.subscriptionId);
                        setPayAmount(inv.remainingAmount);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      تحصيل المتبقي
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveInvoice(inv)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    الفاتورة الضريبية + QR
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Receipt Vouchers Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6">
        <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
          <Receipt className="w-5 h-5 text-emerald-600" />
          سندات القبض ({filteredVouchers.length})
        </h2>

        {filteredVouchers.length === 0 ? (
          <p className="text-sm text-slate-500">لا توجد سندات قبض في الفترة المحددة.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredVouchers.map((rv) => (
              <div
                key={rv.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-sm text-slate-900">
                    #{rv.voucherNumber} — {rv.customerName} (
                    <span className="text-emerald-700">{rv.amount} ر.س</span>)
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {PAYMENT_METHOD_LABELS[rv.paymentMethod]} • {rv.notes} •{" "}
                    {new Date(rv.issuedAt).toLocaleString("ar-SA")}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVoucher(rv)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold print:hidden"
                >
                  عرض / طباعة السند
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ZATCA Business Profile Settings */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 print:hidden">
        <h2 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
          <Settings className="w-5 h-5 text-emerald-600" />
          بيانات المنشأة للفاتورة الضريبية (ZATCA)
        </h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              اسم المنشأة
            </label>
            <input
              type="text"
              value={bizForm.sellerName}
              onChange={(e) => setBizForm((b) => ({ ...b, sellerName: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              الرقم الضريبي (15 رقم)
            </label>
            <input
              type="text"
              value={bizForm.vatNumber}
              onChange={(e) => setBizForm((b) => ({ ...b, vatNumber: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">العنوان</label>
            <input
              type="text"
              value={bizForm.address}
              onChange={(e) => setBizForm((b) => ({ ...b, address: e.target.value }))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              const res = updateBusinessProfile(bizForm);
              if (!res.ok) setFeedback({ type: "err", text: res.error ?? "تعذر الحفظ" });
              else setFeedback({ type: "ok", text: "تم حفظ البيانات الضريبية للمنشأة." });
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            حفظ البيانات الضريبية
          </button>
        </div>
      </div>

      {/* Saudi Payment Gateway API Settings */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mt-6 print:hidden space-y-4">
        <div>
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-emerald-600" />
            إعدادات بوابة الدفع الإلكتروني السعودية (API)
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            اختر مزود الدفع المعتمد في السعودية وأدخل مفتاح الـ API عند تفعيل الوضع الحي (Live)؛
            يعمل النظام حالياً بوضع التجربة (Sandbox) لحين إدخال المفاتيح.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              شركة الدفع المعتمدة
            </label>
            <select
              value={gwForm.provider}
              onChange={(e) =>
                setGwForm((g) => ({
                  ...g,
                  provider: e.target.value as PaymentGatewayProvider,
                }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              {(Object.keys(PAYMENT_GATEWAY_LABELS) as PaymentGatewayProvider[]).map((prov) => (
                <option key={prov} value={prov}>
                  {PAYMENT_GATEWAY_LABELS[prov]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              وضع التشغيل
            </label>
            <select
              value={gwForm.mode}
              onChange={(e) =>
                setGwForm((g) => ({ ...g, mode: e.target.value as "sandbox" | "live" }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="sandbox">تجريبي (Sandbox)</option>
              <option value="live">فعلي (Live API)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Publishable API Key
            </label>
            <input
              type="text"
              value={gwForm.publishableKey}
              onChange={(e) =>
                setGwForm((g) => ({ ...g, publishableKey: e.target.value }))
              }
              placeholder="pk_live_..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Merchant ID (اختياري)
            </label>
            <input
              type="text"
              value={gwForm.merchantId}
              onChange={(e) =>
                setGwForm((g) => ({ ...g, merchantId: e.target.value }))
              }
              placeholder="معرف التاجر..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={gwForm.isEnabled}
              onChange={(e) => setGwForm((g) => ({ ...g, isEnabled: e.target.checked }))}
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            تفعيل الدفع الإلكتروني في بوابة العملاء
          </label>

          <button
            type="button"
            onClick={() => {
              updatePaymentGatewaySettings(gwForm);
              setFeedback({
                type: "ok",
                text: "تم حفظ إعدادات بوابة الدفع السعودية بنجاح.",
              });
            }}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
          >
            حفظ إعدادات بوابة الدفع
          </button>
        </div>
      </div>

      {activeInvoice && (
        <TaxInvoiceModal
          invoice={activeInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setActiveInvoice(null)}
        />
      )}

      {activeVoucher && (
        <ReceiptVoucherModal
          voucher={activeVoucher}
          sellerName={db.businessProfile.sellerName}
          onClose={() => setActiveVoucher(null)}
        />
      )}
    </AdminShell>
  );
}
