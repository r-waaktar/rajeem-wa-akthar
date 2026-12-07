import Link from "next/link";
import {
  LayoutDashboard,
  Smartphone,
  ShieldCheck,
  UtensilsCrossed,
  RefreshCw,
  ArrowLeft,
} from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-slate-50 flex flex-col">
      <header className="border-b border-emerald-100 bg-white/80 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-extrabold text-xl shadow-sm">
              ر
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">رجيم وأكثر</h1>
              <p className="text-xs text-slate-500">نظام إدارة الاشتراكات والوجبات الصحية</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-800">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            الإصدار الأول – متزامن لحظياً
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 py-12 flex flex-col justify-center">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 leading-tight mb-4">
            إدارة متكاملة لاشتراكات مطعم <span className="text-emerald-600">رجيم وأكثر</span>
          </h2>
          <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
            نظام موحد لإدارة المشتركين، التحكم الدقيق بحصص كل نوع وجبة، إدارة التصنيفات بمرونة كاملة،
            وتجربة مخصصة للعملاء لمتابعة وجباتهم وتجديد اشتراكاتهم.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto w-full mb-12">
          {/* لوحة تحكم المطعم */}
          <Link
            href="/admin"
            className="group relative bg-white rounded-2xl border border-slate-200 p-7 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-5 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <LayoutDashboard className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">لوحة تحكم المطعم</h3>
              <p className="text-slate-600 text-sm leading-relaxed mb-6">
                للموظفين والإدارة: البحث عن المشتركين برقم الهوية أو الجوال، إنشاء اشتراكات جديدة،
                صرف الوجبات مع المنع التلقائي عند اكتمال الحد، وإدارة التصنيفات والوجبات.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 text-emerald-700 font-bold text-sm">
              الدخول إلى لوحة المطعم
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            </div>
          </Link>

          {/* تطبيق العملاء */}
          <Link
            href="/portal"
            className="group relative bg-white rounded-2xl border border-slate-200 p-7 shadow-sm hover:shadow-md hover:border-teal-300 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mb-5 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                <Smartphone className="w-7 h-7" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">تطبيق العملاء والمشتركين</h3>
              <p className="text-slate-600 text-sm leading-relaxed mb-6">
                للعملاء: تسجيل الدخول برقم الهوية أو الجوال، الاطلاع على تفاصيل الاشتراك الحالي،
                متابعة الوجبات المخصصة والمتبقية لكل نوع، وتجديد الاشتراك بسهولة.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 text-teal-700 font-bold text-sm">
              الدخول إلى تطبيق العملاء
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>

        <div className="grid sm:grid-cols-3 gap-4 max-w-4xl mx-auto w-full text-sm">
          <div className="bg-white/70 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-slate-800">ضبط حصص الوجبات</div>
              <div className="text-slate-500 text-xs mt-1">
                منع تلقائي وتنبيه فوري عند وصول العميل للحد المسموح لأي نوع وجبة.
              </div>
            </div>
          </div>
          <div className="bg-white/70 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
            <UtensilsCrossed className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-slate-800">كتالوج مرن 100%</div>
              <div className="text-slate-500 text-xs mt-1">
                إضافة وتعديل وحذف التصنيفات والوجبات من لوحة التحكم دون تدخل برمجي.
              </div>
            </div>
          </div>
          <div className="bg-white/70 border border-slate-200 rounded-xl p-4 flex items-start gap-3">
            <RefreshCw className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-slate-800">مزامنة متعددة الأجهزة</div>
              <div className="text-slate-500 text-xs mt-1">
                تحديث مباشر وفوري بين جميع النوافذ والأجهزة المرتبطة بقاعدة البيانات.
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
