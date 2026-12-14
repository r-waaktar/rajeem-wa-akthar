"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck, ArrowRight, Lock, Database, Trash2, PhoneCall, FileCheck } from "lucide-react";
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
              سياسة الخصوصية وحماية البيانات — {title}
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

      <main className="max-w-4xl mx-auto px-4 py-8 space-y-5">
        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900">1. جهة التحكم ونطاق السياسة</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            تُدار هذه المنصة من قبل <strong>{db.businessProfile.sellerName || title}</strong>{" "}
            (المملكة العربية السعودية). نلتزم بحماية بياناتك الشخصية وفق نظام حماية البيانات
            الشخصية السعودي (PDPL) ولوائحه التنفيذية ومتطلبات النشر على المتاجر الرقمية.
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-600" />
            2. البيانات التي نجمعها وأغراض المعالجة
          </h2>
          <ul className="list-disc list-inside text-sm text-slate-600 space-y-2 leading-relaxed">
            <li>
              <strong>بيانات التعريف والتواصل:</strong> الاسم الكامل ورقم الجوال (إلزاميان لإدارة
              الاشتراك والتحقق عبر OTP)، ورقم الهوية الوطنية/الإقامة (اختياري).
            </li>
            <li>
              <strong>البيانات الغذائية والحساسية (بموافقتك الصريحة):</strong> أي ملاحظات غذائية أو
              حساسية طعام تدخلها طوعاً لتخصيص وجباتك وتجنب مسببات الحساسية.
            </li>
            <li>
              <strong>بيانات الاشتراكات والفوترة:</strong> سجل الباقات والوجبات والفواتير الضريبية
              المبسطة (ZATCA) دون جمع أو تخزين أرقام بطاقاتك البنكية داخل التطبيق.
            </li>
            <li>
              <strong>التواصل التسويقي:</strong> لا تُرسل العروض الترويجية إلا لمن وافق اختيارياً،
              ويمكن إلغاء الموافقة في أي وقت.
            </li>
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <Lock className="w-5 h-5 text-emerald-600" />
            3. التخزين والأمان والجهات المستضافة
          </h2>
          <ul className="list-disc list-inside text-sm text-slate-600 space-y-2 leading-relaxed">
            <li>تُنقل جميع البيانات عبر اتصال مشفر (HTTPS/TLS) وتحمى الجلسات بملفات تعريف ارتباط آمنة (HttpOnly).</li>
            <li>تُحفظ البيانات على خوادم الاستضافة السحابية (Vercel) وقواعد البيانات المؤمنة مع حصر الوصول بالموظفين المصرح لهم وفق صلاحياتهم.</li>
            <li>لا نبيع بياناتك الشخصية ولا نشاركها مع أطراف إعلانية خارجية.</li>
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <FileCheck className="w-5 h-5 text-emerald-600" />
            4. مدد الاحتفاظ وحقوقك النظامية
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            نحتفظ ببيانات حسابك طوال مدة اشتراكك النشط، وتُحفظ السجلات والفواتير الضريبية للمدد
            المقررة نظاماً (لا تقل عن 6 سنوات وفق متطلبات هيئة الزكاة والضريبة والجمارك). يحق لك
            الاطلاع على بياناتك، طلب تصحيحها، سحب موافقتك التسويقية، أو طلب حذف حسابك.
          </p>
          <div className="pt-1">
            <Link
              href="/account-deletion"
              className="min-h-11 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              <Trash2 className="w-4 h-4" />
              تقديم طلب حذف الحساب والبيانات
            </Link>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-2">
          <h2 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
            <PhoneCall className="w-5 h-5 text-emerald-600" />
            5. التواصل مع مسؤول حماية البيانات
          </h2>
          <p className="text-sm text-slate-600">
            لأي استفسار أو لممارسة حقوقك، تواصل مع إدارة <strong>{title}</strong> عبر الرقم:{" "}
            <span dir="ltr" className="font-bold text-slate-900">
              {db.restaurantWhatsapp}
            </span>
            .
          </p>
        </section>
      </main>

      <MobileBottomNav mode="portal" />
    </div>
  );
}
