"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Trash2, ArrowRight, CheckCircle2, AlertTriangle } from "lucide-react";
import { useStore } from "@/lib/store";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export default function AccountDeletionPage() {
  const { db } = useStore();
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/account-deletion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone, nationalId, reason }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setStatus({ type: "err", text: data.error ?? "يرجى التحقق من البيانات المدخلة." });
        return;
      }
      setStatus({
        type: "ok",
        text: "تم تسجيل طلب حذف الحساب والبيانات بنجاح. ستتم مراجعته وتنفيذه خلال مدة أقصاها 7 أيام عمل.",
      });
      setFullName("");
      setPhone("");
      setNationalId("");
      setReason("");
    } catch {
      setStatus({ type: "err", text: "تعذر إرسال الطلب حالياً. يرجى المحاولة لاحقاً." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 md:pb-12">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-3xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Trash2 className="w-6 h-6 text-rose-600" />
            <h1 className="font-extrabold text-base sm:text-lg">
              طلب حذف الحساب والبيانات
            </h1>
          </div>
          <Link
            href="/"
            className="min-h-11 inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 px-3.5 py-2 rounded-xl"
          >
            <ArrowRight className="w-4 h-4" />
            الرئيسية
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">
            حذف حسابك من تطبيق {db.themeSettings.storeTitle || "رجيم وأكثر"}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            يمكنك طلب حذف حسابك وجميع بياناتك الشخصية (الاسم، رقم الجوال، رقم الهوية، والملاحظات).
            تُحذف البيانات الشخصية خلال 7 أيام عمل، مع الاحتفاظ فقط بالفواتير الضريبية المصدّرة
            مسبقاً وفق المتطلبات النظامية.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4"
        >
          {status && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                status.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {status.type === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <div>
            <label htmlFor="del-fullname" className="block text-xs font-semibold text-slate-700 mb-1">
              الاسم الكامل *
            </label>
            <input
              id="del-fullname"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="الاسم المسجل في الحساب"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="del-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                رقم الجوال المسجل *
              </label>
              <input
                id="del-phone"
                type="tel"
                inputMode="numeric"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="05XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base"
              />
            </div>

            <div>
              <label htmlFor="del-nid" className="block text-xs font-semibold text-slate-700 mb-1">
                رقم الهوية الوطنية (اختياري)
              </label>
              <input
                id="del-nid"
                type="text"
                inputMode="numeric"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder="10XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base"
              />
            </div>
          </div>

          <div>
            <label htmlFor="del-reason" className="block text-xs font-semibold text-slate-700 mb-1">
              سبب الطلب (اختياري)
            </label>
            <textarea
              id="del-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="اكتب ملاحظتك هنا..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="min-h-11 w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {submitting ? "جاري إرسال الطلب..." : "إرسال طلب حذف الحساب والبيانات"}
          </button>
        </form>
      </main>

      <MobileBottomNav mode="portal" />
    </div>
  );
}
