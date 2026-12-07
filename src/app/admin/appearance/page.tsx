"use client";

import React, { useState } from "react";
import { Palette, CheckCircle2, AlertTriangle, RotateCcw, Sparkles } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useStore } from "@/lib/store";
import { ThemeBackground, ThemePreset, ThemeSettings } from "@/types/database";

const PRESETS: {
  id: ThemePreset;
  name: string;
  desc: string;
  primaryColor: string;
  backgroundMode: ThemeBackground;
}[] = [
  {
    id: "emerald",
    name: "الزمردي الصحي",
    desc: "مظهر فاتح مريح بألوان خضراء متوازنة",
    primaryColor: "#059669",
    backgroundMode: "light",
  },
  {
    id: "gold-dark",
    name: "الذهبي والأسود الفاخر",
    desc: "متناسق مع ألوان الشعار (ذهبي وأخضر على خلفية داكنة)",
    primaryColor: "#d97706",
    backgroundMode: "dark",
  },
  {
    id: "teal",
    name: "التركوازي العصري",
    desc: "تصميم عصري هادئ ومشرق",
    primaryColor: "#0d9488",
    backgroundMode: "light",
  },
  {
    id: "royal",
    name: "البنفسجي الدافئ",
    desc: "خلفية كريمية دافئة مع لمسة بنفسجية أنيقة",
    primaryColor: "#7c3aed",
    backgroundMode: "warm",
  },
];

export default function AppearanceSettingsPage() {
  const { db, permissions, updateThemeSettings } = useStore();
  const [form, setForm] = useState<ThemeSettings>(db.themeSettings);
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!permissions.manageCatalog) {
    return (
      <AdminShell title="المظهر والثيمات">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              تعديل المظهر والثيمات متاح لـ <strong>مدير النظام</strong> فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const applyAndSave = (next: ThemeSettings) => {
    setForm(next);
    updateThemeSettings(next);
    setFeedback("تم تطبيق وحفظ إعدادات المظهر والثيم بنجاح.");
    setTimeout(() => setFeedback(null), 3500);
  };

  return (
    <AdminShell
      title="إعدادات المظهر والثيمات والشعار"
      subtitle="خصص ألوان النظام، نمط الخلفية، اسم المتجر، والشعار ليعكس هوية مطعم رجيم وأكثر"
    >
      {feedback && (
        <div className="mb-5 px-4 py-3 rounded-xl border bg-emerald-50 border-emerald-200 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Theme Presets */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-emerald-600" />
              الثيمات الجاهزة (تطبيق فوري)
            </h2>

            <div className="grid sm:grid-cols-2 gap-3">
              {PRESETS.map((preset) => {
                const active = form.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() =>
                      applyAndSave({
                        ...form,
                        preset: preset.id,
                        primaryColor: preset.primaryColor,
                        backgroundMode: preset.backgroundMode,
                      })
                    }
                    className={`text-right p-4 rounded-xl border transition-all flex items-start gap-3 ${
                      active
                        ? "border-emerald-500 ring-2 ring-emerald-200 bg-emerald-50/40"
                        : "border-slate-200 hover:border-slate-300 bg-slate-50/50"
                    }`}
                  >
                    <span
                      className="w-8 h-8 rounded-lg shrink-0 border border-white shadow-sm"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <div>
                      <div className="font-extrabold text-sm text-slate-900">
                        {preset.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{preset.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Colors & Store Identity */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyAndSave(form);
            }}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <h2 className="font-bold text-slate-900 flex items-center gap-2">
              <Palette className="w-5 h-5 text-emerald-600" />
              تخصيص الألوان والهوية
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  اسم المتجر
                </label>
                <input
                  type="text"
                  value={form.storeTitle}
                  onChange={(e) => setForm((f) => ({ ...f, storeTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  الشعار النصي (Tagline)
                </label>
                <input
                  type="text"
                  value={form.storeTagline}
                  onChange={(e) => setForm((f) => ({ ...f, storeTagline: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  نمط خلفية النظام
                </label>
                <select
                  value={form.backgroundMode}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      backgroundMode: e.target.value as ThemeBackground,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-white"
                >
                  <option value="light">فاتح نقي (Light)</option>
                  <option value="warm">كريمي دافئ (Warm)</option>
                  <option value="dark">داكن فاخر (Dark)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  اللون الرئيسي للأزرار والعناصر
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={form.primaryColor}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, primaryColor: e.target.value }))
                    }
                    className="w-12 h-10 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={form.primaryColor}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, primaryColor: e.target.value }))
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-end justify-between gap-4">
              <ImageUploadField
                label="تغيير شعار المتجر (اختياري)"
                value={form.logoUrl}
                onChange={(val) =>
                  setForm((f) => ({ ...f, logoUrl: val || "/logo.jpg" }))
                }
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    applyAndSave({
                      ...form,
                      logoUrl: "/logo.jpg",
                      storeTitle: "رجيم وأكثر",
                      storeTagline: "أكل يهتم فيك",
                    })
                  }
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-bold inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  استعادة الشعار الرسمي
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
                >
                  حفظ وتطبيق المظهر
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Live Preview Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 h-fit space-y-4">
          <h2 className="font-bold text-slate-900 text-sm">معاينة حية للشعار والهوية</h2>
          <div className="rounded-2xl border border-slate-200 p-5 text-center space-y-3 bg-slate-50">
            <img
              src={form.logoUrl || "/logo.jpg"}
              alt={form.storeTitle}
              className="w-24 h-24 rounded-2xl object-cover mx-auto border-2 border-amber-400/70 shadow-sm bg-black"
            />
            <div>
              <div className="font-extrabold text-lg text-slate-900">{form.storeTitle}</div>
              <div className="text-xs text-slate-500">{form.storeTagline}</div>
            </div>
            <div
              className="w-full py-2 rounded-xl text-white text-xs font-bold"
              style={{ backgroundColor: form.primaryColor }}
            >
              معاينة لون الأزرار الرئيسية
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
