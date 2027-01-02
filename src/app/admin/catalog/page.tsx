"use client";

import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  FolderPlus,
  UtensilsCrossed,
  AlertTriangle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ImageUploadField, PreparationOptionsWithImages } from "@/components/ImageUploadField";
import { useStore } from "@/lib/store";
import { COMMON_ALLERGENS } from "@/lib/validation";
import { DEFAULT_PREPARATION_TYPES } from "@/types/database";

export default function CatalogManagementPage() {
  const {
    db,
    permissions,
    addCategory,
    updateCategory,
    deleteCategory,
    addMeal,
    updateMeal,
    deleteMeal,
    addPreparationType,
    updatePreparationType,
    deletePreparationType,
    togglePreparationTypeActive,
    setPreparationTypeCategory,
  } = useStore();

  const prepTypes = db.preparationTypes ?? DEFAULT_PREPARATION_TYPES;
  const hiddenPrepSet = new Set(db.hiddenPreparationTypes ?? []);
  const prepCategoryMap = new Map<string, string>();
  for (const [cid, list] of Object.entries(db.categoryPreparationTypes ?? {})) {
    for (const item of list) prepCategoryMap.set(item, cid);
  }
  const getVisiblePrepsForCategory = (catId: string) =>
    prepTypes.filter(
      (pt) =>
        !hiddenPrepSet.has(pt) &&
        (!prepCategoryMap.has(pt) || prepCategoryMap.get(pt) === catId)
    );
  const [newPrepTypeInput, setNewPrepTypeInput] = useState("");
  const [newPrepCategoryId, setNewPrepCategoryId] = useState("");
  const [editingPrepType, setEditingPrepType] = useState<string | null>(null);
  const [editingPrepTypeValue, setEditingPrepTypeValue] = useState("");

  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");
  const [mealSearch, setMealSearch] = useState("");
  const [mealViewMode, setMealViewMode] = useState<"all" | "by_category">("all");
  const [confirmDeleteMeal, setConfirmDeleteMeal] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    db.categories[0]?.id ?? ""
  );
  const [newMealName, setNewMealName] = useState("");
  const [newMealWeight, setNewMealWeight] = useState(200);
  const [newMealPrice, setNewMealPrice] = useState(35);
  const [newMealCalories, setNewMealCalories] = useState<string>("350");
  const [newMealProtein, setNewMealProtein] = useState<string>("35");
  const [newMealAllergens, setNewMealAllergens] = useState<string[]>([]);
  const [newMealOptions, setNewMealOptions] = useState<string[]>([]);
  const [newMealOptionImages, setNewMealOptionImages] = useState<Record<string, string[]>>({});
  const [newOptionInput, setNewOptionInput] = useState("");
  const [newMealDesc, setNewMealDesc] = useState("");
  const [newMealImage, setNewMealImage] = useState("");

  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [editMealForm, setEditMealForm] = useState({
    name: "",
    weight: 200,
    directPrice: 35,
    categoryId: "",
    description: "",
    imageUrl: "",
    preparationOptions: [] as string[],
    preparationOptionImages: {} as Record<string, string[]>,
  });
  const [editOptionInput, setEditOptionInput] = useState("");

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const showMsg = (type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  if (!permissions.manageCatalog) {
    return (
      <AdminShell title="إدارة الوجبات والتصنيفات">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              إدارة التصنيفات والوجبات متاحة لحساب <strong>مدير النظام</strong> فقط. يمكنك تبديل
              الحساب النشط من الشريط العلوي لتجربة صلاحيات المدير.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addCategory(newCategoryName);
    if (!res.ok) return showMsg("err", res.error ?? "تعذر إضافة التصنيف");
    setNewCategoryName("");
    if (res.data) setSelectedCategoryId(res.data.id);
    showMsg("ok", "تمت إضافة التصنيف بنجاح.");
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const catId = selectedCategoryId || db.categories[0]?.id || "";
    const res = addMeal({
      categoryId: catId,
      name: newMealName,
      defaultWeightGrams: Number(newMealWeight),
      directPrice: Number(newMealPrice),
      calories: newMealCalories ? Number(newMealCalories) : undefined,
      proteinGrams: newMealProtein ? Number(newMealProtein) : undefined,
      allergens: newMealAllergens,
      preparationOptions: newMealOptions,
      preparationOptionImages: Object.keys(newMealOptionImages).length ? newMealOptionImages : undefined,
      description: newMealDesc,
      imageUrl: newMealImage,
    });
    if (!res.ok) return showMsg("err", res.error ?? "تعذر إضافة الوجبة");
    setNewMealName("");
    setNewMealDesc("");
    setNewMealImage("");
    setNewMealAllergens([]);
    setNewMealOptions([]);
    setNewMealOptionImages({});
    setNewOptionInput("");
    setNewMealWeight(200);
    setNewMealPrice(35);
    showMsg("ok", "تمت إضافة الوجبة بنجاح.");
  };

  return (
    <AdminShell
      title="إدارة الوجبات والتصنيفات"
      subtitle="أضف وعدّل التصنيفات وأسماء الوجبات والأوزان بمرونة كاملة دون الحاجة لتعديل برمجي"
    >
      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl text-sm font-semibold border ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Categories Panel */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 h-fit">
          <div className="flex items-center gap-2 font-bold text-slate-900 mb-4">
            <FolderPlus className="w-5 h-5 text-emerald-600" />
            <h2>التصنيفات الرئيسية</h2>
          </div>

          <form onSubmit={handleAddCategory} className="flex gap-2 mb-4">
            <input
              type="text"
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="اسم تصنيف جديد..."
              className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              إضافة
            </button>
          </form>

          <div className="space-y-2">
            {db.categories.map((cat) => {
              const mealsCount = db.meals.filter((m) => m.categoryId === cat.id).length;
              const isEditing = editingCatId === cat.id;

              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-100 bg-slate-50/70"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 flex-1">
                      <input
                        type="text"
                        value={editingCatName}
                        onChange={(e) => setEditingCatName(e.target.value)}
                        className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (editingCatName.trim()) {
                            updateCategory(cat.id, { name: editingCatName.trim() });
                            showMsg("ok", "تم تحديث اسم التصنيف.");
                          }
                          setEditingCatId(null);
                        }}
                        className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="p-1.5 text-slate-400 hover:bg-slate-200 rounded-lg"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="text-sm font-bold text-slate-800">{cat.name}</div>
                        <div className="text-[11px] text-slate-500">{mealsCount} وجبة</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditingCatName(cat.name);
                          }}
                          title="تعديل"
                          className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = deleteCategory(cat.id);
                            if (!res.ok) showMsg("err", res.error ?? "تعذر الحذف");
                            else showMsg("ok", "تم حذف التصنيف.");
                          }}
                          title="حذف"
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Preparation Types Management (Add / Edit / Hide / Delete + Category Link) */}
          <div className="mt-6 pt-5 border-t border-slate-200 space-y-3">
            <div className="font-bold text-slate-900 text-sm">
              أنواع / طرق التحضير (اختياري)
            </div>
            <p className="text-[11px] text-slate-500">
              أضف وعدّل وأخفِ طرق التحضير واربطها بالتصنيف المناسب لتظهر تلقائياً عند اختيار التصنيف.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newPrepTypeInput}
                onChange={(e) => setNewPrepTypeInput(e.target.value)}
                placeholder="نوع تحضير جديد..."
                className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <select
                value={newPrepCategoryId}
                onChange={(e) => setNewPrepCategoryId(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="">كل التصنيفات</option>
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const res = addPreparationType(
                    newPrepTypeInput,
                    newPrepCategoryId || undefined
                  );
                  if (!res.ok) showMsg("err", res.error ?? "تعذرت الإضافة");
                  else {
                    setNewPrepTypeInput("");
                    showMsg("ok", "تمت إضافة نوع التحضير.");
                  }
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                إضافة
              </button>
            </div>

            <div className="space-y-1.5">
              {prepTypes.map((pt) => {
                const isEd = editingPrepType === pt;
                const isHidden = hiddenPrepSet.has(pt);
                const linkedCatId = prepCategoryMap.get(pt) ?? "";
                return (
                  <div
                    key={pt}
                    className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                      isHidden
                        ? "border-slate-200 bg-slate-100/70 opacity-70"
                        : "border-slate-100 bg-slate-50/70"
                    }`}
                  >
                    {isEd ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editingPrepTypeValue}
                          onChange={(e) => setEditingPrepTypeValue(e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = updatePreparationType(pt, editingPrepTypeValue);
                            if (!res.ok) showMsg("err", res.error ?? "تعذر التعديل");
                            else {
                              setEditingPrepType(null);
                              showMsg("ok", "تم تعديل نوع التحضير.");
                            }
                          }}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          title="حفظ"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPrepType(null)}
                          className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-lg"
                          title="إلغاء"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-bold ${
                              isHidden ? "text-slate-400 line-through" : "text-slate-800"
                            }`}
                          >
                            {pt}
                          </span>
                          {isHidden && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-bold">
                              غير متوفر (مخفي)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={linkedCatId}
                            onChange={(e) => setPreparationTypeCategory(pt, e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700"
                          >
                            <option value="">كل التصنيفات</option>
                            {db.categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => togglePreparationTypeActive(pt)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              isHidden
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                            }`}
                          >
                            {isHidden ? "إظهار" : "إخفاء"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPrepType(pt);
                              setEditingPrepTypeValue(pt);
                            }}
                            title="تعديل"
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = deletePreparationType(pt);
                              if (!res.ok) showMsg("err", res.error ?? "تعذر الحذف");
                              else showMsg("ok", `تم حذف "${pt}".`);
                            }}
                            title="حذف"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Meals Panel */}
        <div className="lg:col-span-2 space-y-6">
          <form
            onSubmit={handleAddMeal}
            className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
          >
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <UtensilsCrossed className="w-5 h-5 text-emerald-600" />
              <h2>إضافة وجبة جديدة</h2>
            </div>

            <div className="grid sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  التصنيف
                </label>
                <select
                  value={selectedCategoryId || db.categories[0]?.id || ""}
                  onChange={(e) => setSelectedCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {db.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  اسم الوجبة
                </label>
                <input
                  type="text"
                  value={newMealName}
                  onChange={(e) => setNewMealName(e.target.value)}
                  placeholder="مثال: سلمون مشوي بالليمون"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  الوزن الافتراضي (جرام)
                </label>
                <input
                  type="number"
                  min={50}
                  step={10}
                  value={newMealWeight}
                  onChange={(e) => setNewMealWeight(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  سعر البيع المباشر (ر.س)
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={newMealPrice}
                  onChange={(e) => setNewMealPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  السعرات الحرارية (سعرة)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newMealCalories}
                  onChange={(e) => setNewMealCalories(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  البروتين (جرام)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newMealProtein}
                  onChange={(e) => setNewMealProtein(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 mb-1.5">
                مسببات الحساسية (اختياري)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_ALLERGENS.map((allergen) => {
                  const checked = newMealAllergens.includes(allergen);
                  return (
                    <button
                      key={allergen}
                      type="button"
                      onClick={() =>
                        setNewMealAllergens((prev) =>
                          checked ? prev.filter((a) => a !== allergen) : [...prev, allergen]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        checked
                          ? "bg-rose-600 text-white border-rose-600"
                          : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {allergen}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3 space-y-2">
              <span className="block text-xs font-bold text-emerald-900">
                نوع الوجبة / طرق التحضير المتاحة للعميل والموظف (اختياري — مثال: مسلوق، محمر، مشوي، مقلي)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {getVisiblePrepsForCategory(selectedCategoryId || db.categories[0]?.id || "").map((opt) => {
                  const checked = newMealOptions.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setNewMealOptions((prev) =>
                          checked ? prev.filter((x) => x !== opt) : [...prev, opt]
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                        checked
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {checked ? `✓ ${opt}` : `+ ${opt}`}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newOptionInput}
                  onChange={(e) => setNewOptionInput(e.target.value)}
                  placeholder="أضف نوعاً آخر مخصصاً (مثال: سبايسي، بدون جلد)..."
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = newOptionInput.trim();
                    if (!v) return;
                    if (!newMealOptions.includes(v)) {
                      setNewMealOptions((prev) => [...prev, v]);
                    }
                    setNewOptionInput("");
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  إضافة نوع
                </button>
              </div>
              <PreparationOptionsWithImages
                options={newMealOptions}
                optionImages={newMealOptionImages}
                onChangeOptions={setNewMealOptions}
                onChangeOptionImages={setNewMealOptionImages}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
              <div className="flex-1 w-full">
                <input
                  type="text"
                  value={newMealDesc}
                  onChange={(e) => setNewMealDesc(e.target.value)}
                  placeholder="وصف مختصر للوجبة (اختياري)..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
              <ImageUploadField
                label="صورة الصنف (اختياري)"
                value={newMealImage}
                onChange={setNewMealImage}
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                حفظ الوجبة
              </button>
            </div>
          </form>

          {/* Meals List Header: Search + All / By Category Toggle */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMealViewMode("all")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  mealViewMode === "all"
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                جميع الوجبات ({db.meals.length})
              </button>
              <button
                type="button"
                onClick={() => setMealViewMode("by_category")}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                  mealViewMode === "by_category"
                    ? "bg-emerald-600 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                حسب التصنيف
              </button>
            </div>

            <input
              type="text"
              value={mealSearch}
              onChange={(e) => setMealSearch(e.target.value)}
              placeholder="ابحث عن وجبة للتعديل أو الحذف..."
              className="w-full sm:w-64 px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Meals List */}
          {(() => {
            const q = mealSearch.trim().toLowerCase();
            const sortedMeals = [...db.meals]
              .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))
              .filter((m) => !q || m.name.toLowerCase().includes(q));

            const catIds = new Set(db.categories.map((c) => c.id));
            const orphanMeals = sortedMeals.filter((m) => !catIds.has(m.categoryId));

            const renderMealCard = (meal: (typeof db.meals)[number]) => {
              const isEditing = editingMealId === meal.id;
              const catName =
                db.categories.find((c) => c.id === meal.categoryId)?.name ?? "بدون تصنيف";

              return (
                <div
                  key={meal.id}
                  className={`rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                    meal.isActive
                      ? "border-slate-200 bg-white shadow-xs hover:shadow-md hover:border-emerald-200"
                      : "border-slate-200 bg-slate-50/70 opacity-75"
                  }`}
                >
                  {isEditing ? (
                    <div className="p-4 space-y-3">
                      <div className="text-xs font-extrabold text-emerald-800">
                        تعديل بيانات الصنف
                      </div>
                      <input
                        type="text"
                        value={editMealForm.name}
                        onChange={(e) =>
                          setEditMealForm((f) => ({ ...f, name: e.target.value }))
                        }
                        placeholder="اسم الصنف"
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-bold"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            الوزن (جم)
                          </label>
                          <input
                            type="number"
                            value={editMealForm.weight}
                            onChange={(e) =>
                              setEditMealForm((f) => ({
                                ...f,
                                weight: Number(e.target.value),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-slate-500 mb-0.5">
                            السعر المباشر (ر.س)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={editMealForm.directPrice}
                            onChange={(e) =>
                              setEditMealForm((f) => ({
                                ...f,
                                directPrice: Number(e.target.value),
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-sm font-bold"
                          />
                        </div>
                      </div>
                      <select
                        value={editMealForm.categoryId}
                        onChange={(e) =>
                          setEditMealForm((f) => ({
                            ...f,
                            categoryId: e.target.value,
                          }))
                        }
                        className="w-full px-2.5 py-2 rounded-xl border border-slate-300 text-sm bg-white"
                      >
                        {db.categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={editMealForm.description}
                        onChange={(e) =>
                          setEditMealForm((f) => ({
                            ...f,
                            description: e.target.value,
                          }))
                        }
                        placeholder="وصف الصنف (اختياري)"
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-300 text-xs"
                      />
                      <ImageUploadField
                        label="صورة الصنف"
                        value={editMealForm.imageUrl}
                        onChange={(val) =>
                          setEditMealForm((f) => ({ ...f, imageUrl: val }))
                        }
                      />
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 space-y-2 text-xs">
                        <div className="font-bold text-slate-700">
                          أنواع / طرق التحضير (اختياري):
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {getVisiblePrepsForCategory(editMealForm.categoryId).map((opt) => {
                            const checked =
                              editMealForm.preparationOptions.includes(opt);
                            return (
                              <button
                                key={opt}
                                type="button"
                                onClick={() =>
                                  setEditMealForm((f) => ({
                                    ...f,
                                    preparationOptions: checked
                                      ? f.preparationOptions.filter((x) => x !== opt)
                                      : [...f.preparationOptions, opt],
                                  }))
                                }
                                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                                  checked
                                    ? "bg-emerald-600 text-white border-emerald-600"
                                    : "bg-white text-slate-700 border-slate-200"
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editOptionInput}
                            onChange={(e) => setEditOptionInput(e.target.value)}
                            placeholder="نوع مخصص..."
                            className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const v = editOptionInput.trim();
                              if (!v) return;
                              setEditMealForm((f) => ({
                                ...f,
                                preparationOptions: f.preparationOptions.includes(v)
                                  ? f.preparationOptions
                                  : [...f.preparationOptions, v],
                              }));
                              setEditOptionInput("");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold"
                          >
                            +
                          </button>
                        </div>
                        <PreparationOptionsWithImages
                          options={editMealForm.preparationOptions}
                          optionImages={editMealForm.preparationOptionImages}
                          onChangeOptions={(next) =>
                            setEditMealForm((f) => ({ ...f, preparationOptions: next }))
                          }
                          onChangeOptionImages={(next) =>
                            setEditMealForm((f) => ({ ...f, preparationOptionImages: next }))
                          }
                        />
                      </div>
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            updateMeal(meal.id, {
                              name: editMealForm.name.trim() || meal.name,
                              defaultWeightGrams: editMealForm.weight,
                              directPrice: editMealForm.directPrice,
                              categoryId: editMealForm.categoryId,
                              description: editMealForm.description.trim() || undefined,
                              imageUrl: editMealForm.imageUrl || undefined,
                              preparationOptions: editMealForm.preparationOptions,
                              preparationOptionImages: Object.keys(editMealForm.preparationOptionImages).length
                                ? editMealForm.preparationOptionImages
                                : undefined,
                            });
                            setEditingMealId(null);
                            showMsg("ok", "تم تحديث بيانات الصنف وحفظ الصورة بنجاح.");
                          }}
                          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          حفظ التعديلات
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMealId(null)}
                          className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <div className="relative h-36 bg-gradient-to-br from-emerald-50 via-teal-50 to-amber-50 border-b border-slate-100 overflow-hidden">
                          {meal.imageUrl ? (
                            <img
                              src={meal.imageUrl}
                              alt={meal.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-emerald-700/40">
                              <UtensilsCrossed className="w-9 h-9 mb-1" />
                              <span className="text-[11px] font-semibold">بدون صورة</span>
                            </div>
                          )}
                          <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                            <span className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-emerald-800 text-xs font-extrabold shadow-xs">
                              {meal.directPrice ?? 35} ر.س
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-slate-900/80 text-white text-[11px] font-bold">
                              {meal.defaultWeightGrams} جم
                            </span>
                          </div>
                          <span
                            className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              meal.isActive
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-600 text-white"
                            }`}
                          >
                            {meal.isActive ? "مفعلة" : "مخفية"}
                          </span>
                          <span className="absolute bottom-2 right-2.5 px-2.5 py-0.5 rounded-full bg-slate-900/75 text-white text-[10px] font-bold">
                            {catName}
                          </span>
                        </div>

                        <div className="p-4 space-y-2">
                          <h4
                            className={`font-extrabold text-base ${
                              meal.isActive
                                ? "text-slate-900"
                                : "text-slate-400 line-through"
                            }`}
                          >
                            {meal.name}
                          </h4>
                          {meal.description && (
                            <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                              {meal.description}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                            {meal.calories != null && (
                              <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 font-bold">
                                {meal.calories} سعرة
                              </span>
                            )}
                            {meal.proteinGrams != null && (
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                                بروتين {meal.proteinGrams}جم
                              </span>
                            )}
                            {meal.allergens && meal.allergens.length > 0 && (
                              <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 font-semibold">
                                حساسية: {meal.allergens.join("، ")}
                              </span>
                            )}
                            {meal.preparationOptions &&
                              meal.preparationOptions.length > 0 && (
                                <div className="w-full pt-1.5 space-y-1">
                                  <div className="text-[10px] font-bold text-slate-500">طرق التحضير المتاحة:</div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {meal.preparationOptions.map((opt) => {
                                      const imgs = meal.preparationOptionImages?.[opt] ?? [];
                                      return (
                                        <span
                                          key={opt}
                                          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-900 font-bold border border-emerald-200"
                                        >
                                          {imgs[0] && (
                                            <img
                                              src={imgs[0]}
                                              alt={opt}
                                              className="w-5 h-5 rounded-md object-cover border border-emerald-200"
                                            />
                                          )}
                                          <span>{opt}</span>
                                          {imgs.length > 1 && (
                                            <span className="text-[9px] px-1 rounded bg-emerald-600 text-white">
                                              +{imgs.length - 1}
                                            </span>
                                          )}
                                        </span>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                          </div>
                        </div>
                      </div>

                      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateMeal(meal.id, { isActive: !meal.isActive })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                            meal.isActive
                              ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                              : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                          }`}
                        >
                          {meal.isActive ? "إخفاء الصنف" : "تفعيل الصنف"}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMealId(meal.id);
                              setEditMealForm({
                                name: meal.name,
                                weight: meal.defaultWeightGrams,
                                directPrice: meal.directPrice ?? 35,
                                categoryId: meal.categoryId,
                                description: meal.description ?? "",
                                imageUrl: meal.imageUrl ?? "",
                                preparationOptions: meal.preparationOptions ?? [],
                                preparationOptionImages: meal.preparationOptionImages
                                  ? Object.fromEntries(
                                      Object.entries(meal.preparationOptionImages).map(([k, v]) => [k, [...v]])
                                    )
                                  : {},
                              });
                              setEditOptionInput("");
                            }}
                            aria-label={`تعديل ${meal.name}`}
                            className="px-3 py-1.5 text-slate-700 bg-white border border-slate-200 hover:text-emerald-700 hover:border-emerald-300 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            تعديل
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmDeleteMeal({ id: meal.id, name: meal.name })
                            }
                            aria-label={`حذف ${meal.name}`}
                            className="px-3 py-1.5 text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-xl text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            حذف
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            };

            if (mealViewMode === "all") {
              return (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-slate-900">
                      قائمة جميع الوجبات (الأحدث أولاً)
                    </h3>
                    <span className="text-xs font-semibold text-slate-500">
                      {sortedMeals.length} وجبة
                    </span>
                  </div>
                  {sortedMeals.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد وجبات مطابقة.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-4">
                      {sortedMeals.map(renderMealCard)}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div className="space-y-4">
                {db.categories.map((cat) => {
                  const catMeals = sortedMeals.filter((m) => m.categoryId === cat.id);
                  return (
                    <div
                      key={cat.id}
                      className="bg-white rounded-2xl border border-slate-200 p-5"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-bold text-slate-900">{cat.name}</h3>
                        <span className="text-xs font-semibold text-slate-500">
                          {catMeals.length} وجبة
                        </span>
                      </div>
                      {catMeals.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          لا توجد وجبات في هذا التصنيف حالياً.
                        </p>
                      ) : (
                        <div className="grid sm:grid-cols-2 gap-4">
                          {catMeals.map(renderMealCard)}
                        </div>
                      )}
                    </div>
                  );
                })}
                {orphanMeals.length > 0 && (
                  <div className="bg-white rounded-2xl border border-amber-200 p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-bold text-amber-900">وجبات بدون تصنيف</h3>
                      <span className="text-xs font-semibold text-amber-700">
                        {orphanMeals.length} وجبة
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {orphanMeals.map(renderMealCard)}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* Preparation Types Management (Add / Edit / Hide / Delete + Category Link) */}
          <div className="mt-6 pt-5 border-t border-slate-200 space-y-3">
            <div className="font-bold text-slate-900 text-sm">
              أنواع / طرق التحضير (اختياري)
            </div>
            <p className="text-[11px] text-slate-500">
              أضف وعدّل وأخفِ طرق التحضير واربطها بالتصنيف المناسب لتظهر تلقائياً عند اختيار التصنيف.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={newPrepTypeInput}
                onChange={(e) => setNewPrepTypeInput(e.target.value)}
                placeholder="نوع تحضير جديد..."
                className="flex-1 min-w-[140px] px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <select
                value={newPrepCategoryId}
                onChange={(e) => setNewPrepCategoryId(e.target.value)}
                className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white font-semibold"
              >
                <option value="">كل التصنيفات</option>
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const res = addPreparationType(
                    newPrepTypeInput,
                    newPrepCategoryId || undefined
                  );
                  if (!res.ok) showMsg("err", res.error ?? "تعذرت الإضافة");
                  else {
                    setNewPrepTypeInput("");
                    showMsg("ok", "تمت إضافة نوع التحضير.");
                  }
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                إضافة
              </button>
            </div>

            <div className="space-y-1.5">
              {prepTypes.map((pt) => {
                const isEd = editingPrepType === pt;
                const isHidden = hiddenPrepSet.has(pt);
                const linkedCatId = prepCategoryMap.get(pt) ?? "";
                return (
                  <div
                    key={pt}
                    className={`flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border text-xs ${
                      isHidden
                        ? "border-slate-200 bg-slate-100/70 opacity-70"
                        : "border-slate-100 bg-slate-50/70"
                    }`}
                  >
                    {isEd ? (
                      <div className="flex items-center gap-1.5 flex-1">
                        <input
                          type="text"
                          value={editingPrepTypeValue}
                          onChange={(e) => setEditingPrepTypeValue(e.target.value)}
                          className="flex-1 px-2.5 py-1 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const res = updatePreparationType(pt, editingPrepTypeValue);
                            if (!res.ok) showMsg("err", res.error ?? "تعذر التعديل");
                            else {
                              setEditingPrepType(null);
                              showMsg("ok", "تم تعديل نوع التحضير.");
                            }
                          }}
                          className="p-1.5 text-emerald-600 hover:bg-emerald-50 rounded-lg"
                          title="حفظ"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPrepType(null)}
                          className="p-1.5 text-slate-500 hover:bg-slate-200 rounded-lg"
                          title="إلغاء"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-bold ${
                              isHidden ? "text-slate-400 line-through" : "text-slate-800"
                            }`}
                          >
                            {pt}
                          </span>
                          {isHidden && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 font-bold">
                              غير متوفر (مخفي)
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            value={linkedCatId}
                            onChange={(e) => setPreparationTypeCategory(pt, e.target.value)}
                            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-700"
                          >
                            <option value="">كل التصنيفات</option>
                            {db.categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => togglePreparationTypeActive(pt)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                              isHidden
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                            }`}
                          >
                            {isHidden ? "إظهار" : "إخفاء"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPrepType(pt);
                              setEditingPrepTypeValue(pt);
                            }}
                            title="تعديل"
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = deletePreparationType(pt);
                              if (!res.ok) showMsg("err", res.error ?? "تعذر الحذف");
                              else showMsg("ok", `تم حذف "${pt}".`);
                            }}
                            title="حذف"
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <AccessibleModal
        open={Boolean(confirmDeleteMeal)}
        onClose={() => setConfirmDeleteMeal(null)}
        title="تأكيد حذف الوجبة"
      >
        {confirmDeleteMeal && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">
              هل أنت متأكد من حذف وجبة <strong>«{confirmDeleteMeal.name}»</strong>؟ سيتم
              إزالتها من قائمة الوجبات ومن الباقات فوراً.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteMeal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = deleteMeal(confirmDeleteMeal.id);
                  setConfirmDeleteMeal(null);
                  if (!res.ok) showMsg("err", res.error ?? "تعذر الحذف");
                  else showMsg("ok", `تم حذف وجبة "${confirmDeleteMeal.name}" بنجاح.`);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        )}
      </AccessibleModal>
    </AdminShell>
  );
}
