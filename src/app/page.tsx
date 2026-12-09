"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Smartphone,
  ShieldCheck,
  UtensilsCrossed,
  RefreshCw,
  ArrowLeft,
  Wifi,
  Lock,
  X,
  MessageCircle,
  Info,
  FileCheck2,
  Headphones,
} from "lucide-react";
import { useStore } from "@/lib/store";

type ModalKind = "pin" | "sync" | "about" | "privacy" | "support" | null;

export default function HomePage() {
  const router = useRouter();
  const { db, syncMode, loginStaffByPin } = useStore();
  const theme = db.themeSettings;

  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    const res = loginStaffByPin(pinInput);
    if (!res.ok) {
      setPinError(res.error ?? "رمز الدخول غير صحيح.");
      return;
    }
    setActiveModal(null);
    router.push("/admin");
  };

  const restaurantWa = db.restaurantWhatsapp.replace(/[^\d]/g, "");

  return (
    <div className="min-h-screen luxury-gradient-bg flex flex-col">
      {/* Glass Header */}
      <header className="sticky top-0 z-20 border-b border-amber-500/20 bg-white/75 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={theme.logoUrl || "/logo.jpg"}
              alt={theme.storeTitle}
              className="w-12 h-12 rounded-xl object-cover border-2 border-amber-400/80 shadow-md bg-black"
            />
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">{theme.storeTitle}</h1>
              <p className="text-xs text-amber-700 font-semibold">{theme.storeTagline}</p>
            </div>
          </div>

          {/* Interactive Sync Badge */}
          <button
            type="button"
            onClick={() => setActiveModal("sync")}
            className="inline-flex items-center gap-2 text-xs font-bold px-3.5 py-2 rounded-full bg-emerald-950 text-amber-300 border border-amber-400/40 shadow-sm hover:scale-[1.02] transition-transform cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            <span className="hidden sm:inline">حالة المزامنة المباشرة</span>
            <span className="sm:hidden">متزامن</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-10 flex flex-col justify-center">
        {/* Hero */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-block p-1.5 rounded-3xl bg-gradient-to-br from-amber-400 via-emerald-600 to-slate-900 shadow-xl mb-5">
            <img
              src={theme.logoUrl || "/logo.jpg"}
              alt={theme.storeTitle}
              className="w-28 h-28 rounded-[20px] object-cover bg-black"
            />
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-3">
            إدارة متكاملة لاشتراكات مطعم{" "}
            <span className="text-emerald-700">{theme.storeTitle}</span>
          </h2>
          <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
            {theme.storeTagline} — نظام ذكي لإدارة الاشتراكات، المبيعات المباشرة، الفواتير الضريبية
            المعتمدة (ZATCA QR)، وبوابة العملاء.
          </p>
        </div>

        {/* Main 3D Glass Cards */}
        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto w-full mb-10">
          {/* لوحة تحكم المطعم */}
          <div className="glass-card rounded-3xl p-7 flex flex-col justify-between">
            <div>
              <div className="w-14 h-14 rounded-2xl icon-3d-emerald flex items-center justify-center mb-5">
                <LayoutDashboard className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900 mb-2">لوحة تحكم المطعم</h3>
              <p className="text-slate-600 text-sm leading-relaxed mb-6">
                للمدير والموظفين (محمية برمز الدخول PIN): إدارة المشتركين، الكاشير والبيع المباشر،
                الفواتير الضريبية، العروض الترويجية، والشكاوى.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                setPinInput("");
                setActiveModal("pin");
              }}
              className="btn-3d-emerald w-full py-3 px-5 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              الدخول إلى لوحة المطعم (PIN)
              <ArrowLeft className="w-4 h-4" />
            </button>
          </div>

          {/* تطبيق العملاء */}
          <div className="glass-card rounded-3xl p-7 flex flex-col justify-between">
            <div>
              <div className="w-14 h-14 rounded-2xl icon-3d-gold flex items-center justify-center mb-5">
                <Smartphone className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-extrabold text-slate-900 mb-2">
                تطبيق العملاء والمشتركين
              </h3>
              <p className="text-slate-600 text-sm leading-relaxed mb-6">
                للعملاء: التسجيل الذاتي والدفع الإلكتروني، متابعة الوجبات والحصص، إهداء الوجبات
                للأصدقاء، طباعة الفواتير، والشكاوى والاقتراحات.
              </p>
            </div>
            <Link
              href="/portal"
              className="btn-3d-gold w-full py-3 px-5 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-2"
            >
              الدخول إلى بوابة العملاء
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* 3D Feature Pills */}
        <div className="grid sm:grid-cols-3 gap-4 max-w-4xl mx-auto w-full text-sm">
          <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl icon-3d-emerald flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-800">ضبط حصص الوجبات</div>
              <div className="text-slate-500 text-xs mt-1">
                منع تلقائي وتنبيه فوري عند وصول العميل للحد المسموح لأي نوع وجبة.
              </div>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl icon-3d-gold flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-800">كتالوج وثيمات مرنة</div>
              <div className="text-slate-500 text-xs mt-1">
                إدارة الأصناف والباقات والبيع المباشر وتغيير ألوان وثيم النظام والشعار.
              </div>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-4 flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl icon-3d-emerald flex items-center justify-center shrink-0">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-slate-800">مزامنة متعددة الأجهزة</div>
              <div className="text-slate-500 text-xs mt-1">
                حفظ ومزامنة مباشرة بين جميع الأجهزة المرتبطة بقاعدة البيانات.
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Interactive Footer */}
      <footer className="border-t border-amber-500/20 bg-slate-950 text-slate-300 py-5 px-4">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-400">
            <span>© 2026 {theme.storeTitle}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400">{theme.storeTagline}</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveModal("about")}
              className="hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              عن المطعم
            </button>
            <button
              type="button"
              onClick={() => setActiveModal("privacy")}
              className="hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              الخصوصية وحماية البيانات
            </button>
            <button
              type="button"
              onClick={() => setActiveModal("support")}
              className="hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              الدعم الفني والتواصل
            </button>
          </div>
        </div>
      </footer>

      {/* Interactive Modals */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-amber-300/50 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-base">
                {activeModal === "pin" && "دخول لوحة تحكم المطعم"}
                {activeModal === "sync" && "حالة المزامنة وقاعدة البيانات"}
                {activeModal === "about" && `عن مطعم ${theme.storeTitle}`}
                {activeModal === "privacy" && "الخصوصية وحماية البيانات"}
                {activeModal === "support" && "الدعم الفني والتواصل"}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activeModal === "pin" && (
              <form onSubmit={handlePinSubmit} className="space-y-4">
                <p className="text-xs text-slate-500">
                  أدخل رمز الدخول السري الخاص بالمدير أو الموظف للدخول المباشر إلى لوحة التحكم.
                </p>
                {pinError && (
                  <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3 py-2 rounded-xl">
                    {pinError}
                  </div>
                )}
                <input
                  type="password"
                  inputMode="numeric"
                  autoFocus
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="أدخل رمز الـ PIN"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-center tracking-widest font-extrabold text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="btn-3d-emerald w-full py-3 rounded-xl font-bold text-sm cursor-pointer"
                >
                  تحقق ودخول إلى لوحة الإدارة
                </button>
                <div className="text-[11px] text-center text-slate-400">
                  المدير: <strong>1111</strong> • الاشتراكات: <strong>2222</strong> • المطبخ:{" "}
                  <strong>3333</strong>
                </div>
              </form>
            )}

            {activeModal === "sync" && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 font-bold flex items-center gap-2">
                  <Wifi className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {syncMode === "supabase"
                      ? "متصل بسحابة Supabase Realtime"
                      : "متزامن عبر قاعدة بيانات الخادم المشتركة (/api/db)"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="text-slate-500">المشتركين</div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {db.customers.length}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="text-slate-500">الباقات</div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {db.packages.length}
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div className="text-slate-500">الوجبات</div>
                    <div className="text-lg font-extrabold text-slate-900">
                      {db.meals.length}
                    </div>
                  </div>
                </div>
                <div className="text-slate-500 text-center">
                  آخر مزامنة: {new Date(db.lastUpdatedAt).toLocaleString("ar-SA")}
                </div>
              </div>
            )}

            {activeModal === "about" && (
              <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
                <p>
                  <strong>مطعم {theme.storeTitle}</strong> ({theme.storeTagline}) متخصص في
                  تقديم الوجبات الصحية المتوازنة واشتراكات التغذية المخصصة بدقة عالية في الأوزان
                  والسعرات.
                </p>
                <p>
                  يوفر النظام متابعة فورية لحصص الوجبات، فواتير ضريبية إلكترونية معتمدة، وتجربة
                  تفاعلية متكاملة للمشتركين.
                </p>
              </div>
            )}

            {activeModal === "privacy" && (
              <div className="space-y-2.5 text-xs text-slate-600 leading-relaxed">
                <p>
                  تُحفظ بيانات المشتركين وأرقام الهوية والجوال بسرية تامة ولا يظهر في بوابة
                  العملاء أي بيانات تخص مشتركاً آخر.
                </p>
                <p>
                  الدخول إلى لوحة الإدارة مقيد برموز دخول وصلاحيات محددة لكل موظف حسب دوره
                  الوظيفي.
                </p>
              </div>
            )}

            {activeModal === "support" && (
              <div className="space-y-3 text-xs text-slate-600">
                <p>للاستفسارات والدعم الفني أو طلبات الاشتراكات، يمكنك التواصل مباشرة عبر واتساب:</p>
                {restaurantWa && (
                  <a
                    href={`https://wa.me/${restaurantWa}?text=${encodeURIComponent(
                      `مرحباً فريق ${theme.storeTitle}، أحتاج مساعدة بخصوص النظام.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-3d-emerald w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="w-4 h-4" />
                    تواصل عبر واتساب الآن
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
