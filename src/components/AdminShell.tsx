"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Users,
  PlusCircle,
  Package,
  UtensilsCrossed,
  Shield,
  RotateCcw,
  Wifi,
  LogOut,
  Bell,
  Check,
  X,
  Wallet,
  RefreshCw,
  Tag,
  MessageSquare,
  Palette,
  ShoppingBag,
  Database,
  AlertTriangle,
  Download,
  BarChart3,
  Truck,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useLang, LangToggleButton } from "@/lib/i18n";
import { PAYMENT_METHOD_LABELS, PaymentMethod, ROLE_LABELS, TaxInvoice } from "@/types/database";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { AccessibleModal } from "@/components/AccessibleModal";
import { TaxInvoiceModal } from "@/components/TaxInvoiceModal";

interface NavItem {
  href: string;
  label: string;
  enLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
  permissionKey?: keyof (typeof import("@/types/database").ROLE_PERMISSIONS)["admin"];
}

const NAV_GROUPS: { groupLabel: string; enGroupLabel: string; items: NavItem[] }[] = [
  {
    groupLabel: "التشغيل اليومي",
    enGroupLabel: "Daily Operations",
    items: [
      { href: "/admin", label: "المشتركين والاشتراكات", enLabel: "Subscribers & Plans", icon: Users, exact: true },
      { href: "/admin/pos", label: "البيع المباشر (الكاشير)", enLabel: "Direct Sales (POS)", icon: ShoppingBag, permissionKey: "recordMeal" },
      { href: "/admin/delivery", label: "التوصيل والمناديب", enLabel: "Delivery & Drivers", icon: Truck, permissionKey: "manageDelivery" },
      { href: "/admin/subscriptions/new", label: "إنشاء اشتراك جديد", enLabel: "New Subscription", icon: PlusCircle, permissionKey: "createSubscription" },
    ],
  },
  {
    groupLabel: "الكتالوج والعروض",
    enGroupLabel: "Catalog & Offers",
    items: [
      { href: "/admin/packages", label: "إدارة الباقات", enLabel: "Packages", icon: Package, permissionKey: "managePackages" },
      { href: "/admin/catalog", label: "إدارة الوجبات والتصنيفات", enLabel: "Meals & Categories", icon: UtensilsCrossed, permissionKey: "manageCatalog" },
      { href: "/admin/promotions", label: "العروض الترويجية", enLabel: "Promotions & Coupons", icon: Tag, permissionKey: "managePromotions" },
    ],
  },
  {
    groupLabel: "المالية والشكاوى",
    enGroupLabel: "Finance & Support",
    items: [
      { href: "/admin/finance", label: "المالية والفواتير والتقارير", enLabel: "Finance, VAT & Statements", icon: Wallet, permissionKey: "manageFinance" },
      { href: "/admin/reports", label: "تقارير العملاء التفصيلية", enLabel: "Customer Reports", icon: BarChart3 },
      { href: "/admin/complaints", label: "الشكاوى والاقتراحات", enLabel: "Complaints", icon: MessageSquare, permissionKey: "manageComplaints" },
    ],
  },
  {
    groupLabel: "النظام والصلاحيات",
    enGroupLabel: "System & Staff",
    items: [
      { href: "/admin/appearance", label: "المظهر والثيمات", enLabel: "Appearance & Themes", icon: Palette, permissionKey: "manageCatalog" },
      { href: "/admin/backups", label: "النسخ الاحتياطي", enLabel: "Backups", icon: Database, permissionKey: "manageStaff" },
      { href: "/admin/staff", label: "الموظفين والصلاحيات", enLabel: "Staff & Permissions", icon: Shield, permissionKey: "manageStaff" },
    ],
  },
];

function AdminSidebarNav() {
  const pathname = usePathname();
  const { activeStaff, permissions } = useStore();
  const { t } = useLang();

  const visibleGroups: { groupLabel: string; enGroupLabel: string; items: NavItem[] }[] =
    activeStaff.role === "driver"
      ? [
          {
            groupLabel: "لوحة الموصل",
            enGroupLabel: "Driver Panel",
            items: [
              {
                href: "/admin/delivery",
                label: "طلبات التوصيل (لوحة الموصل)",
                enLabel: "Delivery Orders",
                icon: Truck,
                permissionKey: "manageDelivery" as const,
              },
            ],
          },
        ]
      : NAV_GROUPS;

  return (
    <nav aria-label="قائمة لوحة الإدارة" className="p-3 space-y-4 hidden lg:block">
      {visibleGroups.map((group) => (
        <div key={group.groupLabel}>
          <div className="px-3 mb-1.5 text-[11px] font-extrabold text-slate-400">
            {t(group.groupLabel, group.enGroupLabel)}
          </div>
          <div className="flex flex-col gap-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = item.exact
                ? pathname === item.href || pathname.startsWith("/admin/customers")
                : pathname.startsWith(item.href);
              const allowed = item.permissionKey ? permissions[item.permissionKey] : true;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? "bg-emerald-600 text-white shadow-sm"
                      : allowed
                      ? "text-slate-700 hover:bg-slate-100"
                      : "text-slate-400 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{t(item.label, item.enLabel)}</span>
                  {!allowed && (
                    <span className="mr-auto text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-600">
                      {t("مقيد", "Restricted")}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

function StaffLoginGate() {
  const { db, loginStaffByPin } = useStore();
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const res = await loginStaffByPin(pin);
      if (!res.ok) {
        setErr(res.error ?? "رمز الدخول غير صحيح.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen luxury-gradient-bg flex items-center justify-center p-4">
      <div className="w-full max-w-md glass-card rounded-3xl p-7">
        <img
          src={db.themeSettings.logoUrl || "/logo.jpg"}
          alt={db.themeSettings.storeTitle}
          width={80}
          height={80}
          className="w-20 h-20 rounded-2xl object-cover mx-auto mb-4 border-2 border-amber-400/70 shadow-md bg-black"
        />
        <h1 className="text-xl font-extrabold text-center text-slate-900">
          دخول لوحة تحكم {db.themeSettings.storeTitle}
        </h1>
        <p className="text-xs text-slate-600 text-center mt-1 mb-6">
          هذه المنطقة مخصصة للمدير والموظفين المصرح لهم فقط
        </p>

        {err && (
          <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3.5 py-2.5 rounded-xl">
            {err}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="staff-gate-pin" className="block text-xs font-semibold text-slate-700 mb-1">
              رمز الدخول السري (PIN)
            </label>
            <input
              id="staff-gate-pin"
              type="password"
              inputMode="numeric"
              required
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="أدخل رمز الموظف أو المدير"
              autoFocus
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-center tracking-widest font-bold text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn-3d-emerald min-h-11 w-full py-3 rounded-xl font-bold text-sm cursor-pointer disabled:opacity-60"
          >
            {submitting ? "جاري التحقق..." : "دخول إلى لوحة المطعم"}
          </button>
        </form>

        <div className="mt-5 pt-4 border-t border-slate-100 text-center">
          <Link href="/" className="text-xs font-semibold text-slate-500 hover:text-emerald-700">
            العودة إلى الصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AdminShell({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const {
    db,
    hydrated,
    activeStaff,
    staffAuthenticated,
    logoutStaff,
    syncMode,
    resetDemoData,
    approveMealRequest,
    rejectMealRequest,
    approveRenewalRequest,
    rejectRenewalRequest,
    approveDeliveryReturn,
    rejectDeliveryReturn,
  } = useStore();

  const [requestFeedback, setRequestFeedback] = useState<string | null>(null);
  const [renewalPayments, setRenewalPayments] = useState<
    Record<string, { paidAmount: number; method: PaymentMethod }>
  >({});
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetClickCount, setResetClickCount] = useState(0);
  const [resetUnlocked, setResetUnlocked] = useState(false);
  const [resetPassword, setResetPassword] = useState("");
  const [resetPasswordError, setResetPasswordError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [approvedMealInvoice, setApprovedMealInvoice] = useState<TaxInvoice | null>(null);

  const handleResetTriggerClick = () => {
    if (resetUnlocked) {
      setResetPassword("");
      setResetPasswordError(null);
      setResetModalOpen(true);
      return;
    }
    const next = resetClickCount + 1;
    if (next >= 5) {
      setResetClickCount(0);
      setResetUnlocked(true);
      setResetPassword("");
      setResetPasswordError(null);
      setResetModalOpen(true);
    } else {
      setResetClickCount(next);
    }
  };

  const handleConfirmBackupAndReset = async () => {
    setResetPasswordError(null);
    if (!resetPassword.trim()) {
      setResetPasswordError("يرجى إدخال كلمة مرور / رمز المدير السري للمتابعة.");
      return;
    }
    setResetting(true);
    try {
      // Verify Admin password/PIN on server first
      const authRes = await fetch("/api/auth/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinCode: resetPassword.trim() }),
      });
      const authData = (await authRes.json().catch(() => ({}))) as {
        ok?: boolean;
        staff?: { role?: string };
      };
      if (!authRes.ok || !authData.ok || authData.staff?.role !== "admin") {
        setResetPasswordError("كلمة مرور المدير غير صحيحة. غير مصرح بإعادة التعيين.");
        return;
      }

      // 1) Save server-side safety backup if authorized
      await fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", label: "before-reset" }),
      }).catch(() => {});

      // 2) Download full JSON backup file to user's computer
      const now = new Date();
      const stamp = `${now.toISOString().slice(0, 10)}-${String(now.getHours()).padStart(2, "0")}-${String(
        now.getMinutes()
      ).padStart(2, "0")}`;
      const blob = new Blob([JSON.stringify(db, null, 2)], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rajeem-backup-before-reset-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      // 3) Reset demo data after initiating download
      await new Promise((r) => setTimeout(r, 350));
      resetDemoData();
      setResetModalOpen(false);
      setResetUnlocked(false);
      setResetClickCount(0);
      setResetPassword("");
    } finally {
      setResetting(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">
        جاري التحميل...
      </div>
    );
  }

  if (!staffAuthenticated) {
    return <StaffLoginGate />;
  }

  const isDriver = activeStaff.role === "driver";
  const pendingRequests = isDriver ? [] : db.mealRequests.filter((r) => r.status === "pending");
  const pendingRenewals = isDriver ? [] : db.renewalRequests.filter((r) => r.status === "pending");
  const pendingDeliveryReturns =
    activeStaff.role === "admin"
      ? (db.deliveryOrders ?? []).filter(
          (o) => o.status === "returned" && o.returnApprovalStatus === "pending"
        )
      : [];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-72 bg-white border-b lg:border-b-0 lg:border-l border-slate-200 flex flex-col shrink-0 print:hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <Link href="/admin" className="flex items-center gap-3">
            <img
              src={db.themeSettings.logoUrl || "/logo.jpg"}
              alt={db.themeSettings.storeTitle}
              className="w-11 h-11 rounded-xl object-cover border border-amber-300/60 bg-black shrink-0"
            />
            <div>
              <div className="font-extrabold text-slate-900 leading-tight">
                {db.themeSettings.storeTitle}
              </div>
              <div className="text-xs text-slate-500">{db.themeSettings.storeTagline}</div>
            </div>
          </Link>
        </div>

        <Suspense fallback={<div className="p-4 text-xs text-slate-400">جاري التحميل...</div>}>
          <AdminSidebarNav />
        </Suspense>

        <div className="mt-auto p-4 border-t border-slate-100 hidden lg:flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => void logoutStaff()}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold text-xs transition-colors"
          >
            <LogOut className="w-4 h-4" />
            تسجيل خروج الموظف
          </button>

          {activeStaff.role === "admin" && (
            <button
              type="button"
              onClick={handleResetTriggerClick}
              title={
                resetUnlocked
                  ? "مفعّل — اضغط لفتح نافذة إعادة التعيين"
                  : `غير مفعّل — يتطلب 5 ضغطات بالماوس للتفعيل (${resetClickCount}/5)`
              }
              className={`flex items-center justify-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                resetUnlocked
                  ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                  : "border-slate-200 text-slate-400 bg-slate-50/50 cursor-default select-none"
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إعادة تعيين البيانات التجريبية</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Status Bar */}
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full">
            <Wifi className="w-3.5 h-3.5" />
            <span>
              {syncMode === "supabase"
                ? "متصل بقاعدة بيانات Supabase (مزامنة لحظية)"
                : "متزامن مع قاعدة بيانات الخادم المشتركة بين الأجهزة"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <LangToggleButton />
            <div className="text-xs bg-slate-100 px-3 py-1.5 rounded-lg font-bold text-slate-800">
              {activeStaff.fullName} —{" "}
              <span className="text-emerald-700">{ROLE_LABELS[activeStaff.role]}</span>
            </div>
            <button
              type="button"
              onClick={logoutStaff}
              className="lg:hidden text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1.5 rounded-lg"
            >
              خروج
            </button>
          </div>
        </header>

        {/* Pending Delivery Returns Notification Bar (Manager Only) */}
        {pendingDeliveryReturns.length > 0 && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-3.5 print:hidden">
            <div className="max-w-6xl mx-auto space-y-2.5">
              <div className="flex items-center gap-2 text-rose-900 font-extrabold text-sm">
                <RotateCcw className="w-4 h-4 text-rose-600" />
                <span>
                  طلبات مرتجع توصيل بانتظار تأكيد المدير لإرجاع الكمية لرصيد العميل ({pendingDeliveryReturns.length}):
                </span>
              </div>

              <div className="grid gap-2">
                {pendingDeliveryReturns.map((ord) => (
                  <div
                    key={ord.id}
                    className="bg-white border border-rose-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm text-xs"
                  >
                    <div>
                      <div className="font-extrabold text-slate-900">
                        {ord.orderNumber} — {ord.customerName} ({ord.itemsSummary})
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        الموصل: {ord.internalDriverName ?? ord.externalDriverName ?? "—"} • السبب:{" "}
                        <strong className="text-rose-800">{ord.deliveryNotes ?? "لم يستلم العميل"}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const res = approveDeliveryReturn(ord.id);
                          if (!res.ok) setRequestFeedback(res.error ?? "تعذر تأكيد المرتجع.");
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        تأكيد المرتجع وإرجاع الوجبة للعميل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = rejectDeliveryReturn(ord.id);
                          if (!res.ok) setRequestFeedback(res.error ?? "تعذر رفض المرتجع.");
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold"
                      >
                        رفض
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Pending Renewal Requests Notification Bar */}
        {pendingRenewals.length > 0 && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-3.5 print:hidden">
            <div className="max-w-6xl mx-auto space-y-2.5">
              <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-sm">
                <RefreshCw className="w-4 h-4 text-emerald-600" />
                <span>
                  طلبات تجديد اشتراك بانتظار تأكيد السداد وموافقة الموظف ({pendingRenewals.length}):
                </span>
              </div>

              <div className="grid gap-2.5">
                {pendingRenewals.map((req) => {
                  const customer = db.customers.find((c) => c.id === req.customerId);
                  const displayName =
                    req.isNewCustomer && req.newCustomerData
                      ? req.newCustomerData.fullName
                      : customer?.fullName ?? "عميل";
                  const displayPhone =
                    req.isNewCustomer && req.newCustomerData
                      ? req.newCustomerData.phone
                      : customer?.phone ?? "—";
                  const payState = renewalPayments[req.id] ?? {
                    paidAmount: req.onlinePaidAmount ?? 0,
                    method: "mada" as PaymentMethod,
                  };
                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-emerald-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="text-xs">
                        <div className="font-extrabold text-slate-900 flex flex-wrap items-center gap-2">
                          <span>
                            {displayName} — {req.packageName} ({req.discountedPrice ?? req.price} ر.س)
                          </span>
                          {req.couponCode && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-mono font-bold">
                              كوبون {req.couponCode} (خصم {req.discountAmount ?? 0} ر.س)
                            </span>
                          )}
                          {req.isNewCustomer && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                              تسجيل مشترك جديد
                            </span>
                          )}
                          {req.onlinePaymentRef && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              مدفوع إلكترونياً: {req.onlinePaymentRef}
                            </span>
                          )}
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          المدة: {req.durationDays} يوم • الجوال: {displayPhone}
                          {req.onlinePaymentMethod && ` • وسيلة الدفع: ${req.onlinePaymentMethod}`}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={req.price}
                          value={payState.paidAmount}
                          onChange={(e) =>
                            setRenewalPayments((prev) => ({
                              ...prev,
                              [req.id]: {
                                ...payState,
                                paidAmount: Math.max(0, Number(e.target.value)),
                              },
                            }))
                          }
                          title="المبلغ المدفوع (كامل أو جزئي)"
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold"
                        />
                        <select
                          value={payState.method}
                          onChange={(e) =>
                            setRenewalPayments((prev) => ({
                              ...prev,
                              [req.id]: {
                                ...payState,
                                method: e.target.value as PaymentMethod,
                              },
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                        >
                          <option value="mada">{PAYMENT_METHOD_LABELS.mada}</option>
                          <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                          <option value="transfer">{PAYMENT_METHOD_LABELS.transfer}</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const res = approveRenewalRequest(req.id, {
                              paidAmount: payState.paidAmount,
                              paymentMethod: payState.method,
                            });
                            if (!res.ok) setRequestFeedback(res.error ?? "تعذرت الموافقة");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          تأكيد السداد وتفعيل التجديد
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectRenewalRequest(req.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                        >
                          رفض
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Pending Meal Requests Notification Bar */}
        {pendingRequests.length > 0 && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3.5">
            <div className="max-w-6xl mx-auto space-y-2.5">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-sm">
                <Bell className="w-4 h-4 text-amber-600 animate-bounce" />
                <span>
                  طلبات صرف وجبات بانتظار موافقة الموظف ({pendingRequests.length}):
                </span>
              </div>

              {requestFeedback && (
                <div className="text-xs font-bold text-rose-700 bg-rose-100 px-3 py-1.5 rounded-lg">
                  {requestFeedback}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-2.5">
                {pendingRequests.map((req) => {
                  const customer = db.customers.find((c) => c.id === req.customerId);
                  const meal = db.meals.find((m) => m.id === req.mealId);
                  const reqImg =
                    (req.selectedOption
                      ? meal?.preparationOptionImages?.[req.selectedOption]?.[0] ??
                        db.preparationImages?.[req.selectedOption]?.[0]
                      : undefined) ?? meal?.imageUrl;
                  return (
                    <div
                      key={req.id}
                      className="bg-white border border-amber-200 rounded-xl p-3 flex items-center justify-between gap-3 shadow-sm"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {reqImg && (
                          <img
                            src={reqImg}
                            alt={req.selectedOption ?? meal?.name ?? "وجبة"}
                            className="w-12 h-12 rounded-xl object-cover border border-amber-200 shrink-0 bg-slate-50"
                          />
                        )}
                        <div className="text-xs min-w-0">
                          <div className="font-extrabold text-slate-900">
                            {customer?.fullName ?? "عميل"} — {meal?.name ?? "وجبة"} (×{req.quantity})
                          </div>
                          {req.selectedOption && (
                            <div className="mt-1 inline-block px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-[11px]">
                              نوع التحضير: {req.selectedOption}
                            </div>
                          )}
                          <div className="text-slate-500 mt-0.5">
                            {new Date(req.requestedAt).toLocaleTimeString("ar-SA")} • لن تُخصم إلا بعد
                            الموافقة
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const res = approveMealRequest(req.id);
                            if (!res.ok) setRequestFeedback(res.error ?? "تعذرت الموافقة");
                            else {
                              setRequestFeedback(null);
                              if (res.data) setApprovedMealInvoice(res.data);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          موافقة وخصم
                        </button>
                        <button
                          type="button"
                          onClick={() => rejectMealRequest(req.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <X className="w-3.5 h-3.5" />
                          رفض
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Page Header + Body */}
        <main className="flex-1 p-4 sm:p-6 pb-24 md:pb-8 max-w-6xl w-full mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">{title}</h1>
              {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
            </div>
            {action && <div>{action}</div>}
          </div>

          {children}
        </main>
      </div>

      <MobileBottomNav mode="admin" />

      {approvedMealInvoice && (
        <TaxInvoiceModal
          invoice={approvedMealInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setApprovedMealInvoice(null)}
        />
      )}

      <AccessibleModal
        open={resetModalOpen}
        onClose={() => {
          if (!resetting) {
            setResetModalOpen(false);
            setResetUnlocked(false);
            setResetClickCount(0);
            setResetPassword("");
            setResetPasswordError(null);
          }
        }}
        title="تأكيد إعادة تعيين البيانات التجريبية"
      >
        <div className="space-y-4 text-sm">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5 text-amber-950 text-xs leading-relaxed">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold mb-1">
                هل أنت متأكد من رغبتك في إعادة تعيين البيانات إلى الحالة التجريبية؟
              </p>
              <p>
                عند الضغط على <strong>موافق</strong>، سيقوم النظام أولاً بإنشاء{" "}
                <strong>نسخة احتياطية كاملة وتنزيلها في جهازك</strong> تلقائياً قبل استبدال
                البيانات الحالية، حتى تتمكن من استرجاعها في أي وقت.
              </p>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <label
              htmlFor="reset-admin-password"
              className="block font-bold text-slate-700"
            >
              كلمة مرور / رمز المدير السري لتأكيد العملية *
            </label>
            <input
              id="reset-admin-password"
              type="password"
              autoComplete="off"
              value={resetPassword}
              onChange={(e) => {
                setResetPassword(e.target.value);
                setResetPasswordError(null);
              }}
              placeholder="أدخل رمز المدير السري..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-center tracking-widest font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            {resetPasswordError && (
              <div className="text-rose-600 font-bold">{resetPasswordError}</div>
            )}
          </div>

          <div className="flex flex-wrap gap-2 justify-end pt-1">
            <button
              type="button"
              disabled={resetting}
              onClick={() => {
                setResetModalOpen(false);
                setResetUnlocked(false);
                setResetClickCount(0);
                setResetPassword("");
                setResetPasswordError(null);
              }}
              className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
            >
              إلغاء
            </button>
            <button
              type="button"
              disabled={resetting}
              onClick={() => void handleConfirmBackupAndReset()}
              className="min-h-11 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-4 h-4" />
              {resetting
                ? "جاري تنزيل النسخة وإعادة التعيين..."
                : "موافق — تنزيل نسخة احتياطية ثم إعادة التعيين"}
            </button>
          </div>
        </div>
      </AccessibleModal>
    </div>
  );
}
