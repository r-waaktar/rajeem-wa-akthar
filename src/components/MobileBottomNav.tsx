"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Smartphone,
  Users,
  ShoppingBag,
  PlusCircle,
  Package,
  Wallet,
  ShieldCheck,
} from "lucide-react";

export function MobileBottomNav({ mode }: { mode: "portal" | "admin" }) {
  const pathname = usePathname();

  const items =
    mode === "admin"
      ? [
          { href: "/admin", label: "المشتركين", icon: Users, exact: true },
          { href: "/admin/pos", label: "الكاشير", icon: ShoppingBag, exact: false },
          { href: "/admin/subscriptions/new", label: "اشتراك", icon: PlusCircle, exact: false },
          { href: "/admin/packages", label: "الباقات", icon: Package, exact: false },
          { href: "/admin/finance", label: "المالية", icon: Wallet, exact: false },
        ]
      : [
          { href: "/", label: "الرئيسية", icon: Home, exact: true },
          { href: "/portal", label: "حسابي", icon: Smartphone, exact: true },
          { href: "/admin", label: "المطعم", icon: Users, exact: false },
          { href: "/privacy", label: "الخصوصية", icon: ShieldCheck, exact: true },
        ];

  return (
    <nav
      aria-label="التنقل السريع للجوال"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_20px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-4 sm:grid-cols-5 gap-1 px-2 py-1.5" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[11px] font-bold transition-colors ${
                active
                  ? "text-emerald-700 bg-emerald-50"
                  : "text-slate-500 hover:text-slate-800"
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
