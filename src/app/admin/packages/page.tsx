"use client";

import React, { useMemo, useState } from "react";
import {
  Package,
  Plus,
  Edit3,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useStore } from "@/lib/store";
import { SubscriptionPackage } from "@/types/database";

function normalizeDecimalInput(raw: string): string {
  const arabicDigits = "٠١٢٣٤٥٦٧٨٩";
  let out = "";
  for (const ch of raw) {
    const idx = arabicDigits.indexOf(ch);
    if (idx >= 0) out += String(idx);
    else if (ch === "٫" || ch === ",") out += ".";
    else out += ch;
  }
  return out;
}

function parsePriceValue(raw: string): number {
  const normalized = normalizeDecimalInput(raw).trim();
  if (!normalized) return NaN;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0) return NaN;
  return Math.round(num * 100) / 100;
}

export default function PackagesManagementPage() {
  const {
    db,
    permissions,
    addPackage,
    updatePackage,
    togglePackageActive,
    deletePackage,
  } = useStore();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [durationDays, setDurationDays] = useState(20);
  const [priceText, setPriceText] = useState("990");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [quotaMap, setQuotaMap] = useState<
    Record<string, { enabled: boolean; allowedCount: number; weightGrams: number }>
  >({});

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const totalMeals = useMemo(() => {
    return Object.values(quotaMap).reduce(
      (sum, q) => (q.enabled && q.allowedCount > 0 ? sum + q.allowedCount : sum),
      0
    );
  }, [quotaMap]);

  if (!permissions.managePackages) {
    return (
      <AdminShell title="إدارة الباقات">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              إدارة الباقات متاحة لـ <strong>مدير النظام</strong> أو{" "}
              <strong>موظف الاشتراكات</strong> فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDurationDays(20);
    setPriceText("990");
    setDescription("");
    setImageUrl("");
    setQuotaMap({});
  };

  const startEdit = (pkg: SubscriptionPackage) => {
    setEditingId(pkg.id);
    setName(pkg.name);
    setDurationDays(pkg.durationDays);
    setPriceText(String(pkg.price));
    setDescription(pkg.description);
    setImageUrl(pkg.imageUrl ?? "");
    const map: Record<string, { enabled: boolean; allowedCount: number; weightGrams: number }> = {};
    for (const q of pkg.defaultQuotas) {
      map[q.mealId] = {
        enabled: true,
        allowedCount: q.allowedCount,
        weightGrams: q.weightGrams,
      };
    }
    setQuotaMap(map);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleMeal = (mealId: string, defaultWeight: number) => {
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
    const parsedPrice = parsePriceValue(priceText);
    if (Number.isNaN(parsedPrice)) {
      setFeedback({ type: "err", text: "يرجى إدخال سعر صحيح (مثال: 439.20 أو 792.20)." });
      return;
    }

    const defaultQuotas = Object.entries(quotaMap)
      .filter(([, q]) => q.enabled && q.allowedCount > 0)
      .map(([mealId, q]) => ({
        mealId,
        allowedCount: Number(q.allowedCount),
        weightGrams: Number(q.weightGrams),
      }));

    const payload = {
      name,
      durationDays: Number(durationDays),
      price: parsedPrice,
      description,
      imageUrl,
      defaultQuotas,
    };

    const res = editingId ? updatePackage(editingId, payload) : addPackage(payload);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error ?? "تعذر حفظ الباقة." });
      return;
    }

    setFeedback({
      type: "ok",
      text: editingId ? "تم تحديث الباقة بنجاح." : "تمت إضافة الباقة الجديدة بنجاح.",
    });
    resetForm();
  };

  return (
    <AdminShell
      title="إدارة الباقات"
      subtitle="أنشئ وعدّل الباقات الجاهزة وتفاصيل وجباتها وأسعارها؛ تظهر الباقات المفعلة في شاشة الاشتراك الجديد وتطبيق العملاء"
    >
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

      <div className="space-y-6">
        {/* Create / Edit Package Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Package className="w-5 h-5 text-emerald-600" />
              {editingId ? "تعديل الباقة" : "إضافة باقة جديدة"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 inline-flex items-center gap-1"
              >
                <X className="w-4 h-4" />
                إلغاء التعديل
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                اسم الباقة *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="مثال: باقة التوازن (20 يوم)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                المدة (بالأيام) *
              </label>
              <input
                type="number"
                min={1}
                value={durationDays}
                onChange={(e) => setDurationDays(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                السعر (ر.س) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                dir="ltr"
                value={priceText}
                onChange={(e) => setPriceText(normalizeDecimalInput(e.target.value))}
                placeholder="مثال: 792.20"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm text-right focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                إجمالي الوجبات (تلقائي)
              </label>
              <div className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-extrabold text-emerald-700">
                {totalMeals} وجبة
              </div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 items-start">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                وصف الباقة (يظهر للعملاء)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="وصف مختصر لمحتويات الباقة..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <ImageUploadField
              label="صورة الباقة (اختياري)"
              value={imageUrl}
              onChange={setImageUrl}
            />
          </div>

          {/* Meal Quotas Picker */}
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-700">
              تحديد الوجبات والعدد المسموح لكل نوع داخل الباقة:
            </div>
            <div className="grid md:grid-cols-2 gap-3">
              {db.categories.map((cat) => {
                const catMeals = db.meals.filter((m) => m.categoryId === cat.id && m.isActive);
                if (catMeals.length === 0) return null;

                return (
                  <div key={cat.id} className="border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-bold text-slate-800">{cat.name}</div>
                    {catMeals.map((meal) => {
                      const entry = quotaMap[meal.id];
                      const enabled = Boolean(entry?.enabled);

                      return (
                        <div
                          key={meal.id}
                          className={`p-2.5 rounded-lg border ${
                            enabled
                              ? "border-emerald-300 bg-emerald-50/50"
                              : "border-slate-100 bg-slate-50/50"
                          }`}
                        >
                          <label className="flex items-center justify-between cursor-pointer text-xs">
                            <span className="flex items-center gap-2 font-bold text-slate-800">
                              <input
                                type="checkbox"
                                checked={enabled}
                                onChange={() => toggleMeal(meal.id, meal.defaultWeightGrams)}
                                className="w-4 h-4 accent-emerald-600 rounded"
                              />
                              {meal.name}
                            </span>
                            <span className="text-slate-400">{meal.defaultWeightGrams} جم</span>
                          </label>

                          {enabled && (
                            <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-emerald-100">
                              <div>
                                <label className="block text-[10px] text-slate-600 mb-0.5">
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
                                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs font-bold"
                                />
                              </div>
                              <div>
                                <label className="block text-[10px] text-slate-600 mb-0.5">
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
                                  className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs font-bold"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              {editingId ? "حفظ التعديلات" : "إضافة الباقة"}
            </button>
          </div>
        </form>

        {/* Existing Packages List */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h2 className="font-bold text-slate-900 mb-4">
            الباقات المتوفرة ({db.packages.length})
          </h2>

          {db.packages.length === 0 ? (
            <p className="text-sm text-slate-500">لا توجد باقات مضافة حالياً.</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {db.packages.map((pkg) => (
                <div
                  key={pkg.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between ${
                    pkg.isActive
                      ? "border-slate-200 bg-slate-50/50"
                      : "border-slate-200 bg-slate-100/60 opacity-75"
                  }`}
                >
                  <div>
                    {pkg.imageUrl && (
                      <img
                        src={pkg.imageUrl}
                        alt={pkg.name}
                        className="w-full h-36 object-cover rounded-xl mb-3 border border-slate-200"
                      />
                    )}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-extrabold text-slate-900">{pkg.name}</h3>
                        {pkg.description && (
                          <p className="text-xs text-slate-500 mt-0.5">{pkg.description}</p>
                        )}
                      </div>
                      <span className="text-sm font-extrabold text-emerald-700 shrink-0">
                        {pkg.price} ر.س
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 mt-2 font-semibold">
                      {pkg.totalMeals} وجبة • {pkg.durationDays} يوم
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {pkg.defaultQuotas.map((q) => {
                        const meal = db.meals.find((m) => m.id === q.mealId);
                        return (
                          <span
                            key={q.mealId}
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-700"
                          >
                            {meal?.name ?? "وجبة"} ×{q.allowedCount} ({q.weightGrams} جم)
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200/70 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => togglePackageActive(pkg.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold ${
                        pkg.isActive
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {pkg.isActive ? "مفعلة للعملاء" : "مخفية"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(pkg)}
                        className="p-1.5 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                        title="تعديل"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          deletePackage(pkg.id);
                          setFeedback({ type: "ok", text: "تم حذف الباقة." });
                        }}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
