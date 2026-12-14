import Link from "next/link";
import { Home, Smartphone } from "lucide-react";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen luxury-gradient-bg flex items-center justify-center p-4">
      <div className="glass-card rounded-3xl p-8 max-w-md w-full text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl icon-3d-emerald flex items-center justify-center mx-auto text-2xl font-extrabold">
          404
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900">الصفحة غير موجودة</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          عذراً، الرابط الذي تحاول الوصول إليه غير متاح أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية
          أو الدخول لبوابة العملاء.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/"
            className="btn-3d-emerald min-h-11 flex-1 py-2.5 px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <Home className="w-4 h-4" />
            الصفحة الرئيسية
          </Link>
          <Link
            href="/portal"
            className="btn-3d-gold min-h-11 flex-1 py-2.5 px-4 rounded-xl font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <Smartphone className="w-4 h-4" />
            بوابة العملاء
          </Link>
        </div>
      </div>
    </div>
  );
}
