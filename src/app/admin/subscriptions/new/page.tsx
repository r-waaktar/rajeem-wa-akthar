"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  UserPlus,
  Search,
  Calendar,
  Utensils,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useStore } from "@/lib/store";
import { PAYMENT_METHOD_LABELS, PaymentMethod } from "@/types/database";

function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function calcRemainingDays(endDateStr: string, fromDateStr: string): number {
  const endMs = new Date(`${endDateStr}T00:00:00`).getTime();
  const fromMs = new Date(`${fromDateStr}T00:00:00`).getTime();
  if (Number.isNaN(endMs) || Number.isNaN(fromMs)) return 0;
  return Math.max(0, Math.round((endMs - fromMs) / 86400000));
}

export default function NewSubscriptionPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="إنشاء أو تجديد اشتراك">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
            جاري تحميل الصفحة...
          </div>
        </AdminShell>
      }
    >
      <NewSubscriptionContent />
    </Suspense>
  );
}

function NewSubscriptionContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get("customerId");
  const { db, permissions, createSubscription } = useStore();

  // Customer selection mode: existing lookup by nationalId/phone OR new customer
  const [lookupMode, setLookupMode] = useState<"nationalId" | "phone">("phone");
  const [lookupValue, setLookupValue] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(initialCustomerId);
  const [createNewCustomer, setCreateNewCustomer] = useState(false);
  const [extendExisting, setExtendExisting] = useState(true);

  const [newCustomer, setNewCustomer] = useState({
    fullName: "",
    nationalId: "",
    phone: "",
    notes: "",
    imageUrl: "",
  });

  const [packageName, setPackageName] = useState("اشتراك مخصص");
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [durationDays, setDurationDays] = useState(20);
  const [startDate, setStartDate] = useState("2026-12-05");
  const [endDate, setEndDate] = useState("2026-12-25");
  const [totalAmount, setTotalAmount] = useState(1150);
  const [paymentMode, setPaymentMode] = useState<"full" | "partial">("full");
  const [paidAmount, setPaidAmount] = useState(1150);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mada");
  const [selectedPromoId, setSelectedPromoId] = useState("");
  const [todayStr, setTodayStr] = useState("2026-12-07");

  useEffect(() => {
    queueMicrotask(() => {
      const todayIso = new Date().toISOString().slice(0, 10);
      setTodayStr(todayIso);
      setStartDate(todayIso);
      setEndDate(addDays(todayIso, 20));
    });
  }, []);

  // Meal quotas map: mealId -> { enabled, allowedCount, weightGrams }
  const [quotaMap, setQuotaMap] = useState<
    Record<string, { enabled: boolean; allowedCount: number; weightGrams: number }>
  >({});

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const matchedCustomer = useMemo(() => {
    const val = lookupValue.trim();
    if (!val) return null;
    return db.customers.find((c) =>
      lookupMode === "nationalId" ? c.nationalId === val : c.phone === val
    );
  }, [db.customers, lookupMode, lookupValue]);

  const activeCustomer = useMemo(() => {
    if (selectedCustomerId) {
      return db.customers.find((c) => c.id === selectedCustomerId) ?? null;
    }
    return matchedCustomer;
  }, [db.customers, selectedCustomerId, matchedCustomer]);

  const activeCustomerSub = useMemo(() => {
    if (!activeCustomer || createNewCustomer) return null;
    return (
      db.subscriptions.find(
        (s) => s.customerId === activeCustomer.id && s.status === "active"
      ) ?? null
    );
  }, [db.subscriptions, activeCustomer, createNewCustomer]);

  const remainingOldDays = useMemo(() => {
    if (!activeCustomerSub) return 0;
    return calcRemainingDays(activeCustomerSub.endDate, startDate);
  }, [activeCustomerSub, startDate]);

  const stackedTotalDays =
    activeCustomerSub && extendExisting
      ? remainingOldDays + Number(durationDays || 0)
      : Number(durationDays || 0);

  const stackedEndDate =
    activeCustomerSub && extendExisting && remainingOldDays > 0
      ? addDays(activeCustomerSub.endDate, Number(durationDays || 0))
      : endDate;

  const totalSelectedMeals = useMemo(() => {
    return Object.values(quotaMap).reduce(
      (sum, q) => (q.enabled && q.allowedCount > 0 ? sum + q.allowedCount : sum),
      0
    );
  }, [quotaMap]);

  if (!permissions.createSubscription) {
    return (
      <AdminShell title="إنشاء اشتراك جديد">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              إنشاء الاشتراكات متاح لـ <strong>مدير النظام</strong> أو{" "}
              <strong>موظف الاشتراكات</strong> فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const applyPackageTemplate = (pkgId: string) => {
    setSelectedPackageId(pkgId);
    if (!pkgId) return;
    const pkg = db.packages.find((p) => p.id === pkgId);
    if (!pkg) return;

    setPackageName(pkg.name);
    setDurationDays(pkg.durationDays);
    setEndDate(addDays(startDate, pkg.durationDays));
    setTotalAmount(pkg.price);
    if (paymentMode === "full") {
      setPaidAmount(pkg.price);
    }

    const nextMap: Record<
      string,
      { enabled: boolean; allowedCount: number; weightGrams: number }
    > = {};
    for (const q of pkg.defaultQuotas) {
      nextMap[q.mealId] = {
        enabled: true,
        allowedCount: q.allowedCount,
        weightGrams: q.weightGrams,
      };
    }
    setQuotaMap(nextMap);
  };

  const toggleMealQuota = (mealId: string, defaultWeight: number) => {
    setQuotaMap((prev) => {
      const existing = prev[mealId];
      if (existing?.enabled) {
        return { ...prev, [mealId]: { ...existing, enabled: false } };
      }
      return {
        ...prev,
        [mealId]: {
          enabled: true,
          allowedCount: existing?.allowedCount || 3,
          weightGrams: existing?.weightGrams || defaultWeight,
        },
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const quotas = Object.entries(quotaMap)
      .filter(([, q]) => q.enabled && q.allowedCount > 0)
      .map(([mealId, q]) => ({
        mealId,
        allowedCount: Number(q.allowedCount),
        weightGrams: Number(q.weightGrams),
      }));

    const selectedPromo = db.promotions.find((p) => p.id === selectedPromoId);
    const promoDiscount = selectedPromo
      ? Number(((totalAmount * selectedPromo.discountPercent) / 100).toFixed(2))
      : 0;
    const netTotal = Math.max(0, Number((totalAmount - promoDiscount).toFixed(2)));
    const effectivePaid = paymentMode === "full" ? netTotal : Number(paidAmount);

    const res = createSubscription({
      customerId: createNewCustomer ? undefined : activeCustomer?.id,
      newCustomer: createNewCustomer ? newCustomer : undefined,
      packageName,
      durationDays: Number(durationDays),
      startDate,
      endDate,
      totalAmount: Number(totalAmount),
      paidAmount: effectivePaid,
      paymentMethod,
      promotionId: selectedPromoId || undefined,
      extendExisting,
      quotas,
    });

    if (!res.ok) {
      setErrorMsg(res.error ?? "حدث خطأ أثناء إنشاء الاشتراك.");
      return;
    }

    const targetId = res.data?.customerId ?? activeCustomer?.id;
    router.push(targetId ? `/admin/customers/${targetId}` : "/admin");
  };

  return (
    <AdminShell
      title="إنشاء اشتراك جديد"
      subtitle="حدد العميل برقم الهوية أو رقم الجوال، ثم اضبط مدة الاشتراك وحصص الوجبات المسموحة"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
        {errorMsg && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-sm font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {errorMsg}
          </div>
        )}

        {/* Step 1: Identify Customer */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Search className="w-5 h-5 text-emerald-600" />
              1. تحديد العميل
            </h2>
            <button
              type="button"
              onClick={() => {
                setCreateNewCustomer((v) => !v);
                setSelectedCustomerId(null);
              }}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1.5 bg-emerald-50 px-3 py-1.5 rounded-lg"
            >
              <UserPlus className="w-4 h-4" />
              {createNewCustomer ? "البحث عن عميل مسجل" : "تسجيل عميل جديد"}
            </button>
          </div>

          {!createNewCustomer ? (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setLookupMode("phone")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    lookupMode === "phone"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  البحث برقم الجوال
                </button>
                <button
                  type="button"
                  onClick={() => setLookupMode("nationalId")}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    lookupMode === "nationalId"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-slate-700 border-slate-200"
                  }`}
                >
                  البحث برقم الهوية الوطنية
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={lookupValue}
                  onChange={(e) => {
                    setLookupValue(e.target.value);
                    setSelectedCustomerId(null);
                  }}
                  placeholder={
                    lookupMode === "phone"
                      ? "أدخل رقم الجوال (مثال: 0551234567)"
                      : "أدخل رقم الهوية الوطنية (مثال: 1098765432)"
                  }
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />

                <select
                  value={activeCustomer?.id ?? ""}
                  onChange={(e) => setSelectedCustomerId(e.target.value || null)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">— أو اختر عميلاً من القائمة —</option>
                  {db.customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} ({c.phone || c.nationalId})
                    </option>
                  ))}
                </select>
              </div>

              {activeCustomer ? (
                <div className="space-y-3">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2 text-emerald-900 font-bold">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      العميل المحدد: {activeCustomer.fullName}
                    </div>
                    <div className="text-xs text-emerald-800">
                      الهوية: {activeCustomer.nationalId || "—"} | الجوال: {activeCustomer.phone || "—"}
                    </div>
                  </div>

                  {activeCustomerSub && (
                    <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 space-y-2 text-xs text-teal-950">
                      <div className="font-extrabold text-sm text-teal-900 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          تجديد وتمديد اشتراك فعال ({activeCustomerSub.packageName})
                        </span>
                        <span className="bg-teal-600 text-white px-2.5 py-1 rounded-lg text-xs">
                          المدة الإجمالية: {stackedTotalDays} يوم
                        </span>
                      </div>
                      <p>
                        متبقي من الاشتراك الحالي <strong>{remainingOldDays} يوم</strong> (ينتهي في{" "}
                        {activeCustomerSub.endDate}). عند إضافة{" "}
                        <strong>{durationDays} يوم</strong> جديدة، يصبح الإجمالي{" "}
                        <strong>{stackedTotalDays} يوم</strong> وينتهي في{" "}
                        <strong>{stackedEndDate}</strong>، مع ترحيل الوجبات المتبقية تلقائياً.
                      </p>
                      <label className="inline-flex items-center gap-2 font-bold cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={extendExisting}
                          onChange={(e) => setExtendExisting(e.target.checked)}
                          className="accent-teal-600 w-4 h-4"
                        />
                        <span>إضافة مدة الاشتراك الجديد على المدة المتبقية من الاشتراك الحالي</span>
                      </label>
                    </div>
                  )}
                </div>
              ) : (
                lookupValue.trim().length > 0 && (
                  <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-3">
                    لم يتم العثور على عميل بهذا الرقم. يمكنك الضغط على{" "}
                    <strong>«تسجيل عميل جديد»</strong> أعلاه لإضافته فوراً.
                  </div>
                )
              )}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  اسم العميل الكامل *
                </label>
                <input
                  type="text"
                  value={newCustomer.fullName}
                  onChange={(e) =>
                    setNewCustomer((c) => ({ ...c, fullName: e.target.value }))
                  }
                  placeholder="مثال: عبدالله سعد المالكي"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  رقم الجوال *
                </label>
                <input
                  type="text"
                  value={newCustomer.phone}
                  onChange={(e) =>
                    setNewCustomer((c) => ({ ...c, phone: e.target.value }))
                  }
                  placeholder="05XXXXXXXX"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  رقم الهوية الوطنية
                </label>
                <input
                  type="text"
                  value={newCustomer.nationalId}
                  onChange={(e) =>
                    setNewCustomer((c) => ({ ...c, nationalId: e.target.value }))
                  }
                  placeholder="10XXXXXXXX"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ملاحظات (اختياري)
                </label>
                <input
                  type="text"
                  value={newCustomer.notes}
                  onChange={(e) =>
                    setNewCustomer((c) => ({ ...c, notes: e.target.value }))
                  }
                  placeholder="حساسية طعام أو تفضيلات..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div className="sm:col-span-2">
                <ImageUploadField
                  label="صورة العميل (اختياري)"
                  value={newCustomer.imageUrl}
                  onChange={(val) =>
                    setNewCustomer((c) => ({ ...c, imageUrl: val }))
                  }
                />
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Subscription Details */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-emerald-600" />
              2. بيانات الاشتراك والمدة
            </h2>

            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-500">
                تعبئة سريعة من باقة:
              </label>
              <select
                value={selectedPackageId}
                onChange={(e) => applyPackageTemplate(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">— اشتراك مخصص —</option>
                {db.packages
                  .filter((p) => p.isActive)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.totalMeals} وجبة / {p.price} ر.س)
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                اسم الاشتراك / الباقة
              </label>
              <input
                type="text"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                عدد أيام الاشتراك
              </label>
              <input
                type="number"
                min={1}
                value={durationDays}
                onChange={(e) => {
                  const days = Math.max(1, Number(e.target.value));
                  setDurationDays(days);
                  setEndDate(addDays(startDate, days));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                تاريخ بداية الاشتراك
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setEndDate(addDays(e.target.value, durationDays));
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                تاريخ انتهاء الاشتراك
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Financial & Payment Details */}
          <div className="pt-4 border-t border-slate-100 grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                قيمة الاشتراك شاملة الضريبة (ر.س)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={totalAmount}
                onChange={(e) => {
                  const val = Math.max(0, Number(e.target.value));
                  setTotalAmount(val);
                  if (paymentMode === "full") setPaidAmount(val);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                نوع السداد
              </label>
              <select
                value={paymentMode}
                onChange={(e) => {
                  const mode = e.target.value as "full" | "partial";
                  setPaymentMode(mode);
                  if (mode === "full") setPaidAmount(totalAmount);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
              >
                <option value="full">سداد كامل المبلغ</option>
                <option value="partial">سداد جزئي (دفعة)</option>
              </select>
            </div>

            {paymentMode === "partial" && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  المبلغ المدفوع الآن (المتبقي:{" "}
                  {Math.max(0, totalAmount - paidAmount).toFixed(2)} ر.س)
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalAmount}
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) =>
                    setPaidAmount(Math.min(totalAmount, Math.max(0, Number(e.target.value))))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-sm font-bold"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                طريقة الدفع
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
              >
                <option value="mada">{PAYMENT_METHOD_LABELS.mada}</option>
                <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                <option value="transfer">{PAYMENT_METHOD_LABELS.transfer}</option>
              </select>
            </div>

            <div className="sm:col-span-2 lg:col-span-4">
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                تطبيق عرض ترويجي / خصم مناسبة (اختياري — يُمنع الاحتساب بعد انتهاء العرض)
              </label>
              <select
                value={selectedPromoId}
                onChange={(e) => setSelectedPromoId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
              >
                <option value="">— بدون عرض ترويجي —</option>
                {db.promotions.map((promo) => {
                  const expired = todayStr > promo.endDate || todayStr < promo.startDate || !promo.isActive;
                  return (
                    <option key={promo.id} value={promo.id} disabled={expired}>
                      {promo.title} — خصم {promo.discountPercent}% ({promo.startDate} إلى{" "}
                      {promo.endDate}) {expired ? "— [منتهي / غير متاح]" : ""}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        </section>

        {/* Step 3: Meal Quotas & Weights */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Utensils className="w-5 h-5 text-emerald-600" />
              3. تحديد الوجبات والعدد المسموح لكل نوع والوزن بالجرام
            </h2>
            <div className="text-sm font-extrabold text-emerald-700 bg-emerald-50 px-3.5 py-1.5 rounded-xl">
              إجمالي الوجبات المحددة: {totalSelectedMeals} وجبة
            </div>
          </div>

          <div className="space-y-4">
            {db.categories.map((cat) => {
              const catMeals = db.meals.filter((m) => m.categoryId === cat.id && m.isActive);
              if (catMeals.length === 0) return null;

              return (
                <div key={cat.id} className="border border-slate-200 rounded-xl p-4">
                  <h3 className="font-bold text-sm text-slate-800 mb-3">{cat.name}</h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {catMeals.map((meal) => {
                      const entry = quotaMap[meal.id];
                      const enabled = Boolean(entry?.enabled);

                      return (
                        <div
                          key={meal.id}
                          className={`p-3 rounded-xl border transition-colors ${
                            enabled
                              ? "border-emerald-300 bg-emerald-50/50"
                              : "border-slate-100 bg-slate-50/50"
                          }`}
                        >
                          <label className="flex items-center justify-between cursor-pointer">
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={() =>
                                  toggleMealQuota(meal.id, meal.defaultWeightGrams)
                                }
                                className="w-4 h-4 accent-emerald-600 rounded"
                              />
                              <span className="font-bold text-sm text-slate-900">
                                {meal.name}
                              </span>
                            </div>
                            <span className="text-xs text-slate-500">
                              الافتراضي: {meal.defaultWeightGrams} جم
                            </span>
                          </label>

                          {enabled && (
                            <div className="grid grid-cols-2 gap-2 mt-3 pt-2 border-t border-emerald-100">
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  العدد المسموح
                                </label>
                                <input
                                  type="number"
                                  min={1}
                                  value={entry.allowedCount}
                                  onChange={(e) =>
                                    setQuotaMap((prev) => ({
                                      ...prev,
                                      [meal.id]: {
                                        ...prev[meal.id],
                                        allowedCount: Math.max(1, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                                  الوزن (جرام)
                                </label>
                                <input
                                  type="number"
                                  min={50}
                                  step={10}
                                  value={entry.weightGrams}
                                  onChange={(e) =>
                                    setQuotaMap((prev) => ({
                                      ...prev,
                                      [meal.id]: {
                                        ...prev[meal.id],
                                        weightGrams: Math.max(50, Number(e.target.value)),
                                      },
                                    }))
                                  }
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-sm font-bold"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin")}
            className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 font-bold text-sm hover:bg-slate-50"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={
              totalSelectedMeals === 0 ||
              (!createNewCustomer && !activeCustomer) ||
              (createNewCustomer && (!newCustomer.fullName.trim() || !newCustomer.phone.trim()))
            }
            className="min-h-11 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-sm shadow-sm transition-colors"
          >
            حفظ وتفعيل الاشتراك ({totalSelectedMeals} وجبة)
          </button>
        </div>
      </form>
    </AdminShell>
  );
}
