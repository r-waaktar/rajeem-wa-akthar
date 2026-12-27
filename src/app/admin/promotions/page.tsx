"use client";

import React, { useEffect, useState } from "react";
import {
  Tag,
  Plus,
  Trash2,
  MessageCircle,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Users,
  Copy,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/lib/store";

export default function PromotionsPage() {
  const {
    db,
    permissions,
    addPromotion,
    togglePromotionActive,
    deletePromotion,
  } = useStore();

  const [title, setTitle] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState(15);
  const [startDate, setStartDate] = useState("2026-12-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [description, setDescription] = useState("");
  const [todayStr, setTodayStr] = useState("2026-12-07");
  const [selectedCustomerId, setSelectedCustomerId] = useState(
    db.customers[0]?.id ?? "ALL"
  );
  const [bulkPromoId, setBulkPromoId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    queueMicrotask(() => {
      const t = new Date().toISOString().slice(0, 10);
      setTodayStr(t);
      setStartDate(t);
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      setEndDate(nextWeek.toISOString().slice(0, 10));
    });
  }, []);

  if (!permissions.managePromotions) {
    return (
      <AdminShell title="العروض الترويجية والمناسبات">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">
              إدارة العروض الترويجية متاحة لـ <strong>مدير النظام</strong> فقط.
            </p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addPromotion({
      title,
      couponCode,
      discountPercent: Number(discountPercent),
      startDate,
      endDate,
      description,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error ?? "تعذر إضافة العرض." });
      return;
    }
    setTitle("");
    setCouponCode("");
    setDescription("");
    setFeedback({ type: "ok", text: "تمت إضافة العرض الترويجي بنجاح." });
  };

  const targetCustomer = db.customers.find((c) => c.id === selectedCustomerId);
  const targetPhone = targetCustomer?.phone
    ?.replace(/^0/, "966")
    .replace(/[^\d]/g, "");

  return (
    <AdminShell
      title="العروض الترويجية والمناسبات"
      subtitle="أنشئ عروض اليوم الوطني، يوم التأسيس، أو الجمعة البيضاء بفترة محددة؛ يُمنع احتساب الخصم تلقائياً بعد انتهاء العرض"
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

      <div className="grid lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleAdd}
          className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 h-fit"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-emerald-600" />
            إضافة عرض ترويجي جديد
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              اسم العرض / المناسبة *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: عرض يوم التأسيس"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label htmlFor="promo-coupon" className="block text-xs font-semibold text-slate-600 mb-1">
              رمز كوبون الخصم للعملاء (اختياري)
            </label>
            <input
              id="promo-coupon"
              type="text"
              value={couponCode}
              onChange={(e) =>
                setCouponCode(e.target.value.toUpperCase().replace(/\s+/g, ""))
              }
              placeholder="مثال: WELCOME15"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono font-bold uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              يستطيع العميل إدخال هذا الرمز عند التسجيل أو تجديد الاشتراك للحصول على الخصم خلال فترة العرض.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              نسبة الخصم (%) *
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                تاريخ البداية
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                تاريخ النهاية
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              تفاصيل العرض (اختياري)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="خصم خاص لفترة محدودة..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            حفظ العرض الترويجي
          </button>
        </form>

        <div className="lg:col-span-2 space-y-4">
          {/* Customer selector for WhatsApp Promo Sending */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-emerald-600" />
              اختر العميل أو جميع العملاء لإرسال العرض الترويجي عبر واتساب:
            </div>
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                setSelectedCustomerId(e.target.value);
                setBulkPromoId(null);
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
            >
              <option value="ALL">
                العملاء الموافقين تسويقياً ({db.customers.filter((c) => Boolean(c.phone) && c.marketingOptIn !== false).length} عميل)
              </option>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {db.promotions.map((promo) => {
              const isExpired = todayStr > promo.endDate;
              const isUpcoming = todayStr < promo.startDate;
              const isValidNow = promo.isActive && !isExpired && !isUpcoming;

              const rawPromoText = `مرحباً ${
                selectedCustomerId === "ALL" ? "عميلنا العزيز" : targetCustomer?.fullName ?? ""
              }، يسعدنا في مطعم رجيم وأكثر تقديم "${promo.title}" بخصم ${promo.discountPercent}% على باقات الاشتراك! ${
                promo.couponCode ? `استخدم كوبون الخصم: (${promo.couponCode}) عند التسجيل أو التجديد. ` : ""
              }العرض ساري من ${promo.startDate} حتى ${promo.endDate}.`;
              const waMsg = encodeURIComponent(rawPromoText);

              return (
                <div
                  key={promo.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-extrabold text-slate-900">{promo.title}</h3>
                        <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          خصم {promo.discountPercent}%
                        </span>
                        {promo.couponCode && (
                          <span className="text-xs font-mono font-extrabold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
                            كوبون: {promo.couponCode}
                          </span>
                        )}
                        {isExpired ? (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800">
                            منتهي الصلاحية
                          </span>
                        ) : !promo.isActive ? (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                            معطل
                          </span>
                        ) : isValidNow ? (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-100 text-teal-800">
                            ساري الآن
                          </span>
                        ) : (
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                            قادم
                          </span>
                        )}
                      </div>
                      {promo.description && (
                        <p className="text-xs text-slate-500 mt-1">{promo.description}</p>
                      )}
                      <div className="text-xs text-slate-500 mt-1.5 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        الفترة: من {promo.startDate} إلى {promo.endDate}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {selectedCustomerId === "ALL" ? (
                        <button
                          type="button"
                          onClick={() =>
                            setBulkPromoId((cur) => (cur === promo.id ? null : promo.id))
                          }
                          className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          إرسال لجميع العملاء واتساب
                        </button>
                      ) : (
                        targetPhone && (
                          <a
                            href={`https://wa.me/${targetPhone}?text=${waMsg}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            إرسال للعميل واتساب
                          </a>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => togglePromotionActive(promo.id)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        {promo.isActive ? "تعطيل" : "تفعيل"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deletePromotion(promo.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Bulk Send Panel for All Customers */}
                  {selectedCustomerId === "ALL" && bulkPromoId === promo.id && (
                    <div className="pt-3 border-t border-slate-100 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-700">
                          إرسال العرض لكل عميل عبر واتساب:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(rawPromoText);
                            setFeedback({ type: "ok", text: "تم نسخ نص رسالة العرض بنجاح." });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          نسخ نص الرسالة
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2">
                        {db.customers
                          .filter((c) => Boolean(c.phone) && c.marketingOptIn !== false)
                          .map((c) => {
                            const cPhone = c.phone.replace(/^0/, "966").replace(/[^\d]/g, "");
                            const cMsg = encodeURIComponent(
                              `مرحباً ${c.fullName}، يسعدنا في مطعم رجيم وأكثر تقديم "${promo.title}" بخصم ${promo.discountPercent}% على باقات الاشتراك! العرض ساري من ${promo.startDate} حتى ${promo.endDate}. (لإيقاف الرسائل الترويجية أرسل: إيقاف)`
                            );
                            return (
                              <a
                                key={c.id}
                                href={`https://wa.me/${cPhone}?text=${cMsg}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-green-200 bg-green-50/70 hover:bg-green-100 text-xs font-bold text-green-900"
                              >
                                <span>
                                  {c.fullName} ({c.phone})
                                </span>
                                <span className="inline-flex items-center gap-1 text-green-700">
                                  <MessageCircle className="w-3.5 h-3.5" />
                                  إرسال
                                </span>
                              </a>
                            );
                          })}
                      </div>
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
