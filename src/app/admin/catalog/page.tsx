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
import { ImageUploadField } from "@/components/ImageUploadField";
import { useStore } from "@/lib/store";
import { COMMON_ALLERGENS } from "@/lib/validation";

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
  } = useStore();

  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    db.categories[0]?.id ?? ""
  );
  const [newMealName, setNewMealName] = useState("");
  const [newMealWeight, setNewMealWeight] = useState(200);
  const [newMealPrice, setNewMealPrice] = useState(35);
  const [newMealCalories, setNewMealCalories] = useState<string>("350");
  const [newMealProtein, setNewMealProtein] = useState<string>("35");
  const [newMealAllergens, setNewMealAllergens] = useState<string[]>([]);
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
  });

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
      description: newMealDesc,
      imageUrl: newMealImage,
    });
    if (!res.ok) return showMsg("err", res.error ?? "تعذر إضافة الوجبة");
    setNewMealName("");
    setNewMealDesc("");
    setNewMealImage("");
    setNewMealAllergens([]);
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

          {/* Meals Grouped by Category */}
          <div className="space-y-4">
            {db.categories.map((cat) => {
              const catMeals = db.meals.filter((m) => m.categoryId === cat.id);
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
                    <p className="text-xs text-slate-400">لا توجد وجبات في هذا التصنيف حالياً.</p>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {catMeals.map((meal) => {
                        const isEditing = editingMealId === meal.id;

                        return (
                          <div
                            key={meal.id}
                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            {isEditing ? (
                              <div className="flex flex-wrap items-center gap-2 flex-1">
                                <input
                                  type="text"
                                  value={editMealForm.name}
                                  onChange={(e) =>
                                    setEditMealForm((f) => ({ ...f, name: e.target.value }))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                                />
                                <input
                                  type="number"
                                  value={editMealForm.weight}
                                  onChange={(e) =>
                                    setEditMealForm((f) => ({
                                      ...f,
                                      weight: Number(e.target.value),
                                    }))
                                  }
                                  title="الوزن بالجرام"
                                  className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                                />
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
                                  title="سعر البيع المباشر"
                                  className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm font-bold"
                                />
                                <select
                                  value={editMealForm.categoryId}
                                  onChange={(e) =>
                                    setEditMealForm((f) => ({
                                      ...f,
                                      categoryId: e.target.value,
                                    }))
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm"
                                >
                                  {db.categories.map((c) => (
                                    <option key={c.id} value={c.id}>
                                      {c.name}
                                    </option>
                                  ))}
                                </select>
                                <ImageUploadField
                                  label="تغيير الصورة"
                                  value={editMealForm.imageUrl}
                                  onChange={(val) =>
                                    setEditMealForm((f) => ({ ...f, imageUrl: val }))
                                  }
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateMeal(meal.id, {
                                      name: editMealForm.name.trim() || meal.name,
                                      defaultWeightGrams: editMealForm.weight,
                                      directPrice: editMealForm.directPrice,
                                      categoryId: editMealForm.categoryId,
                                      imageUrl: editMealForm.imageUrl || undefined,
                                    });
                                    setEditingMealId(null);
                                    showMsg("ok", "تم تحديث بيانات الوجبة.");
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                                >
                                  حفظ
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingMealId(null)}
                                  className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 text-xs font-bold"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex items-center gap-3">
                                  {meal.imageUrl && (
                                    <img
                                      src={meal.imageUrl}
                                      alt={meal.name}
                                      className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                                    />
                                  )}
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span
                                        className={`font-bold text-sm ${
                                          meal.isActive
                                            ? "text-slate-900"
                                            : "text-slate-400 line-through"
                                        }`}
                                      >
                                        {meal.name}
                                      </span>
                                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-semibold">
                                        {meal.defaultWeightGrams} جم
                                      </span>
                                      <span className="text-xs px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-bold">
                                        {meal.directPrice ?? 35} ر.س (بيع مباشر)
                                      </span>
                                    </div>
                                    {meal.description && (
                                      <p className="text-xs text-slate-500 mt-0.5">
                                        {meal.description}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateMeal(meal.id, { isActive: !meal.isActive })
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                                      meal.isActive
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-slate-100 text-slate-500"
                                    }`}
                                  >
                                    {meal.isActive ? "مفعلة" : "مخفية"}
                                  </button>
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
                                      });
                                    }}
                                    className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const res = deleteMeal(meal.id);
                                      if (!res.ok) showMsg("err", res.error ?? "تعذر الحذف");
                                      else showMsg("ok", "تم حذف الوجبة.");
                                    }}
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
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
