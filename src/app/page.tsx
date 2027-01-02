"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Smartphone,
  ShieldCheck,
  UtensilsCrossed,
  ArrowLeft,
  Lock,
  MessageCircle,
  Info,
  FileCheck2,
  Headphones,
  Flame,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang, LangToggleButton } from "@/lib/i18n";
import { AccessibleModal } from "@/components/AccessibleModal";
import { MobileBottomNav } from "@/components/MobileBottomNav";

type ModalKind = "pin" | "about" | "support" | null;

export default function HomePage() {
  const router = useRouter();
  const { db, loginStaffByPin } = useStore();
  const { t } = useLang();
  const theme = db.themeSettings;

  const [activeModal, setActiveModal] = useState<ModalKind>(null);
  const [pinInput, setPinInput] = useState("");
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);
    setPinSubmitting(true);
    try {
      const res = await loginStaffByPin(pinInput);
      if (!res.ok) {
        setPinError(res.error ?? "رمز الدخول غير صحيح.");
        return;
      }
      setActiveModal(null);
      router.push("/admin");
    } finally {
      setPinSubmitting(false);
    }
  };

  const restaurantWa = db.restaurantWhatsapp.replace(/[^\d]/g, "");
  const activePackages = db.packages.filter((p) => p.isActive);
  const featuredMeals = db.meals.filter((m) => m.isActive).slice(0, 6);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: theme.storeTitle || "مطعم رجيم وأكثر",
    description:
      "مطعم وجبات صحية متوازنة واشتراكات تغذية محسوبة السعرات والأوزان بالجرام.",
    servesCuisine: "Healthy Food",
    priceRange: "$$",
    url: "https://rajeem-wa-akthar.vercel.app",
    address: {
      "@type": "PostalAddress",
      addressLocality: "الرياض",
      addressCountry: "SA",
    },
  };

  return (
    <div className="min-h-screen luxury-gradient-bg flex flex-col pb-20 md:pb-0">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Header */}
      <header className="sticky top-0 z-20 border-b border-amber-500/20 bg-white/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={theme.logoUrl || "/logo.jpg"}
              alt={theme.storeTitle}
              width={48}
              height={48}
              className="w-12 h-12 rounded-xl object-cover border-2 border-amber-400/80 shadow-md bg-black shrink-0"
            />
            <div>
              <span className="block text-lg sm:text-xl font-extrabold text-slate-900">
                {theme.storeTitle}
              </span>
              <span className="block text-xs text-amber-800 font-semibold">
                {theme.storeTagline}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <LangToggleButton />
            <Link
              href="/portal"
              className="btn-3d-emerald min-h-11 px-4 py-2 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center gap-1.5"
            >
              <Smartphone className="w-4 h-4" />
              <span>{t("بوابة المشتركين", "Customer Portal")}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 space-y-14">
        {/* Customer-First Hero */}
        <section className="text-center max-w-3xl mx-auto">
          <div className="inline-block p-1.5 rounded-3xl bg-gradient-to-br from-amber-400 via-emerald-600 to-slate-900 shadow-xl mb-5">
            <img
              src={theme.logoUrl || "/logo.jpg"}
              alt={theme.storeTitle}
              width={112}
              height={112}
              className="w-28 h-28 rounded-[20px] object-cover bg-black"
            />
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-3">
            {t("وجبات صحية محسوبة بدقة مع", "Precision-crafted healthy meals with")}{" "}
            <span className="text-emerald-700">{theme.storeTitle}</span>
          </h1>
          <p className="text-slate-600 text-base sm:text-lg leading-relaxed mb-7">
            {t(
              `${theme.storeTagline} — اشترك في باقاتنا المرنة وتابع حصص وجباتك اليومية، السعرات الحرارية، والأوزان بالجرام مباشرة من جوالك.`,
              `${theme.storeTagline} — Subscribe to flexible meal plans and track your daily meal quotas, calories, and gram weights directly from your phone.`
            )}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/portal"
              className="btn-3d-emerald min-h-12 w-full sm:w-auto px-7 py-3.5 rounded-2xl font-bold text-base inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-5 h-5" />
              {t("ابدأ اشتراكك أو سجّل الدخول", "Start Subscription or Sign In")}
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <a
              href="#packages"
              className="min-h-12 w-full sm:w-auto px-6 py-3.5 rounded-2xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-sm inline-flex items-center justify-center"
            >
              {t("استعرض الباقات والأسعار", "Browse Plans & Pricing")}
            </a>
          </div>
        </section>

        {/* How It Works - 3 Steps */}
        <section aria-labelledby="how-it-works-heading" className="grid sm:grid-cols-3 gap-4">
          <h2 id="how-it-works-heading" className="sr-only">
            كيف يعمل الاشتراك
          </h2>
          <div className="glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl icon-3d-emerald flex items-center justify-center shrink-0 font-extrabold">
              1
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">اختر باقتك وسجّل</h3>
              <p className="text-slate-600 text-xs mt-1 leading-relaxed">
                حدد الباقة المناسبة لهدفك من بوابة العملاء وسجّل بياناتك في دقيقة واحدة.
              </p>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl icon-3d-gold flex items-center justify-center shrink-0 font-extrabold">
              2
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">تابع حصصك ووجباتك</h3>
              <p className="text-slate-600 text-xs mt-1 leading-relaxed">
                راقب رصيدك لكل صنف وجبة بالوزن والسعرات واطلب الصرف أو أهدِ وجبة لصديق.
              </p>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl icon-3d-emerald flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">فوترة ضريبية معتمدة</h3>
              <p className="text-slate-600 text-xs mt-1 leading-relaxed">
                احصل على فواتير ضريبية مبسطة برمز QR وتمديد تلقائي للأيام المتبقية عند التجديد.
              </p>
            </div>
          </div>
        </section>

        {/* Packages Showcase */}
        <section id="packages" aria-labelledby="packages-heading" className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="packages-heading" className="text-2xl font-extrabold text-slate-900">
                باقات الاشتراك الشهرية
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                جميع الأسعار شاملة ضريبة القيمة المضافة (15%) والتجهيز اليومي الطازج
              </p>
            </div>
            <Link
              href="/portal"
              className="text-sm font-bold text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1"
            >
              اطلب باقتك الآن
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {activePackages.map((pkg) => (
              <div
                key={pkg.id}
                className="glass-card rounded-3xl p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <h3 className="text-lg font-extrabold text-slate-900">{pkg.name}</h3>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold shrink-0">
                      {pkg.totalMeals} وجبة
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {pkg.description || `صلاحية الاشتراك ${pkg.durationDays} يوماً`}
                  </p>
                  <div className="flex items-baseline gap-1.5 mb-3">
                    <span className="text-3xl font-extrabold text-emerald-700">{pkg.price}</span>
                    <span className="text-xs font-bold text-slate-500">ر.س (شامل الضريبة)</span>
                  </div>
                  <div className="text-xs text-slate-600 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>المدة: {pkg.durationDays} يوم • شامل متابعة الحصص</span>
                  </div>
                </div>

                <Link
                  href="/portal"
                  className="btn-3d-gold min-h-11 w-full py-2.5 px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  اشترك في الباقة
                  <ArrowLeft className="w-4 h-4" />
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Featured Healthy Meals */}
        <section aria-labelledby="meals-heading" className="space-y-5">
          <div>
            <h2 id="meals-heading" className="text-2xl font-extrabold text-slate-900">
              مختارات من قائمة وجباتنا الصحية
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              وجبات طازجة بقياسات دقيقة للبروتين والسعرات الحرارية
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredMeals.map((meal) => (
              <div
                key={meal.id}
                className="bg-white/95 rounded-2xl border border-slate-200 overflow-hidden flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow"
              >
                {meal.imageUrl && (
                  <div className="h-40 w-full bg-slate-100 overflow-hidden border-b border-slate-100">
                    <img
                      src={meal.imageUrl}
                      alt={meal.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-slate-900 text-base">{meal.name}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{meal.description}</p>
                  </div>
                  <span className="text-xs font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg shrink-0">
                    {meal.defaultWeightGrams} جم
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700 pt-1">
                  {meal.calories != null && (
                    <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-900 px-2 py-0.5 rounded-md font-bold">
                      <Flame className="w-3.5 h-3.5 text-amber-600" />
                      {meal.calories} سعرة
                    </span>
                  )}
                  {meal.proteinGrams != null && (
                    <span className="bg-slate-100 px-2 py-0.5 rounded-md font-semibold">
                      بروتين: {meal.proteinGrams}جم
                    </span>
                  )}
                  {meal.carbsGrams != null && (
                    <span className="bg-slate-100 px-2 py-0.5 rounded-md font-semibold">
                      كارب: {meal.carbsGrams}جم
                    </span>
                  )}
                </div>

                {meal.allergens && meal.allergens.length > 0 && (
                  <div className="text-[11px] text-rose-700 font-semibold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>مسببات الحساسية: {meal.allergens.join("، ")}</span>
                  </div>
                )}
                </div>
              </div>
            ))}
          </div>

          {/* Medical & Nutritional Disclaimer */}
          <div className="bg-white/80 border border-slate-200 rounded-2xl p-4 text-xs text-slate-600 leading-relaxed flex items-start gap-2.5">
            <UtensilsCrossed className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p>
              <strong>إخلاء مسؤولية غذائي:</strong> القيم الغذائية والسعرات الحرارية المعروضة هي
              تقديرات قياسية لإعداد الوجبات ولا تغني عن الاستشارة الطبية أو استشارة أخصائي التغذية
              لحالات الأمراض المزمنة أو الحساسية الشديدة.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-amber-500/20 bg-slate-950 text-slate-300 py-6 px-4">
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
              className="min-h-10 hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              عن المطعم
            </button>
            <Link
              href="/privacy"
              className="min-h-10 hover:text-amber-300 font-semibold inline-flex items-center gap-1"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              الخصوصية وحماية البيانات
            </Link>
            <button
              type="button"
              onClick={() => setActiveModal("support")}
              className="min-h-10 hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Headphones className="w-3.5 h-3.5" />
              الدعم الفني والتواصل
            </button>
            <button
              type="button"
              onClick={() => {
                setPinError(null);
                setPinInput("");
                setActiveModal("pin");
              }}
              className="min-h-10 text-slate-400 hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              دخول الموظفين
            </button>
          </div>
        </div>
      </footer>

      {/* Accessible Modals */}
      <AccessibleModal
        open={activeModal === "pin"}
        onClose={() => setActiveModal(null)}
        title="دخول لوحة تحكم المطعم"
      >
        <form onSubmit={handlePinSubmit} className="space-y-4">
          <p className="text-xs text-slate-600">
            أدخل رمز الدخول السري الخاص بالمدير أو الموظف للدخول إلى لوحة الإدارة.
          </p>
          {pinError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3 py-2.5 rounded-xl">
              {pinError}
            </div>
          )}
          <div>
            <label htmlFor="home-staff-pin" className="sr-only">
              رمز الدخول السري للموظف
            </label>
            <input
              id="home-staff-pin"
              type="password"
              inputMode="numeric"
              required
              autoComplete="current-password"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="أدخل رمز الـ PIN"
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-center tracking-widest font-extrabold text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <button
            type="submit"
            disabled={pinSubmitting}
            className="btn-3d-emerald min-h-11 w-full py-3 rounded-xl font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {pinSubmitting ? "جاري التحقق..." : "تحقق ودخول إلى لوحة الإدارة"}
          </button>
        </form>
      </AccessibleModal>

      <AccessibleModal
        open={activeModal === "about"}
        onClose={() => setActiveModal(null)}
        title={`عن مطعم ${theme.storeTitle}`}
      >
        <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
          <p>
            <strong>مطعم {theme.storeTitle}</strong> ({theme.storeTagline}) متخصص في تقديم الوجبات
            الصحية المتوازنة واشتراكات التغذية المخصصة بدقة عالية في الأوزان والسعرات الحرارية.
          </p>
          <p>
            يوفر النظام متابعة فورية لحصص الوجبات، فواتير ضريبية إلكترونية معتمدة، وبوابة تفاعلية
            متكاملة للمشتركين.
          </p>
        </div>
      </AccessibleModal>

      <AccessibleModal
        open={activeModal === "support"}
        onClose={() => setActiveModal(null)}
        title="الدعم الفني والتواصل"
      >
        <div className="space-y-3 text-xs text-slate-600">
          <p>للاستفسارات والدعم الفني أو طلبات الاشتراكات، يمكنك التواصل مباشرة عبر واتساب:</p>
          {restaurantWa && (
            <a
              href={`https://wa.me/${restaurantWa}?text=${encodeURIComponent(
                `مرحباً فريق ${theme.storeTitle}، أحتاج مساعدة بخصوص الاشتراكات.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-3d-emerald min-h-11 w-full py-2.5 rounded-xl font-bold inline-flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              تواصل عبر واتساب الآن
            </a>
          )}
        </div>
      </AccessibleModal>

      <MobileBottomNav mode="portal" />
    </div>
  );
}
