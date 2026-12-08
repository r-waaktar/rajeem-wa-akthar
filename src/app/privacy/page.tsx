"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, ArrowRight, Lock, Database, Trash2, PhoneCall } from "lucide-react";
import { useStore } from "@/lib/store";
import { MobileBottomNav } from "@/components/MobileBottomNav";

export default function PrivacyPolicyPage() {
  const { db } = useStore();
  const title = db.themeSettings.storeTitle || "رجيم وأكثر";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-24 md:pb-12">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-emerald-600" />
            <h1 className="font-extrabold text-base sm:text-lg">
              سياسة الخصوصية — {title}
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 px-3 py-1.5 rounded-xl"
          >
            <ArrowRight className="w-4 h-4" />
            الرئيسية
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-5">
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">1. نظرة عامة</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            يلتزم تطبيق <strong>{title}</strong> بحماية خصوصية بيانات المشتركين والموظفين
            وفق أعلى المعايير الأمنية ومتطلبات متجر Google Play. توضح هذه السياسة نوع
            البيانات التي يتم جمعها، وكيفية استخدامها وحمايتها.
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-600" />
            2. البيانات التي نجمعها
          </h2>
          <ul className="list-disc list-inside text-sm text-slate-600 space-y-1.5 leading-relaxed">
            <li>بيانات التعريف الأساسية: الاسم الكامل، رقم الجوال، ورقم الهوية الوطنية (اختياري/للتحقق).</li>
            <li>بيانات الاشتراك والوجبات: الباقة المختارة، حصص الوجبات، سجل الطلبات، والملاحظات الغذائية.</li>
            <li>بيانات الفوترة الضريبية (ZATCA): الفواتير الضريبية وسندات القبض ومراجع الدفع الإلكتروني دون تخزين أرقام البطاقات البنكية الكاملة.</li>
            <li>الصور الاختيارية: صورة الملف الشخصي أو صور الوجبات التي يرفعها المستخدم أو المطعم طوعاً.</li>
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Lock className="w-5 h-5 text-emerald-600" />
            3. كيفية استخدام البيانات وحمايتها
          </h2>
          <ul className="list-disc list-inside text-sm text-slate-600 space-y-1.5 leading-relaxed">
            <li>تُستخدم البيانات حصراً لتشغيل اشتراكات الوجبات، صرف الحصص، إصدار الفواتير الضريبية، ومعالجة الشكاوى والاقتراحات.</li>
            <li>لا نبيع أو نؤجر أو نشارك بياناتك الشخصية مع أي أطراف إعلانية أو جهات تسويق خارجية.</li>
            <li>يتم نقل البيانات عبر اتصالات مشفرة (HTTPS/TLS) وحمايتها بصلاحيات وصول محددة لموظفي المطعم.</li>
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-rose-600" />
            4. حقوق المستخدم وحذف الحساب
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            يحق لأي مشترك طلب تعديل بياناته أو حذف حسابه وبياناته الشخصية في أي وقت
            (مع مراعاة الاحتفاظ بالسجلات المحاسبية والضريبية وفق الأنظمة المحلية المعمول
            بها).
          </p>
          <div className="pt-1">
            <Link
              href="/account-deletion"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              <Trash2 className="w-4 h-4" />
              تقديم طلب حذف الحساب والبيانات
            </Link>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-emerald-600" />
            5. التواصل معنا
          </h2>
          <p className="text-sm text-slate-600">
            لأي استفسار حول الخصوصية، يرجى التواصل مع إدارة <strong>{title}</strong> عبر
            الرقم: <span dir="ltr" className="font-bold text-slate-900">{db.restaurantWhatsapp}</span>.
          </p>
        </section>
      </main>

      <MobileBottomNav mode="portal" />
    </div>
  );
}
