"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Smartphone,
  Users,
  ShoppingBag,
  PlusCircle,
  Wallet,
  ShieldCheck,
  LayoutGrid,
  Package,
  UtensilsCrossed,
  Tag,
  MessageSquare,
  Palette,
  Database,
  Shield,
  BarChart3,
  Truck,
  X,
} from "lucide-react";

const ADMIN_EXTRA_LINKS = [
  { href: "/admin/delivery", label: "التوصيل والمناديب", icon: Truck },
  { href: "/admin/reports", label: "تقارير العملاء", icon: BarChart3 },
  { href: "/admin/packages", label: "إدارة الباقات", icon: Package },
  { href: "/admin/catalog", label: "الوجبات والتصنيفات", icon: UtensilsCrossed },
  { href: "/admin/promotions", label: "العروض الترويجية", icon: Tag },
  { href: "/admin/complaints", label: "الشكاوى والاقتراحات", icon: MessageSquare },
  { href: "/admin/appearance", label: "المظهر والثيمات", icon: Palette },
  { href: "/admin/backups", label: "النسخ الاحتياطي", icon: Database },
  { href: "/admin/staff", label: "الموظفين والصلاحيات", icon: Shield },
];

export function MobileBottomNav({ mode }: { mode: "portal" | "admin" }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (mode === "portal") {
    const portalItems = [
      { href: "/", label: "الرئيسية", icon: Home, exact: true },
      { href: "/portal", label: "حسابي", icon: Smartphone, exact: true },
      { href: "/privacy", label: "الخصوصية", icon: ShieldCheck, exact: true },
    ];
    return (
      <nav
        aria-label="التنقل السريع للجوال"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-3 gap-1 px-2 py-1.5">
          {portalItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-11 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? "text-emerald-700 bg-emerald-50"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  const adminMain = [
    { href: "/admin", label: "المشتركين", icon: Users, exact: true },
    { href: "/admin/pos", label: "الكاشير", icon: ShoppingBag, exact: false },
    { href: "/admin/subscriptions/new", label: "اشتراك", icon: PlusCircle, exact: false },
    { href: "/admin/finance", label: "المالية", icon: Wallet, exact: false },
  ];

  return (
    <>
      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-end"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="المزيد من أقسام الإدارة"
            className="w-full bg-white rounded-t-3xl p-5 pb-8 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <span className="font-extrabold text-slate-900 text-sm">جميع أقسام الإدارة</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="إغلاق القائمة"
                className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl bg-slate-100 text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {ADMIN_EXTRA_LINKS.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`min-h-11 flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-xs font-bold ${
                      active
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-800 border-slate-200"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <nav
        aria-label="التنقل السريع للوحة الإدارة"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <div className="grid grid-cols-5 gap-1 px-2 py-1.5">
          {adminMain.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href || pathname.startsWith("/admin/customers")
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`min-h-11 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  active
                    ? "text-emerald-700 bg-emerald-50"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="المزيد من الأقسام"
            className="min-h-11 flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900"
          >
            <LayoutGrid className="w-5 h-5" />
            <span>المزيد</span>
          </button>
        </div>
      </nav>
    </>
  );
}
