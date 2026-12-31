"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  PlusCircle,
  User,
  Phone,
  CreditCard,
  ChevronLeft,
  CheckCircle2,
  Clock,
  Utensils,
  MessageCircle,
  AlertTriangle,
  Edit3,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { useStore } from "@/lib/store";
import { maskNationalId, maskPhone } from "@/lib/validation";

export default function AdminDashboardPage() {
  const router = useRouter();
  const {
    db,
    hydrated,
    activeStaff,
    permissions,
    updateCustomerDetails,
    deleteCustomer,
  } = useStore();
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "expiring" | "expired">("all");
  const [todayIso, setTodayIso] = useState("2026-12-09");
  const [editCustTarget, setEditCustTarget] = useState<{
    id: string;
    fullName: string;
    nationalId: string;
    phone: string;
    notes: string;
  } | null>(null);
  const [deleteCustTarget, setDeleteCustTarget] = useState<{
    id: string;
    fullName: string;
  } | null>(null);
  const [custFeedback, setCustFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    if (hydrated && activeStaff.role === "driver") {
      router.replace("/admin/delivery");
    }
  }, [hydrated, activeStaff.role, router]);

  useEffect(() => {
    queueMicrotask(() => {
      setTodayIso(new Date().toISOString().slice(0, 10));
    });
  }, []);

  const customerSummaries = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nowMs = new Date(`${todayIso}T00:00:00`).getTime();

    return db.customers
      .map((customer) => {
        const customerSubs = db.subscriptions.filter((s) => s.customerId === customer.id);
        const activeSub = customerSubs.find((s) => s.status === "active");
        const latestSub = activeSub ?? customerSubs[0];

        const subQuotas = latestSub
          ? db.quotas.filter((qt) => qt.subscriptionId === latestSub.id)
          : [];
        const totalAllowed = subQuotas.reduce((acc, qt) => acc + qt.allowedCount, 0);
        const totalUsed = subQuotas.reduce((acc, qt) => acc + qt.usedCount, 0);
        const remaining = Math.max(0, totalAllowed - totalUsed);

        let remDays = 0;
        if (activeSub) {
          const endMs = new Date(`${activeSub.endDate}T00:00:00`).getTime();
          if (!Number.isNaN(endMs) && !Number.isNaN(nowMs)) {
            remDays = Math.max(0, Math.round((endMs - nowMs) / 86400000));
          }
        }
        const isExpiringSoon = Boolean(activeSub && remDays <= 3);

        return {
          customer,
          activeSub,
          latestSub,
          totalSubsCount: customerSubs.length,
          totalAllowed,
          totalUsed,
          remaining,
          remDays,
          isExpiringSoon,
          subQuotas,
        };
      })
      .filter(({ customer, activeSub, isExpiringSoon }) => {
        if (statusFilter === "active" && !activeSub) return false;
        if (statusFilter === "expiring" && !isExpiringSoon) return false;
        if (statusFilter === "expired" && activeSub) return false;
        if (!q) return true;
        return (
          customer.fullName.toLowerCase().includes(q) ||
          customer.nationalId.toLowerCase().includes(q) ||
          customer.phone.toLowerCase().includes(q)
        );
      });
  }, [db.customers, db.subscriptions, db.quotas, query, statusFilter, todayIso]);

  const activeSubsCount = db.subscriptions.filter((s) => s.status === "active").length;
  const totalSelectionsCount = Math.max(
    0,
    db.selections.reduce((acc, s) => {
      if (s.actionType === "return") return acc - s.quantity;
      if (s.actionType === "swap" || s.actionType === "gift_in") return acc;
      return acc + s.quantity;
    }, 0)
  );

  if (!hydrated) {
    return (
      <AdminShell title="إدارة المشتركين">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
          جاري تحميل البيانات...
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="لوحة إدارة المشتركين"
      subtitle="ابحث برقم الهوية أو الجوال أو الاسم، وتابع تفاصيل الاشتراكات والوجبات المتبقية"
      action={
        permissions.createSubscription ? (
          <Link
            href="/admin/subscriptions/new"
            className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm px-4 py-2.5 rounded-xl shadow-sm transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            إنشاء اشتراك جديد
          </Link>
        ) : undefined
      }
    >
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">إجمالي المشتركين</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{db.customers.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">الاشتراكات النشطة</div>
          <div className="text-2xl font-extrabold text-emerald-600 mt-1">{activeSubsCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">الوجبات المسجلة</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{totalSelectionsCount}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">أصناف الوجبات النشطة</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {db.meals.filter((m) => m.isActive).length}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث باسم المشترك أو رقم الهوية الوطنية أو رقم الجوال..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0 overflow-x-auto">
          {[
            { id: "all", label: "الكل" },
            { id: "active", label: "نشط" },
            { id: "expiring", label: "قريب الانتهاء" },
            { id: "expired", label: "منتهي" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id as "all" | "active" | "expiring" | "expired")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                statusFilter === tab.id
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subscribers List */}
      {customerSummaries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
          <User className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <div className="font-bold text-slate-700">لا توجد نتائج مطابقة</div>
          <p className="text-sm text-slate-500 mt-1">
            جرب البحث برقم هوية أو جوال مختلف، أو أنشئ اشتراكاً جديداً.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {customerSummaries.map(
            ({ customer, activeSub, latestSub, totalAllowed, remaining, remDays, isExpiringSoon, subQuotas }) => (
              <Link
                key={customer.id}
                href={`/admin/customers/${customer.id}`}
                className="group bg-white rounded-2xl border border-slate-200 p-5 hover:border-emerald-300 hover:shadow-sm transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                      {customer.fullName}
                    </h2>
                    {activeSub ? (
                      <>
                        <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          اشتراك نشط
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full ${
                            isExpiringSoon
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {isExpiringSoon && <AlertTriangle className="w-3 h-3" />}
                          متبقي {remDays} يوم
                        </span>
                      </>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        <Clock className="w-3.5 h-3.5" />
                        اشتراك منتهي
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                      الهوية: <strong className="text-slate-700">{maskNationalId(customer.nationalId)}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      الجوال: <strong className="text-slate-700">{maskPhone(customer.phone)}</strong>
                    </span>
                    {latestSub && (
                      <span className="inline-flex items-center gap-1.5">
                        <Utensils className="w-3.5 h-3.5 text-slate-400" />
                        الباقة: <strong className="text-slate-700">{latestSub.packageName}</strong>
                      </span>
                    )}
                  </div>

                  {/* Quick Quota Pills */}
                  {subQuotas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {subQuotas.map((q) => {
                        const meal = db.meals.find((m) => m.id === q.mealId);
                        const rem = q.allowedCount - q.usedCount;
                        const exhausted = rem <= 0;
                        return (
                          <span
                            key={q.id}
                            className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${
                              exhausted
                                ? "bg-rose-50 border-rose-200 text-rose-700"
                                : "bg-slate-50 border-slate-200 text-slate-700"
                            }`}
                          >
                            {meal?.name ?? "وجبة"}: {rem}/{q.allowedCount} متبقي
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-3 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100 shrink-0">
                  {customer.phone && (!activeSub || isExpiringSoon) && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const wa = customer.phone.replace(/^0/, "966").replace(/[^\d]/g, "");
                        const msg = encodeURIComponent(
                          activeSub
                            ? `مرحباً ${customer.fullName}، متبقي ${remDays} يوم على انتهاء اشتراكك في مطعم رجيم وأكثر. يمكنك تجديد اشتراكك الآن وتُضاف المدة فوق أيامك المتبقية!`
                            : `مرحباً ${customer.fullName}، اشتراكك في مطعم رجيم وأكثر قد انتهى. يسعدنا تجديد اشتراكك عبر بوابة العملاء.`
                        );
                        window.open(`https://wa.me/${wa}?text=${msg}`, "_blank", "noopener,noreferrer");
                      }}
                      title="إرسال تذكير واتساب بالتجديد"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-green-50 hover:bg-green-600 text-green-700 hover:text-white border border-green-200 text-xs font-bold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      تذكير
                    </button>
                  )}
                  {permissions.createSubscription && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        router.push(`/admin/subscriptions/new?customerId=${customer.id}`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-200 text-xs font-bold transition-colors"
                    >
                      {activeSub ? "تجديد / تمديد" : "تجديد الاشتراك"}
                    </button>
                  )}
                  {permissions.editCustomerAndSub && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditCustTarget({
                            id: customer.id,
                            fullName: customer.fullName,
                            nationalId: customer.nationalId,
                            phone: customer.phone,
                            notes: customer.notes ?? "",
                          });
                        }}
                        title="تعديل بيانات المشترك"
                        aria-label={`تعديل ${customer.fullName}`}
                        className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-700 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setDeleteCustTarget({
                            id: customer.id,
                            fullName: customer.fullName,
                          });
                        }}
                        title="حذف المشترك"
                        aria-label={`حذف ${customer.fullName}`}
                        className="p-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div className="text-right">
                    <div className="text-xs text-slate-500">الوجبات المتبقية</div>
                    <div className="text-xl font-extrabold text-emerald-700">
                      {remaining}{" "}
                      <span className="text-xs font-semibold text-slate-400">/ {totalAllowed}</span>
                    </div>
                  </div>
                  <div className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-emerald-600 group-hover:text-white flex items-center justify-center text-slate-600 transition-colors">
                    <ChevronLeft className="w-5 h-5" />
                  </div>
                </div>
              </Link>
            )
          )}
        </div>
      )}

      {custFeedback && (
        <div
          className={`mt-4 px-4 py-3 rounded-xl border text-xs font-bold ${
            custFeedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {custFeedback.text}
        </div>
      )}

      <AccessibleModal
        open={Boolean(editCustTarget)}
        onClose={() => setEditCustTarget(null)}
        title="تعديل بيانات المشترك"
      >
        {editCustTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const res = updateCustomerDetails(editCustTarget.id, {
                fullName: editCustTarget.fullName,
                nationalId: editCustTarget.nationalId,
                phone: editCustTarget.phone,
                notes: editCustTarget.notes,
              });
              if (!res.ok) {
                setCustFeedback({ type: "err", text: res.error ?? "تعذر التحديث." });
                return;
              }
              setEditCustTarget(null);
              setCustFeedback({ type: "ok", text: "تم تحديث بيانات المشترك بنجاح." });
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-semibold text-slate-600 mb-1">الاسم الكامل *</label>
              <input
                type="text"
                required
                value={editCustTarget.fullName}
                onChange={(e) =>
                  setEditCustTarget((f) => (f ? { ...f, fullName: e.target.value } : null))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">رقم الهوية</label>
                <input
                  type="text"
                  value={editCustTarget.nationalId}
                  onChange={(e) =>
                    setEditCustTarget((f) => (f ? { ...f, nationalId: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">رقم الجوال *</label>
                <input
                  type="text"
                  required
                  value={editCustTarget.phone}
                  onChange={(e) =>
                    setEditCustTarget((f) => (f ? { ...f, phone: e.target.value } : null))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">ملاحظات</label>
              <input
                type="text"
                value={editCustTarget.notes}
                onChange={(e) =>
                  setEditCustTarget((f) => (f ? { ...f, notes: e.target.value } : null))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditCustTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                حفظ التعديلات
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>

      <AccessibleModal
        open={Boolean(deleteCustTarget)}
        onClose={() => setDeleteCustTarget(null)}
        title="تأكيد حذف المشترك"
      >
        {deleteCustTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-slate-700">
              هل أنت متأكد من حذف المشترك <strong>«{deleteCustTarget.fullName}»</strong>؟ سيتم
              حذف ملفه واشتراكاته المرتبطة نهائياً.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteCustTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = deleteCustomer(deleteCustTarget.id);
                  setDeleteCustTarget(null);
                  if (!res.ok) setCustFeedback({ type: "err", text: res.error ?? "تعذر الحذف." });
                  else setCustFeedback({ type: "ok", text: `تم حذف المشترك "${deleteCustTarget.fullName}".` });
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
