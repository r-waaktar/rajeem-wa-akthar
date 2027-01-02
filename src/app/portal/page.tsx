"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  Smartphone,
  LogOut,
  Calendar,
  Utensils,
  RefreshCw,
  CheckCircle2,
  AlertOctagon,
  Plus,
  History,
  Clock,
  MessageCircle,
  User,
  FileText,
  Receipt,
  Gift,
  Share2,
  MessageSquare,
  Star,
  Send,
  UserPlus,
  CreditCard,
  KeyRound,
  AlertTriangle,
  Tag,
} from "lucide-react";
import { AccessibleModal } from "@/components/AccessibleModal";
import { TaxInvoiceModal, ReceiptVoucherModal } from "@/components/TaxInvoiceModal";
import { PortalPaymentModal } from "@/components/PortalPaymentModal";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { InstallAppBanner } from "@/components/InstallAppBanner";
import { useStore } from "@/lib/store";
import { useLang, LangToggleButton } from "@/lib/i18n";
import { resolveCouponDiscount } from "@/lib/validation";
import {
  ComplaintType,
  ReceiptVoucher,
  SubscriptionPackage,
  TaxInvoice,
} from "@/types/database";

export default function CustomerPortalPage() {
  const {
    db,
    hydrated,
    loggedCustomerId,
    loginCustomerWithPassword,
    setCustomerCredentials,
    logoutCustomer,
    requestMealSelection,
    requestSubscriptionRenewal,
    submitCustomerRegistration,
    submitComplaint,
    rateComplaintSolution,
    giftMealToFriend,
  } = useStore();

  const { t } = useLang();
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [identifier, setIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [registerSuccess, setRegisterSuccess] = useState<string | null>(null);

  const [regForm, setRegForm] = useState({
    fullName: "",
    nationalId: "",
    phone: "",
    email: "",
    username: "",
    password: "",
    notes: "",
    packageId: db.packages.find((p) => p.isActive)?.id ?? "",
    privacyAccepted: false,
    healthAccepted: false,
    marketingOptIn: false,
  });

  const [regCoupon, setRegCoupon] = useState("");
  const [renewCoupon, setRenewCoupon] = useState("");
  const [todayIso, setTodayIso] = useState("");
  const [mealOptionTarget, setMealOptionTarget] = useState<{
    mealId: string;
    mealName: string;
    options: string[];
    selected: string;
  } | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      setTodayIso(new Date().toISOString().slice(0, 10));
    });
  }, []);

  // Payment Gateway Modal target: either "register" or "renew"
  const [paymentTarget, setPaymentTarget] = useState<{
    mode: "register" | "renew";
    pkg: SubscriptionPackage;
    couponCode?: string;
    discountedPrice?: number;
    discountLabel?: string;
  } | null>(null);

  const [portalAlert, setPortalAlert] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwShow, setPwShow] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwConfirmStep, setPwConfirmStep] = useState(false);
  const [pwSaving, setPwSaving] = useState(false);
  const [viewInvoice, setViewInvoice] = useState<TaxInvoice | null>(null);
  const [viewVoucher, setViewVoucher] = useState<ReceiptVoucher | null>(null);
  const [giftMealId, setGiftMealId] = useState("");
  const [friendIdentifier, setFriendIdentifier] = useState("");
  const [giftDeliveryMode, setGiftDeliveryMode] = useState<"local" | "delivery">("local");
  const [giftDeliveryType, setGiftDeliveryType] = useState<"internal" | "external">("internal");
  const [giftDeliveryAddress, setGiftDeliveryAddress] = useState("");
  const [giftDeliveryNotes, setGiftDeliveryNotes] = useState("");

  // Complaints & Satisfaction state
  const [cmpType, setCmpType] = useState<ComplaintType>("complaint");
  const [cmpSubject, setCmpSubject] = useState("");
  const [cmpMessage, setCmpMessage] = useState("");
  const [ratingDrafts, setRatingDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});

  const loggedCustomer = useMemo(
    () => db.customers.find((c) => c.id === loggedCustomerId) ?? null,
    [db.customers, loggedCustomerId]
  );

  const activeSub = useMemo(
    () =>
      loggedCustomer
        ? db.subscriptions.find(
            (s) => s.customerId === loggedCustomer.id && s.status === "active"
          ) ?? null
        : null,
    [db.subscriptions, loggedCustomer]
  );

  const activeQuotas = useMemo(
    () => (activeSub ? db.quotas.filter((q) => q.subscriptionId === activeSub.id) : []),
    [db.quotas, activeSub]
  );

  const activeSelections = useMemo(
    () =>
      activeSub
        ? db.selections.filter((s) => s.subscriptionId === activeSub.id)
        : [],
    [db.selections, activeSub]
  );

  const customerPendingRequests = useMemo(
    () =>
      activeSub
        ? db.mealRequests.filter(
            (r) => r.subscriptionId === activeSub.id && r.status === "pending"
          )
        : [],
    [db.mealRequests, activeSub]
  );

  const customerPendingRenewals = useMemo(
    () =>
      loggedCustomer
        ? db.renewalRequests.filter(
            (r) => r.customerId === loggedCustomer.id && r.status === "pending"
          )
        : [],
    [db.renewalRequests, loggedCustomer]
  );

  const customerInvoices = useMemo(
    () =>
      loggedCustomer
        ? db.taxInvoices.filter((inv) => inv.customerId === loggedCustomer.id)
        : [],
    [db.taxInvoices, loggedCustomer]
  );

  const customerVouchers = useMemo(
    () =>
      loggedCustomer
        ? db.receiptVouchers.filter((rv) => rv.customerId === loggedCustomer.id)
        : [],
    [db.receiptVouchers, loggedCustomer]
  );

  const customerComplaints = useMemo(
    () =>
      loggedCustomer
        ? db.complaints.filter((c) => c.customerId === loggedCustomer.id)
        : [],
    [db.complaints, loggedCustomer]
  );

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const idVal = identifier.trim();
    if (!idVal || !loginPassword) {
      setAuthError("يرجى إدخال اسم المستخدم (أو البريد/الجوال) وكلمة المرور.");
      return;
    }
    setAuthSubmitting(true);
    try {
      const res = await loginCustomerWithPassword(idVal, loginPassword);
      if (!res.ok) {
        setAuthError(res.error ?? "بيانات الدخول أو كلمة المرور غير صحيحة.");
        return;
      }
      setLoginPassword("");
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRequestMeal = async (mealId: string, chosenOption?: string) => {
    if (!activeSub || !loggedCustomer) return;
    const meal = db.meals.find((m) => m.id === mealId);
    const hiddenPreps = db.hiddenPreparationTypes ?? [];
    const activeOptions = (meal?.preparationOptions ?? []).filter(
      (opt) => !hiddenPreps.includes(opt)
    );
    if (!chosenOption && activeOptions.length > 0) {
      setMealOptionTarget({
        mealId,
        mealName: meal?.name ?? "وجبة",
        options: activeOptions,
        selected: activeOptions[0],
      });
      return;
    }
    const res = await requestMealSelection(
      activeSub.id,
      loggedCustomer.id,
      mealId,
      1,
      chosenOption
    );
    if (!res.ok) {
      setPortalAlert({ type: "err", text: res.error ?? "تعذر إرسال طلب الوجبة." });
    } else {
      const mealName = meal?.name ?? "الوجبة";
      setPortalAlert({
        type: "ok",
        text: `تم إرسال طلب صرف وجبة "${mealName}${chosenOption ? ` (${chosenOption})` : ""}" للموظف. سيتم خصمها من رصيدك فور موافقة الموظف.`,
      });
    }
  };

  const handleRenewPackage = async (packageId: string) => {
    if (!loggedCustomer) return;
    const pkg = db.packages.find((p) => p.id === packageId && p.isActive);
    if (!pkg) return;

    const couponRes = renewCoupon.trim()
      ? resolveCouponDiscount(db.promotions, renewCoupon, pkg.price, todayIso || undefined)
      : null;
    if (renewCoupon.trim() && couponRes && !couponRes.ok) {
      setPortalAlert({ type: "err", text: couponRes.error ?? "كود الكوبون غير صالح." });
      return;
    }

    if (db.paymentGateway.isEnabled) {
      setPaymentTarget({
        mode: "renew",
        pkg,
        couponCode: couponRes?.ok ? couponRes.couponCode : undefined,
        discountedPrice: couponRes?.ok ? couponRes.discountedPrice : pkg.price,
        discountLabel: couponRes?.ok ? couponRes.discountLabel : undefined,
      });
      return;
    }

    const res = await requestSubscriptionRenewal(
      loggedCustomer.id,
      packageId,
      undefined,
      couponRes?.ok ? couponRes.couponCode : undefined
    );
    if (!res.ok) {
      setPortalAlert({ type: "err", text: res.error ?? "تعذر إرسال طلب التجديد." });
    } else {
      setRenewCoupon("");
      setPortalAlert({
        type: "ok",
        text: "تم إرسال طلب تجديد الاشتراك بنجاح، وسيتم تفعيله فور تأكيد السداد وموافقة الموظف.",
      });
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">
        جاري التحميل...
      </div>
    );
  }

  const restaurantWa = db.restaurantWhatsapp.replace(/[^\d]/g, "");

  return (
    <div className="min-h-screen luxury-gradient-bg">
      {/* Header - Customer Only (No Admin Link) */}
      <header className="bg-white/80 backdrop-blur-md border-b border-amber-500/20 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={db.themeSettings.logoUrl || "/logo.jpg"}
              alt={db.themeSettings.storeTitle}
              className="w-10 h-10 rounded-xl object-cover border border-amber-300/60 bg-black shrink-0"
            />
            <div>
              <div className="font-extrabold text-slate-900 text-sm">
                {db.themeSettings.storeTitle}
              </div>
              <div className="text-[11px] text-slate-500">{db.themeSettings.storeTagline}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <LangToggleButton />
            {loggedCustomer && (
              <button
                type="button"
                onClick={() => {
                  void logoutCustomer();
                  setPortalAlert(null);
                }}
                className="min-h-11 text-xs font-bold text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {t("تسجيل الخروج", "Sign Out")}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="mb-5">
          <InstallAppBanner />
        </div>
        {!loggedCustomer ? (
          <div className="max-w-lg mx-auto glass-card rounded-3xl p-6">
            {/* Switch between Login & New Customer Registration */}
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl mb-6">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("login");
                  setAuthError(null);
                  setRegisterSuccess(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                  authTab === "login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                <Smartphone className="w-4 h-4" />
                تسجيل دخول مشترك
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("register");
                  setAuthError(null);
                }}
                className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 ${
                  authTab === "register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600"
                }`}
              >
                <UserPlus className="w-4 h-4" />
                تسجيل مشترك جديد
              </button>
            </div>

            {authError && (
              <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3.5 py-2.5 rounded-xl">
                {authError}
              </div>
            )}

            {registerSuccess && (
              <div className="mb-4 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold px-3.5 py-3 rounded-xl flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{registerSuccess}</span>
              </div>
            )}

            {authTab === "register" ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAuthError(null);
                  setRegisterSuccess(null);
                  if (!regForm.fullName.trim() || !regForm.phone.trim()) {
                    setAuthError("يرجى إدخال الاسم الكامل ورقم الجوال.");
                    return;
                  }
                  if (regForm.password.trim().length < 4) {
                    setAuthError("يرجى إدخال كلمة مرور من 4 خانات/أحرف على الأقل.");
                    return;
                  }
                  if (!regForm.privacyAccepted) {
                    setAuthError("يجب الموافقة على سياسة الخصوصية وشروط الاشتراك للمتابعة.");
                    return;
                  }
                  if (regForm.notes.trim() && !regForm.healthAccepted) {
                    setAuthError("يرجى الموافقة على حفظ الملاحظات الغذائية والحساسية لتخصيص وجباتك.");
                    return;
                  }
                  const chosenPkg = db.packages.find(
                    (p) => p.id === (regForm.packageId || db.packages[0]?.id) && p.isActive
                  );
                  if (!chosenPkg) {
                    setAuthError("يرجى اختيار باقة اشتراك متاحة.");
                    return;
                  }
                  const regCouponRes = regCoupon.trim()
                    ? resolveCouponDiscount(
                        db.promotions,
                        regCoupon,
                        chosenPkg.price,
                        todayIso || undefined
                      )
                    : null;
                  if (regCoupon.trim() && regCouponRes && !regCouponRes.ok) {
                    setAuthError(regCouponRes.error ?? "كود الكوبون غير صالح.");
                    return;
                  }
                  if (db.paymentGateway.isEnabled) {
                    setPaymentTarget({
                      mode: "register",
                      pkg: chosenPkg,
                      couponCode: regCouponRes?.ok ? regCouponRes.couponCode : undefined,
                      discountedPrice: regCouponRes?.ok
                        ? regCouponRes.discountedPrice
                        : chosenPkg.price,
                      discountLabel: regCouponRes?.ok
                        ? regCouponRes.discountLabel
                        : undefined,
                    });
                    return;
                  }
                  setAuthSubmitting(true);
                  try {
                    const res = await submitCustomerRegistration({
                      fullName: regForm.fullName,
                      nationalId: regForm.nationalId,
                      phone: regForm.phone,
                      email: regForm.email,
                      username: regForm.username,
                      password: regForm.password,
                      notes: regForm.notes,
                      packageId: chosenPkg.id,
                      couponCode: regCouponRes?.ok ? regCouponRes.couponCode : undefined,
                      privacyAccepted: regForm.privacyAccepted,
                      healthAccepted: regForm.healthAccepted,
                      marketingOptIn: regForm.marketingOptIn,
                    });
                    if (!res.ok) setAuthError(res.error ?? "تعذر إرسال طلب التسجيل.");
                    else {
                      setRegisterSuccess(
                        "تم إرسال طلب اشتراكك بنجاح! يمكنك الدخول بعد موافقة المطعم باستخدام بريدك/اسم المستخدم أو رقم الجوال وكلمة المرور."
                      );
                      setRegCoupon("");
                      setRegForm({
                        ...regForm,
                        fullName: "",
                        nationalId: "",
                        phone: "",
                        email: "",
                        username: "",
                        password: "",
                        notes: "",
                        privacyAccepted: false,
                        healthAccepted: false,
                        marketingOptIn: false,
                      });
                    }
                  } finally {
                    setAuthSubmitting(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="text-center mb-2">
                  <h1 className="text-lg font-extrabold text-slate-900">
                    تسجيل اشتراك جديد في رجيم وأكثر
                  </h1>
                  <p className="text-xs text-slate-600 mt-0.5">
                    أدخل بياناتك واختر الباقة؛ يتفعل الاشتراك بعد تأكيد السداد وموافقة المطعم
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-fullname" className="block text-xs font-semibold text-slate-700 mb-1">
                      الاسم الكامل *
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      autoComplete="name"
                      value={regForm.fullName}
                      onChange={(e) => setRegForm((f) => ({ ...f, fullName: e.target.value }))}
                      placeholder="مثال: محمد عبدالله السالم"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      رقم الجوال *
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      required
                      autoComplete="tel"
                      value={regForm.phone}
                      onChange={(e) => setRegForm((f) => ({ ...f, phone: e.target.value }))}
                      placeholder="05XXXXXXXX"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-nid" className="block text-xs font-semibold text-slate-700 mb-1">
                      رقم الهوية الوطنية (اختياري)
                    </label>
                    <input
                      id="reg-nid"
                      type="text"
                      inputMode="numeric"
                      value={regForm.nationalId}
                      onChange={(e) => setRegForm((f) => ({ ...f, nationalId: e.target.value }))}
                      placeholder="10XXXXXXXX"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      البريد الإلكتروني أو اسم المستخدم (اختياري)
                    </label>
                    <input
                      id="reg-email"
                      type="text"
                      autoComplete="username"
                      value={regForm.email}
                      onChange={(e) =>
                        setRegForm((f) => ({ ...f, email: e.target.value, username: e.target.value }))
                      }
                      placeholder="name@example.com أو username"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-slate-700 mb-1">
                      كلمة المرور للدخول *
                    </label>
                    <input
                      id="reg-password"
                      type="password"
                      required
                      minLength={4}
                      autoComplete="new-password"
                      value={regForm.password}
                      onChange={(e) => setRegForm((f) => ({ ...f, password: e.target.value }))}
                      placeholder="4 خانات أو أكثر"
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="reg-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                      ملاحظات غذائية أو حساسية (اختياري)
                    </label>
                    <input
                      id="reg-notes"
                      type="text"
                      value={regForm.notes}
                      onChange={(e) => setRegForm((f) => ({ ...f, notes: e.target.value }))}
                      placeholder="حساسية طعام أو تفضيلات..."
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-base"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    اختر الباقة المناسبة *
                  </span>
                  <div className="space-y-2">
                    {db.packages
                      .filter((p) => p.isActive)
                      .map((pkg) => {
                        const selected = (regForm.packageId || db.packages[0]?.id) === pkg.id;
                        return (
                          <label
                            key={pkg.id}
                            className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                              selected
                                ? "border-teal-500 bg-teal-50/70"
                                : "border-slate-200 bg-slate-50/50"
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="radio"
                                name="regPackage"
                                checked={selected}
                                onChange={() => setRegForm((f) => ({ ...f, packageId: pkg.id }))}
                                className="accent-teal-600"
                              />
                              <div>
                                <div className="text-xs font-extrabold text-slate-900">
                                  {pkg.name}
                                </div>
                                <div className="text-[11px] text-slate-600">
                                  {pkg.totalMeals} وجبة • {pkg.durationDays} يوم
                                </div>
                              </div>
                            </div>
                            <span className="text-sm font-extrabold text-teal-700 shrink-0">
                              {pkg.price} ر.س
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>

                {/* Coupon Input for Registration */}
                {(() => {
                  const chosenPkg = db.packages.find(
                    (p) => p.id === (regForm.packageId || db.packages[0]?.id) && p.isActive
                  );
                  const regCouponRes =
                    regCoupon.trim() && chosenPkg
                      ? resolveCouponDiscount(
                          db.promotions,
                          regCoupon,
                          chosenPkg.price,
                          todayIso || undefined
                        )
                      : null;
                  return (
                    <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2">
                      <label
                        htmlFor="reg-coupon"
                        className="text-xs font-bold text-amber-900 flex items-center gap-1.5"
                      >
                        <Tag className="w-3.5 h-3.5 text-amber-600" />
                        هل لديك كوبون خصم؟ (اختياري)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="reg-coupon"
                          type="text"
                          dir="ltr"
                          value={regCoupon}
                          onChange={(e) => setRegCoupon(e.target.value.toUpperCase())}
                          placeholder="مثال: WELCOME15"
                          className="flex-1 px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm font-mono uppercase tracking-wider"
                        />
                        {regCoupon.trim() && (
                          <button
                            type="button"
                            onClick={() => setRegCoupon("")}
                            className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
                          >
                            مسح
                          </button>
                        )}
                      </div>
                      {regCouponRes?.ok && chosenPkg && (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-lg px-3 py-2 font-bold">
                          <span>
                            تم تطبيق الكوبون ({regCouponRes.discountLabel}) — خصم{" "}
                            {regCouponRes.discountAmount} ر.س
                          </span>
                          <span>
                            <span className="line-through text-slate-400 font-normal ml-1.5">
                              {chosenPkg.price} ر.س
                            </span>
                            <span className="text-emerald-700 font-extrabold">
                              {regCouponRes.discountedPrice} ر.س
                            </span>
                          </span>
                        </div>
                      )}
                      {regCoupon.trim() && regCouponRes && !regCouponRes.ok && (
                        <div className="text-xs text-rose-600 font-semibold">
                          {regCouponRes.error}
                        </div>
                      )}
                    </div>
                  );
                })()}

                <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-700">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={regForm.privacyAccepted}
                      onChange={(e) =>
                        setRegForm((f) => ({ ...f, privacyAccepted: e.target.checked }))
                      }
                      className="mt-0.5 accent-teal-600 w-4 h-4 shrink-0"
                    />
                    <span>
                      أوافق على{" "}
                      <Link href="/privacy" target="_blank" className="text-teal-700 font-bold underline">
                        سياسة الخصوصية وحماية البيانات (PDPL)
                      </Link>{" "}
                      وشروط الاشتراك *
                    </span>
                  </label>

                  {regForm.notes.trim().length > 0 && (
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={regForm.healthAccepted}
                        onChange={(e) =>
                          setRegForm((f) => ({ ...f, healthAccepted: e.target.checked }))
                        }
                        className="mt-0.5 accent-teal-600 w-4 h-4 shrink-0"
                      />
                      <span>
                        أوافق صراحة على معالجة ملاحظاتي الغذائية والحساسية لغرض تخصيص وجباتي *
                      </span>
                    </label>
                  )}

                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={regForm.marketingOptIn}
                      onChange={(e) =>
                        setRegForm((f) => ({ ...f, marketingOptIn: e.target.checked }))
                      }
                      className="mt-0.5 accent-teal-600 w-4 h-4 shrink-0"
                    />
                    <span>أوافق على استلام العروض الترويجية والموسمية عبر واتساب (اختياري)</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="min-h-11 w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <CreditCard className="w-4 h-4" />
                  {db.paymentGateway.isEnabled
                    ? "المتابعة لاختيار وسيلة الدفع وإرسال الطلب"
                    : "إرسال طلب الاشتراك للمطعم"}
                </button>
              </form>
            ) : (
              <>
                <div className="text-center mb-5">
                  <h1 className="text-xl font-extrabold text-slate-900">
                    تسجيل دخول المشتركين
                  </h1>
                  <p className="text-xs text-slate-600 mt-1">
                    أدخل البريد الإلكتروني أو اسم المستخدم أو رقم الجوال مع كلمة المرور
                  </p>
                </div>
                <form onSubmit={handleCustomerLogin} className="space-y-4">
                  <div>
                    <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-700 mb-1">
                      البريد الإلكتروني / اسم المستخدم / رقم الجوال
                    </label>
                    <input
                      id="login-identifier"
                      type="text"
                      required
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="05XXXXXXXX أو name@example.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                        كلمة المرور
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        className="text-[11px] font-bold text-teal-700 hover:underline"
                      >
                        {showLoginPassword ? "إخفاء" : "إظهار"}
                      </button>
                    </div>
                    <input
                      id="login-password"
                      type={showLoginPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="أدخل كلمة المرور"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="min-h-11 w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {authSubmitting ? "جاري تسجيل الدخول..." : "تسجيل الدخول"}
                  </button>

                  {restaurantWa && (
                    <a
                      href={`https://wa.me/${restaurantWa}?text=${encodeURIComponent(
                        `مرحباً فريق ${db.themeSettings.storeTitle}، أرغب في تعيين أو استعادة كلمة المرور لحسابي (${identifier || "مشترك"}).`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full py-2 rounded-xl bg-green-50 border border-green-200 text-green-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      نسيت كلمة المرور أو لم تعيّنها؟ تواصل عبر واتساب المطعم
                    </a>
                  )}
                </form>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Customer Welcome Card */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {loggedCustomer.imageUrl ? (
                  <img
                    src={loggedCustomer.imageUrl}
                    alt={loggedCustomer.fullName}
                    className="w-14 h-14 rounded-2xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900">
                    مرحباً، {loggedCustomer.fullName}
                  </h1>
                  <div className="text-xs text-slate-500 mt-1">
                    الهوية: {loggedCustomer.nationalId || "—"} • الجوال:{" "}
                    {loggedCustomer.phone}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                      setPwError(null);
                      setPwConfirmStep(false);
                      setPwModalOpen(true);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-lg cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    تغيير كلمة المرور
                  </button>
                </div>
              </div>
              {activeSub && (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold bg-teal-50 text-teal-800 px-3.5 py-2 rounded-xl">
                    <Calendar className="w-4 h-4" />
                    ينتهي اشتراكك في {activeSub.endDate} ({activeSub.durationDays} يوم إجمالاً)
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById("portal-packages")
                        ?.scrollIntoView({ behavior: "smooth" })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm"
                  >
                    <Plus className="w-4 h-4" />
                    إضافة اشتراك جديد
                  </button>
                </div>
              )}
            </div>

            {portalAlert && (
              <div
                className={`px-4 py-3.5 rounded-2xl border flex items-center gap-3 text-sm font-bold ${
                  portalAlert.type === "err"
                    ? "bg-rose-50 border-rose-300 text-rose-800"
                    : "bg-emerald-50 border-emerald-300 text-emerald-800"
                }`}
              >
                {portalAlert.type === "err" ? (
                  <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
                <span>{portalAlert.text}</span>
              </div>
            )}

            {/* Active Subscription & Quotas */}
            {activeSub ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                  <div>
                    <h2 className="font-bold text-slate-900 flex items-center gap-2">
                      <Utensils className="w-5 h-5 text-teal-600" />
                      تفاصيل اشتراكك الحالي: {activeSub.packageName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      البداية: {activeSub.startDate} • الانتهاء: {activeSub.endDate}
                    </p>
                  </div>
                  <div className="text-sm font-extrabold text-teal-700 bg-teal-50 px-3.5 py-1.5 rounded-xl">
                    المتبقي:{" "}
                    {activeQuotas.reduce(
                      (acc, q) => acc + Math.max(0, q.allowedCount - q.usedCount),
                      0
                    )}{" "}
                    من {activeQuotas.reduce((acc, q) => acc + q.allowedCount, 0)} وجبة
                  </div>
                </div>

                {/* Progress Bars: Remaining Meals & Days */}
                {(() => {
                  const totalAllowedMeals = activeQuotas.reduce((acc, q) => acc + q.allowedCount, 0);
                  const totalRemMeals = activeQuotas.reduce(
                    (acc, q) => acc + Math.max(0, q.allowedCount - q.usedCount),
                    0
                  );
                  const mealsPct =
                    totalAllowedMeals > 0 ? Math.round((totalRemMeals / totalAllowedMeals) * 100) : 0;

                  const todayIso = new Date().toISOString().slice(0, 10);
                  const endMs = new Date(`${activeSub.endDate}T00:00:00`).getTime();
                  const nowMs = new Date(`${todayIso}T00:00:00`).getTime();
                  const remDays =
                    Number.isNaN(endMs) || Number.isNaN(nowMs)
                      ? 0
                      : Math.max(0, Math.round((endMs - nowMs) / 86400000));
                  const daysPct =
                    activeSub.durationDays > 0
                      ? Math.min(100, Math.round((remDays / activeSub.durationDays) * 100))
                      : 0;

                  return (
                    <div className="grid sm:grid-cols-2 gap-3 bg-slate-50/80 border border-slate-100 rounded-xl p-3.5">
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1.5">
                          <span className="text-slate-600">رصيد الوجبات المتبقي</span>
                          <span className="text-teal-700">
                            {totalRemMeals} / {totalAllowedMeals} ({mealsPct}%)
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full bg-teal-600 rounded-full transition-all"
                            style={{ width: `${mealsPct}%` }}
                          />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1.5">
                          <span className="text-slate-600">المدة المتبقية</span>
                          <span className={remDays <= 3 ? "text-amber-700" : "text-emerald-700"}>
                            {remDays} يوم من {activeSub.durationDays} يوم
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              remDays <= 3 ? "bg-amber-500" : "bg-emerald-600"
                            }`}
                            style={{ width: `${daysPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Pending Requests Notice */}
                {customerPendingRequests.length > 0 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-amber-600" />
                      طلبات وجبات بانتظار موافقة موظف المطعم ({customerPendingRequests.length}):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {customerPendingRequests.map((req) => {
                        const meal = db.meals.find((m) => m.id === req.mealId);
                        return (
                          <span
                            key={req.id}
                            className="bg-white border border-amber-200 px-2.5 py-1 rounded-lg font-semibold"
                          >
                            {meal?.name ?? "وجبة"} (قيد المراجعة)
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  {activeQuotas.map((q) => {
                    const meal = db.meals.find((m) => m.id === q.mealId);
                    const pendingForMeal = customerPendingRequests
                      .filter((r) => r.mealId === q.mealId)
                      .reduce((acc, r) => acc + r.quantity, 0);
                    const remaining = Math.max(
                      0,
                      q.allowedCount - q.usedCount - pendingForMeal
                    );
                    const exhausted = remaining === 0;

                    return (
                      <div
                        key={q.id}
                        className={`rounded-xl border p-4 ${
                          exhausted
                            ? "bg-rose-50/50 border-rose-200"
                            : "bg-slate-50 border-slate-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {meal?.imageUrl && (
                              <img
                                src={meal.imageUrl}
                                alt={meal.name}
                                className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0"
                              />
                            )}
                            <div>
                              <div className="font-bold text-slate-900">
                                {meal?.name ?? "وجبة"}
                              </div>
                              <div className="text-xs text-slate-500">
                                الوزن: {q.weightGrams} جم
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                              exhausted
                                ? "bg-rose-100 text-rose-800"
                                : "bg-teal-100 text-teal-800"
                            }`}
                          >
                            {exhausted ? "مكتمل" : `متبقي ${remaining}`}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                          <span>
                            المصروف: <strong>{q.usedCount}</strong> من{" "}
                            <strong>{q.allowedCount}</strong>
                            {pendingForMeal > 0 && (
                              <span className="text-amber-700 mr-1">
                                ({pendingForMeal} بانتظار الموافقة)
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRequestMeal(q.mealId)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-bold ${
                              exhausted
                                ? "bg-rose-100 text-rose-700"
                                : "bg-teal-600 hover:bg-teal-700 text-white"
                            }`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            طلب صرف وجبة
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {activeSelections.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5 mb-2">
                      <History className="w-4 h-4 text-teal-600" />
                      سجل الوجبات والحركات (المصروفة / المسترجعة / المستبدلة / المهداة)
                    </h3>
                    <div className="space-y-2">
                      {activeSelections.map((sel) => {
                        const meal = db.meals.find((m) => m.id === sel.mealId);
                        const isRefund = sel.recordedBy.startsWith("استرجاع");
                        const isSwap = sel.recordedBy.startsWith("استبدال");
                        const isGift =
                          sel.recordedBy.startsWith("إهداء") ||
                          sel.recordedBy.startsWith("هدية");

                        const badge = isRefund
                          ? { label: "مسترجعة", cls: "bg-amber-100 text-amber-800" }
                          : isSwap
                          ? { label: "مستبدلة", cls: "bg-teal-100 text-teal-800" }
                          : isGift
                          ? { label: "مهداة", cls: "bg-purple-100 text-purple-800" }
                          : { label: "مصروفة", cls: "bg-emerald-100 text-emerald-800" };

                        return (
                          <div
                            key={sel.id}
                            className="text-xs flex flex-wrap items-center justify-between gap-2 text-slate-600 bg-slate-50 border border-slate-100 px-3 py-2.5 rounded-xl"
                          >
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-slate-900">
                                  {meal?.name ?? "وجبة"} (×{sel.quantity})
                                </span>
                                <span
                                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              {sel.notes && (
                                <div className="text-[11px] text-slate-600">{sel.notes}</div>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 text-left">
                              <div>{sel.recordedBy}</div>
                              <div>{new Date(sel.selectedAt).toLocaleString("ar-SA")}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 text-sm text-amber-900 font-semibold">
                لا يوجد لديك اشتراك نشط حالياً. يمكنك اختيار إحدى الباقات أدناه لتجديد اشتراكك فوراً.
              </div>
            )}

            {/* Gift Meal to Friend + Share Store Link */}
            <div className="grid md:grid-cols-2 gap-4">
              {activeSub && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!loggedCustomer) return;
                    const chosenMealId =
                      giftMealId ||
                      activeQuotas.find((q) => q.allowedCount - q.usedCount > 0)?.mealId ||
                      "";
                    if (!chosenMealId) {
                      setPortalAlert({ type: "err", text: "لا توجد وجبات متاحة للإهداء." });
                      return;
                    }
                    const res = await giftMealToFriend({
                      senderCustomerId: loggedCustomer.id,
                      senderSubscriptionId: activeSub.id,
                      mealId: chosenMealId,
                      friendIdentifier,
                      delivery:
                        giftDeliveryMode === "delivery"
                          ? {
                              deliveryType: giftDeliveryType,
                              deliveryAddress: giftDeliveryAddress,
                              deliveryNotes: giftDeliveryNotes,
                            }
                          : undefined,
                    });
                    if (!res.ok) {
                      setPortalAlert({ type: "err", text: res.error ?? "تعذر إرسال الإهداء." });
                    } else {
                      setFriendIdentifier("");
                      setGiftDeliveryMode("local");
                      setGiftDeliveryAddress("");
                      setGiftDeliveryNotes("");
                      setPortalAlert({
                        type: "ok",
                        text:
                          giftDeliveryMode === "delivery"
                            ? "تم إهداء الوجبة وإرسال طلب التوصيل إلى لوحة الموصل بنجاح!"
                            : "تم إهداء الوجبة لصديقك المشترك وإضافتها لاشتراكه بنجاح!",
                      });
                    }
                  }}
                  className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                >
                  <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                    <Gift className="w-5 h-5 text-teal-600" />
                    إهداء وجبة لصديق مشترك
                  </h2>
                  <p className="text-xs text-slate-500">
                    اختر وجبة من رصيدك المتبقي وأهدِها لأي مشترك آخر في رجيم وأكثر عبر رقم جواله
                    أو هويته.
                  </p>
                  <select
                    value={giftMealId}
                    onChange={(e) => setGiftMealId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                  >
                    <option value="">— اختر الوجبة للإهداء —</option>
                    {activeQuotas
                      .filter((q) => q.allowedCount - q.usedCount > 0)
                      .map((q) => {
                        const meal = db.meals.find((m) => m.id === q.mealId);
                        return (
                          <option key={q.mealId} value={q.mealId}>
                            {meal?.name ?? "وجبة"} (متبقي {q.allowedCount - q.usedCount})
                          </option>
                        );
                      })}
                  </select>
                  <input
                    type="text"
                    value={friendIdentifier}
                    onChange={(e) => setFriendIdentifier(e.target.value)}
                    placeholder="رقم جوال الصديق أو رقم هويته..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />

                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => setGiftDeliveryMode("local")}
                        className={`py-2 rounded-xl font-bold border ${
                          giftDeliveryMode === "local"
                            ? "bg-teal-600 text-white border-teal-600"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        محلي (استلام من المطعم)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGiftDeliveryMode("delivery")}
                        className={`py-2 rounded-xl font-bold border ${
                          giftDeliveryMode === "delivery"
                            ? "bg-teal-600 text-white border-teal-600"
                            : "bg-slate-50 text-slate-700 border-slate-200"
                        }`}
                      >
                        توصيل
                      </button>
                    </div>

                    {giftDeliveryMode === "delivery" && (
                      <div className="space-y-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setGiftDeliveryType("internal")}
                            className={`py-1.5 rounded-lg font-bold border ${
                              giftDeliveryType === "internal"
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : "bg-white text-slate-700 border-slate-200"
                            }`}
                          >
                            توصيل سيارة المحل
                          </button>
                          <button
                            type="button"
                            onClick={() => setGiftDeliveryType("external")}
                            className={`py-1.5 rounded-lg font-bold border ${
                              giftDeliveryType === "external"
                                ? "bg-amber-600 text-white border-amber-600"
                                : "bg-white text-slate-700 border-slate-200"
                            }`}
                          >
                            توصيل خارجي
                          </button>
                        </div>
                        <input
                          type="text"
                          required
                          value={giftDeliveryAddress}
                          onChange={(e) => setGiftDeliveryAddress(e.target.value)}
                          placeholder="عنوان توصيل الهدية للصديق *..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                        <input
                          type="text"
                          value={giftDeliveryNotes}
                          onChange={(e) => setGiftDeliveryNotes(e.target.value)}
                          placeholder="ملاحظات التوصيل (اختياري)..."
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                        />
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    إهداء الوجبة الآن
                  </button>
                </form>
              )}

              <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between space-y-3">
                <div>
                  <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                    <Share2 className="w-5 h-5 text-green-600" />
                    شارك رابط المتجر مع أصدقائك
                  </h2>
                  <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                    ادعُ أصدقاءك للاشتراك في وجبات مطعم رجيم وأكثر الصحية عبر إرسال رابط البوابة
                    مباشرة في الواتساب.
                  </p>
                </div>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `أنصحك بتجربة اشتراكات مطعم رجيم وأكثر للوجبات الصحية! يمكنك استعراض الباقات والاشتراك عبر الرابط: ${
                      typeof window !== "undefined" ? window.location.origin + "/portal" : ""
                    }`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <MessageCircle className="w-4 h-4" />
                  إرسال رابط المتجر لصديق عبر واتساب
                </a>
              </div>
            </div>

            {/* Renew Subscription Section */}
            <div id="portal-packages" className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-teal-600" />
                  {activeSub
                    ? "إضافة اشتراك جديد / تجديد الاشتراك"
                    : "تجديد الاشتراك واختيار الباقة المناسبة"}
                </h2>

                {restaurantWa && (
                  <a
                    href={`https://wa.me/${restaurantWa}?text=${encodeURIComponent(
                      `مرحباً مطعم رجيم وأكثر، أنا العميل ${loggedCustomer.fullName} (جوال: ${loggedCustomer.phone}) وأرغب بالاستفسار عن تجديد اشتراكي.`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold"
                  >
                    <MessageCircle className="w-4 h-4" />
                    تواصل للتجديد عبر واتساب
                  </a>
                )}
              </div>

              {activeSub && (() => {
                const todayIso = new Date().toISOString().slice(0, 10);
                const endMs = new Date(`${activeSub.endDate}T00:00:00`).getTime();
                const nowMs = new Date(`${todayIso}T00:00:00`).getTime();
                const remDays =
                  Number.isNaN(endMs) || Number.isNaN(nowMs)
                    ? 0
                    : Math.max(0, Math.round((endMs - nowMs) / 86400000));
                return (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-xs font-bold text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>
                      لديك اشتراك فعال حالياً متبقٍ فيه {remDays} يوم (ينتهي في{" "}
                      {activeSub.endDate}). عند طلب إضافة اشتراك جديد ستُضاف مدته فوق
                      المدة المتبقية تلقائياً بعد سداد المبلغ وموافقة المطعم.
                    </span>
                  </div>
                );
              })()}

              {customerPendingRenewals.length > 0 && (
                <div className="bg-teal-50 border border-teal-200 rounded-xl p-3.5 text-xs font-bold text-teal-900 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-teal-600 shrink-0" />
                  <span>
                    طلب التجديد الخاص بك ({customerPendingRenewals[0].packageName}) بانتظار تأكيد
                    السداد وموافقة الموظف.
                  </span>
                </div>
              )}

              {/* Coupon Input for Renewal */}
              {(() => {
                const samplePkg = db.packages.find((p) => p.isActive);
                const renewCouponRes =
                  renewCoupon.trim() && samplePkg
                    ? resolveCouponDiscount(
                        db.promotions,
                        renewCoupon,
                        samplePkg.price,
                        todayIso || undefined
                      )
                    : null;
                return (
                  <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label
                        htmlFor="renew-coupon"
                        className="text-xs font-bold text-amber-900 flex items-center gap-1.5"
                      >
                        <Tag className="w-3.5 h-3.5 text-amber-600" />
                        كوبون خصم عند التجديد (اختياري)
                      </label>
                      {renewCouponRes?.ok && (
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                          تم تطبيق الكوبون ({renewCouponRes.discountLabel}) — الأسعار محدثة أدناه
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 max-w-md">
                      <input
                        id="renew-coupon"
                        type="text"
                        dir="ltr"
                        value={renewCoupon}
                        onChange={(e) => setRenewCoupon(e.target.value.toUpperCase())}
                        placeholder="أدخل رمز الكوبون مثل: WELCOME15"
                        className="flex-1 px-3 py-2 rounded-xl border border-amber-200 bg-white text-sm font-mono uppercase tracking-wider"
                      />
                      {renewCoupon.trim() && (
                        <button
                          type="button"
                          onClick={() => setRenewCoupon("")}
                          className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
                        >
                          مسح
                        </button>
                      )}
                    </div>
                    {renewCoupon.trim() && renewCouponRes && !renewCouponRes.ok && (
                      <div className="text-xs text-rose-600 font-semibold">
                        {renewCouponRes.error}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid md:grid-cols-3 gap-4">
                {db.packages
                  .filter((p) => p.isActive)
                  .map((pkg) => {
                    const pkgCouponRes = renewCoupon.trim()
                      ? resolveCouponDiscount(
                          db.promotions,
                          renewCoupon,
                          pkg.price,
                          todayIso || undefined
                        )
                      : null;
                    const displayPrice = pkgCouponRes?.ok
                      ? pkgCouponRes.discountedPrice
                      : pkg.price;
                    return (
                    <div
                      key={pkg.id}
                      className="rounded-xl border border-slate-200 p-4 flex flex-col justify-between bg-slate-50/50"
                    >
                      <div>
                        {pkg.imageUrl && (
                          <img
                            src={pkg.imageUrl}
                            alt={pkg.name}
                            className="w-full h-32 object-cover rounded-xl mb-3 border border-slate-200"
                          />
                        )}
                        <div className="font-extrabold text-slate-900">{pkg.name}</div>
                        <div className="text-xs text-slate-500 mt-1">{pkg.description}</div>
                        <div className="mt-3 flex flex-wrap items-baseline gap-2">
                          <span className="text-lg font-extrabold text-teal-700">
                            {displayPrice} ر.س
                          </span>
                          {pkgCouponRes?.ok && (
                            <>
                              <span className="text-xs text-slate-400 line-through">
                                {pkg.price} ر.س
                              </span>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                خصم {pkgCouponRes.discountAmount} ر.س
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-xs text-slate-600 mt-1">
                          {pkg.totalMeals} وجبة • {pkg.durationDays} يوم
                        </div>
                        {activeSub && (() => {
                          const todayIso = new Date().toISOString().slice(0, 10);
                          const endMs = new Date(`${activeSub.endDate}T00:00:00`).getTime();
                          const nowMs = new Date(`${todayIso}T00:00:00`).getTime();
                          const remDays =
                            Number.isNaN(endMs) || Number.isNaN(nowMs)
                              ? 0
                              : Math.max(0, Math.round((endMs - nowMs) / 86400000));
                          return (
                            <div className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1 mt-2">
                              الإجمالي بعد الإضافة: {remDays + pkg.durationDays} يوم ({remDays} متبقية + {pkg.durationDays} جديدة)
                            </div>
                          );
                        })()}
                      </div>

                      <div className="mt-4 space-y-2">
                        <button
                          type="button"
                          disabled={customerPendingRenewals.length > 0}
                          onClick={() => handleRenewPackage(pkg.id)}
                          className={`w-full py-2 rounded-xl text-xs font-bold ${
                            customerPendingRenewals.length > 0
                              ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                              : "bg-teal-600 hover:bg-teal-700 text-white"
                          }`}
                        >
                          {customerPendingRenewals.length > 0
                            ? "يوجد طلب اشتراك قيد المراجعة"
                            : activeSub
                            ? "إضافة اشتراك جديد (يرفع الطلب للمطعم)"
                            : "طلب تجديد الاشتراك (بانتظار تأكيد السداد)"}
                        </button>

                        {restaurantWa && (
                          <a
                            href={`https://wa.me/${restaurantWa}?text=${encodeURIComponent(
                              `مرحباً مطعم رجيم وأكثر، أنا العميل ${loggedCustomer.fullName} (جوال: ${loggedCustomer.phone}) وأرغب بتجديد اشتراكي على باقة: ${pkg.name} (${pkg.price} ر.س).`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2 rounded-xl border border-green-200 bg-green-50 hover:bg-green-100 text-green-800 text-xs font-bold flex items-center justify-center gap-1.5"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            طلب الباقة عبر واتساب
                          </a>
                        )}
                      </div>
                    </div>
                    );
                  })}
              </div>
            </div>

            {/* Customer Tax Invoices & Receipt Vouchers */}
            {(customerInvoices.length > 0 || customerVouchers.length > 0) && (
              <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
                <h2 className="font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-teal-600" />
                  فواتيري الضريبية وسندات القبض
                </h2>

                {customerInvoices.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {customerInvoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">
                            فاتورة ضريبية #{inv.invoiceNumber} — {inv.packageName}
                          </div>
                          <div className="text-slate-500 mt-0.5">
                            الإجمالي: <strong>{inv.totalAmount} ر.س</strong> • المدفوع:{" "}
                            <strong className="text-emerald-700">{inv.paidAmount} ر.س</strong>
                            {inv.remainingAmount > 0 && (
                              <span className="text-rose-700 mr-1">
                                (متبقي {inv.remainingAmount} ر.س)
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setViewInvoice(inv)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          عرض / طباعة الفاتورة + QR
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {customerVouchers.length > 0 && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                    {customerVouchers.map((rv) => (
                      <button
                        key={rv.id}
                        type="button"
                        onClick={() => setViewVoucher(rv)}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <Receipt className="w-3.5 h-3.5 text-teal-600" />
                        سند قبض #{rv.voucherNumber} ({rv.amount} ر.س)
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Customer Messaging, Complaints & Satisfaction Rating */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-5">
              <h2 className="font-bold text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-teal-600" />
                المراسلة والشكاوى والاقتراحات
              </h2>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!loggedCustomer) return;
                  const res = await submitComplaint({
                    customerId: loggedCustomer.id,
                    type: cmpType,
                    subject: cmpSubject,
                    message: cmpMessage,
                  });
                  if (!res.ok) {
                    setPortalAlert({ type: "err", text: res.error ?? "تعذر إرسال الرسالة." });
                  } else {
                    setCmpSubject("");
                    setCmpMessage("");
                    setPortalAlert({
                      type: "ok",
                      text: "تم إرسال رسالتك إلى إدارة المطعم بنجاح وسيتم الرد عليك قريباً.",
                    });
                  }
                }}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      نوع الرسالة
                    </label>
                    <select
                      value={cmpType}
                      onChange={(e) => setCmpType(e.target.value as ComplaintType)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                    >
                      <option value="complaint">شكوى</option>
                      <option value="suggestion">اقتراح</option>
                      <option value="inquiry">استفسار</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      عنوان الموضوع
                    </label>
                    <input
                      type="text"
                      value={cmpSubject}
                      onChange={(e) => setCmpSubject(e.target.value)}
                      placeholder="مثال: تأخر توصيل الوجبة أو اقتراح صنف جديد..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                    />
                  </div>
                </div>
                <div>
                  <textarea
                    rows={2}
                    value={cmpMessage}
                    onChange={(e) => setCmpMessage(e.target.value)}
                    placeholder="اكتب تفاصيل الشكوى أو الاقتراح هنا..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    إرسال لإدارة المطعم
                  </button>
                </div>
              </form>

              {customerComplaints.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-slate-700">
                    رسائلك السابقة وردود الإدارة ({customerComplaints.length})
                  </h3>
                  {customerComplaints.map((cmp) => {
                    const rDraft = ratingDrafts[cmp.id] ?? { rating: 5, comment: "" };
                    return (
                      <div
                        key={cmp.id}
                        className="rounded-xl border border-slate-200 p-4 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-extrabold text-slate-900">{cmp.subject}</div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                              cmp.status === "resolved"
                                ? "bg-emerald-100 text-emerald-800"
                                : cmp.status === "in_progress"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {cmp.status === "resolved"
                              ? "تم الحل"
                              : cmp.status === "in_progress"
                              ? "قيد المعالجة"
                              : "جديدة"}
                          </span>
                        </div>
                        <p className="text-slate-600">{cmp.message}</p>

                        {cmp.staffReply && (
                          <div className="bg-teal-50 border border-teal-100 rounded-lg p-3 text-teal-950">
                            <div className="font-bold mb-0.5">
                              رد الإدارة ({cmp.repliedBy}):
                            </div>
                            <div>{cmp.staffReply}</div>
                          </div>
                        )}

                        {cmp.status === "resolved" && !cmp.satisfactionRating && (
                          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                            <div className="font-bold text-amber-950">
                              ما مدى رضاك عن حل المشكلة؟
                            </div>
                            <div className="flex items-center gap-1.5">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() =>
                                    setRatingDrafts((prev) => ({
                                      ...prev,
                                      [cmp.id]: { ...rDraft, rating: star },
                                    }))
                                  }
                                  className="p-1"
                                >
                                  <Star
                                    className={`w-5 h-5 ${
                                      star <= rDraft.rating
                                        ? "fill-amber-400 text-amber-500"
                                        : "text-slate-300"
                                    }`}
                                  />
                                </button>
                              ))}
                              <span className="font-bold text-slate-700 mr-1">
                                ({rDraft.rating} / 5)
                              </span>
                            </div>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={rDraft.comment}
                                onChange={(e) =>
                                  setRatingDrafts((prev) => ({
                                    ...prev,
                                    [cmp.id]: { ...rDraft, comment: e.target.value },
                                  }))
                                }
                                placeholder="ملاحظة إضافية حول الرضا (اختياري)..."
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white text-xs"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await rateComplaintSolution(cmp.id, rDraft);
                                  if (res.ok) {
                                    setPortalAlert({
                                      type: "ok",
                                      text: "شكراً لك! تم إرسال تقييمك لإدارة المطعم.",
                                    });
                                  }
                                }}
                                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold"
                              >
                                إرسال التقييم
                              </button>
                            </div>
                          </div>
                        )}

                        {cmp.satisfactionRating && (
                          <div className="text-emerald-700 font-bold flex items-center gap-1.5">
                            <span>تقييمك للحل: {cmp.satisfactionRating} / 5</span>
                            {cmp.satisfactionComment && (
                              <span className="text-slate-500 font-normal">
                                — «{cmp.satisfactionComment}»
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {paymentTarget && (
        <PortalPaymentModal
          title={
            paymentTarget.discountLabel
              ? `${paymentTarget.pkg.name} (${paymentTarget.discountLabel})`
              : paymentTarget.pkg.name
          }
          amountSar={paymentTarget.discountedPrice ?? paymentTarget.pkg.price}
          customerName={
            paymentTarget.mode === "register"
              ? regForm.fullName
              : loggedCustomer?.fullName ?? "عميل"
          }
          customerPhone={
            paymentTarget.mode === "register"
              ? regForm.phone
              : loggedCustomer?.phone ?? ""
          }
          gatewaySettings={db.paymentGateway}
          onCancel={() => setPaymentTarget(null)}
          onSuccess={async (payRes) => {
            if (paymentTarget.mode === "register") {
              const res = await submitCustomerRegistration({
                fullName: regForm.fullName,
                nationalId: regForm.nationalId,
                phone: regForm.phone,
                email: regForm.email,
                username: regForm.username,
                password: regForm.password,
                notes: regForm.notes,
                packageId: paymentTarget.pkg.id,
                couponCode: paymentTarget.couponCode,
                onlinePaymentRef: payRes.transactionRef,
                onlinePaymentMethod: payRes.methodLabel,
                onlinePaidAmount: payRes.paidAmount,
                privacyAccepted: regForm.privacyAccepted,
                healthAccepted: regForm.healthAccepted,
                marketingOptIn: regForm.marketingOptIn,
              });
              setPaymentTarget(null);
              if (!res.ok) {
                setAuthError(res.error ?? "تعذر إرسال طلب التسجيل.");
              } else {
                setRegCoupon("");
                setRegisterSuccess(
                  `تم إرسال طلب الاشتراك بنجاح (${payRes.transactionRef}). يمكنك الدخول بعد الموافقة باستخدام بريدك/اسم المستخدم أو رقم الجوال وكلمة المرور.`
                );
                setRegForm({
                  ...regForm,
                  fullName: "",
                  nationalId: "",
                  phone: "",
                  email: "",
                  username: "",
                  password: "",
                  notes: "",
                  privacyAccepted: false,
                  healthAccepted: false,
                  marketingOptIn: false,
                });
              }
            } else if (loggedCustomer) {
              const res = await requestSubscriptionRenewal(
                loggedCustomer.id,
                paymentTarget.pkg.id,
                {
                  ref: payRes.transactionRef,
                  method: payRes.methodLabel,
                  paidAmount: payRes.paidAmount,
                },
                paymentTarget.couponCode
              );
              setPaymentTarget(null);
              if (!res.ok) {
                setPortalAlert({ type: "err", text: res.error ?? "تعذر إرسال طلب التجديد." });
              } else {
                setRenewCoupon("");
                setPortalAlert({
                  type: "ok",
                  text: `تم إرسال طلب التجديد بنجاح (${payRes.transactionRef}) للموافقة النهائية من المطعم.`,
                });
              }
            }
          }}
        />
      )}

      {viewInvoice && (
        <TaxInvoiceModal
          invoice={viewInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setViewInvoice(null)}
          hideWhatsApp={true}
        />
      )}

      {viewVoucher && (
        <ReceiptVoucherModal
          voucher={viewVoucher}
          sellerName={db.businessProfile.sellerName}
          onClose={() => setViewVoucher(null)}
        />
      )}

      <AccessibleModal
        open={Boolean(mealOptionTarget)}
        onClose={() => setMealOptionTarget(null)}
        title={
          mealOptionTarget
            ? `اختر نوع الوجبة — ${mealOptionTarget.mealName}`
            : "اختر نوع الوجبة"
        }
      >
        {mealOptionTarget && (() => {
          const targetMeal = db.meals.find((m) => m.id === mealOptionTarget.mealId);
          return (
          <div className="space-y-4 text-xs">
            <p className="text-slate-600">
              يرجى تحديد طريقة التحضير / النوع المفضل لهذه الوجبة قبل إرسال الطلب:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {mealOptionTarget.options.map((opt) => {
                const imgs =
                  targetMeal?.preparationOptionImages?.[opt] ??
                  db.preparationImages?.[opt] ??
                  [];
                const isSelected = mealOptionTarget.selected === opt;
                return (
                <button
                  key={opt}
                  type="button"
                  onClick={() =>
                    setMealOptionTarget((prev) =>
                      prev ? { ...prev, selected: opt } : null
                    )
                  }
                  className={`p-2.5 rounded-xl font-bold border text-right flex items-center gap-3 transition-all ${
                    isSelected
                      ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                      : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {imgs.length > 0 && (
                    <div className="flex items-center gap-1 shrink-0">
                      {imgs.slice(0, 2).map((src, idx) => (
                        <img
                          key={`${opt}-img-${idx}`}
                          src={src}
                          alt={opt}
                          className="w-12 h-12 rounded-lg object-cover border border-white/60 bg-white"
                        />
                      ))}
                    </div>
                  )}
                  <span className="flex-1 leading-snug">{opt}</span>
                </button>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMealOptionTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = mealOptionTarget;
                  setMealOptionTarget(null);
                  void handleRequestMeal(target.mealId, target.selected);
                }}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold"
              >
                تأكيد وإرسال الطلب
              </button>
            </div>
          </div>
          );
        })()}
      </AccessibleModal>

      <AccessibleModal
        open={pwModalOpen}
        onClose={() => !pwSaving && setPwModalOpen(false)}
        title={
          <span className="inline-flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-teal-600" />
            تغيير كلمة المرور
          </span>
        }
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPwError(null);

            if (!pwForm.currentPassword) {
              setPwError("يرجى إدخال كلمة المرور الحالية (القديمة).");
              return;
            }
            if (pwForm.newPassword.trim().length < 4) {
              setPwError("يجب أن تتكون كلمة المرور الجديدة من 4 خانات أو أحرف على الأقل.");
              return;
            }
            if (pwForm.newPassword.trim() !== pwForm.confirmPassword.trim()) {
              setPwError("تنبيه: كلمة المرور الجديدة وتأكيد كلمة المرور غير متطابقتين.");
              return;
            }
            if (pwForm.currentPassword === pwForm.newPassword.trim()) {
              setPwError("يجب أن تكون كلمة المرور الجديدة مختلفة عن كلمة المرور القديمة.");
              return;
            }

            if (!pwConfirmStep) {
              setPwConfirmStep(true);
              return;
            }

            setPwSaving(true);
            try {
              const res = await setCustomerCredentials({
                currentPassword: pwForm.currentPassword,
                password: pwForm.newPassword.trim(),
                confirmPassword: pwForm.confirmPassword.trim(),
              });
              if (!res.ok) {
                setPwConfirmStep(false);
                setPwError(res.error ?? "تعذر تغيير كلمة المرور.");
                return;
              }
              setPwModalOpen(false);
              setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
              setPwConfirmStep(false);
              setPortalAlert({
                type: "ok",
                text: "تم تغيير كلمة المرور لحسابك بنجاح. استخدم كلمة المرور الجديدة في تسجيل الدخول القادم.",
              });
            } finally {
              setPwSaving(false);
            }
          }}
          className="space-y-3.5 text-sm"
        >
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-950 flex items-start gap-2 leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              <strong>تنبيه أمني:</strong> اختر كلمة مرور قوية لا يسهل تخمينها ولا تشاركها مع أي
              شخص. سيتم اعتماد كلمة المرور الجديدة فوراً لحسابك.
            </span>
          </div>

          {pwError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3 py-2.5 rounded-xl">
              {pwError}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <label htmlFor="pw-current" className="block text-xs font-semibold text-slate-700">
                كلمة المرور الحالية (القديمة) *
              </label>
              <button
                type="button"
                onClick={() => setPwShow((v) => !v)}
                className="text-[11px] font-bold text-teal-700 hover:underline"
              >
                {pwShow ? "إخفاء" : "إظهار"}
              </button>
            </div>
            <input
              id="pw-current"
              type={pwShow ? "text" : "password"}
              required
              autoComplete="current-password"
              value={pwForm.currentPassword}
              onChange={(e) => {
                setPwConfirmStep(false);
                setPwForm((f) => ({ ...f, currentPassword: e.target.value }));
              }}
              placeholder="أدخل كلمة المرور القديمة"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="pw-new" className="block text-xs font-semibold text-slate-700 mb-1">
              كلمة المرور الجديدة *
            </label>
            <input
              id="pw-new"
              type={pwShow ? "text" : "password"}
              required
              minLength={4}
              autoComplete="new-password"
              value={pwForm.newPassword}
              onChange={(e) => {
                setPwConfirmStep(false);
                setPwForm((f) => ({ ...f, newPassword: e.target.value }));
              }}
              placeholder="4 خانات أو أكثر"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label htmlFor="pw-confirm" className="block text-xs font-semibold text-slate-700 mb-1">
              تأكيد كلمة المرور الجديدة *
            </label>
            <input
              id="pw-confirm"
              type={pwShow ? "text" : "password"}
              required
              minLength={4}
              autoComplete="new-password"
              value={pwForm.confirmPassword}
              onChange={(e) => {
                setPwConfirmStep(false);
                setPwForm((f) => ({ ...f, confirmPassword: e.target.value }));
              }}
              placeholder="أعد كتابة كلمة المرور الجديدة"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            {pwForm.confirmPassword.length > 0 &&
              pwForm.newPassword.trim() !== pwForm.confirmPassword.trim() && (
                <p className="text-[11px] font-bold text-rose-600 mt-1">
                  كلمتا المرور غير متطابقتين
                </p>
              )}
          </div>

          {pwConfirmStep && (
            <div className="bg-teal-50 border border-teal-300 rounded-xl p-3 text-xs font-bold text-teal-950">
              رسالة تأكيد: هل أنت متأكد من تغيير كلمة مرور حسابك الآن؟ اضغط على «نعم، تأكيد التغيير»
              لإتمام العملية.
            </div>
          )}

          <div className="flex flex-wrap gap-2 justify-end pt-1">
            <button
              type="button"
              disabled={pwSaving}
              onClick={() => setPwModalOpen(false)}
              className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={pwSaving}
              className="min-h-11 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {pwSaving
                ? "جاري الحفظ..."
                : pwConfirmStep
                ? "نعم، تأكيد تغيير كلمة المرور"
                : "متابعة وتغيير كلمة المرور"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      <div className="max-w-5xl mx-auto px-4 pt-2 pb-24 md:pb-8 text-center text-xs text-slate-500 flex flex-wrap items-center justify-center gap-4">
        <Link href="/privacy" className="hover:text-teal-700 font-semibold">
          سياسة الخصوصية
        </Link>
        <Link href="/account-deletion" className="hover:text-rose-700 font-semibold">
          طلب حذف الحساب والبيانات
        </Link>
      </div>

      <MobileBottomNav mode="portal" />
    </div>
  );
}
