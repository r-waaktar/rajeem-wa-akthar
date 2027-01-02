"use client";

import React, { useMemo, useState } from "react";
import {
  ShoppingBag,
  Plus,
  Minus,
  Trash2,
  CreditCard,
  Gift,
  CheckCircle2,
  AlertTriangle,
  MonitorSmartphone,
  LayoutGrid,
  PauseCircle,
  FolderOpen,
  Printer,
  Truck,
  StickyNote,
  XCircle,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { TaxInvoiceModal } from "@/components/TaxInvoiceModal";
import { useStore } from "@/lib/store";
import {
  Meal,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  TaxInvoice,
} from "@/types/database";

export default function DirectSalesPosPage() {
  const { db, activeStaff, permissions, createDirectSale } = useStore();

  const [selectedCatId, setSelectedCatId] = useState<string>("all");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [saleKind, setSaleKind] = useState<"walk_in" | "staff_free">("walk_in");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [staffName, setStaffName] = useState(activeStaff.fullName);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");

  const [deliveryMode, setDeliveryMode] = useState<"none" | "internal" | "external">("none");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [internalDriverId, setInternalDriverId] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("سيارة المطعم");
  const [externalDriverId, setExternalDriverId] = useState("");
  const [externalDriverFee, setExternalDriverFee] = useState<number>(15);
  const [customerDeliveryFee, setCustomerDeliveryFee] = useState<number>(0);
  const [deliveryNotes, setDeliveryNotes] = useState("");

  // Touch-screen POS mode state
  const [posLayoutMode, setPosLayoutMode] = useState<"standard" | "touch">("standard");
  const [selectedCartMealId, setSelectedCartMealId] = useState<string | null>(null);
  const [numpadBuffer, setNumpadBuffer] = useState<string>("");
  const [heldInvoices, setHeldInvoices] = useState<
    {
      id: string;
      label: string;
      cart: Record<string, number>;
      customerName: string;
      customerPhone: string;
      createdAt: string;
    }[]
  >([]);
  const [heldModalOpen, setHeldModalOpen] = useState(false);
  const [touchDeliveryOpen, setTouchDeliveryOpen] = useState(false);
  const [touchCustomerOpen, setTouchCustomerOpen] = useState(false);
  const [optionPickerMeal, setOptionPickerMeal] = useState<Meal | null>(null);

  const internalDrivers = useMemo(
    () => db.staff.filter((s) => s.isActive && s.role === "driver"),
    [db.staff]
  );
  const activeExternalDrivers = useMemo(
    () => (db.externalDrivers ?? []).filter((d) => d.isActive),
    [db.externalDrivers]
  );

  const [issuedInvoice, setIssuedInvoice] = useState<TaxInvoice | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const visibleMeals = useMemo(() => {
    return db.meals.filter(
      (m) => m.isActive && (selectedCatId === "all" || m.categoryId === selectedCatId)
    );
  }, [db.meals, selectedCatId]);

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([cartKey, quantity]) => {
        const [mealId, option] = cartKey.split("::");
        const meal = db.meals.find((m) => m.id === mealId);
        return {
          cartKey,
          mealId,
          option,
          meal,
          quantity,
          unitPrice: saleKind === "staff_free" ? 0 : meal?.directPrice ?? 0,
        };
      })
      .filter((item) => Boolean(item.meal));
  }, [cart, db.meals, saleKind]);

  const totalAmount = useMemo(() => {
    if (saleKind === "staff_free") return 0;
    const itemsSum = cartItems.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
    const delFee = deliveryMode !== "none" ? Math.max(0, Number(customerDeliveryFee || 0)) : 0;
    return itemsSum + delFee;
  }, [cartItems, saleKind, deliveryMode, customerDeliveryFee]);

  if (!permissions.recordMeal) {
    return (
      <AdminShell title="البيع المباشر (الكاشير)">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">لا تملك صلاحية البيع المباشر.</p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const updateQty = (mealId: string, delta: number) => {
    setSelectedCartMealId(mealId);
    setNumpadBuffer("");
    setCart((prev) => {
      const nextQty = Math.max(0, (prev[mealId] ?? 0) + delta);
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[mealId];
        return copy;
      }
      return { ...prev, [mealId]: nextQty };
    });
  };

  const setExactQty = (mealId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        const copy = { ...prev };
        delete copy[mealId];
        return copy;
      }
      return { ...prev, [mealId]: qty };
    });
  };

  const handleNumpadPress = (key: string) => {
    const targetId = selectedCartMealId ?? cartItems[0]?.mealId ?? null;
    if (!targetId) return;
    if (key === "Clear") {
      setNumpadBuffer("");
      setExactQty(targetId, 0);
      return;
    }
    if (key === ".") return;
    const nextBuf = (numpadBuffer + key).slice(0, 3);
    const parsed = Number(nextBuf);
    if (Number.isFinite(parsed) && parsed > 0) {
      setNumpadBuffer(nextBuf);
      setExactQty(targetId, parsed);
    }
  };

  const handleHoldCurrentInvoice = () => {
    if (cartItems.length === 0) {
      setFeedback({ type: "err", text: "السلة فارغة — لا توجد أصناف لتعليقها." });
      return;
    }
    const id = `hold-${Date.now()}`;
    setHeldInvoices((prev) => [
      {
        id,
        label: customerName.trim() || `فاتورة معلقة #${prev.length + 1}`,
        cart: { ...cart },
        customerName,
        customerPhone,
        createdAt: new Date().toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" }),
      },
      ...prev,
    ]);
    setCart({});
    setCustomerName("");
    setCustomerPhone("");
    setSelectedCartMealId(null);
    setNumpadBuffer("");
    setFeedback({ type: "ok", text: "تم تعليق الفاتورة بنجاح، يمكنك استدعاؤها في أي وقت." });
  };

  const handleMealTap = (meal: Meal) => {
    const hiddenPreps = db.hiddenPreparationTypes ?? [];
    const activeOpts = (meal.preparationOptions ?? []).filter(
      (opt) => !hiddenPreps.includes(opt)
    );
    if (activeOpts.length > 0) {
      setOptionPickerMeal({ ...meal, preparationOptions: activeOpts });
      return;
    }
    updateQty(meal.id, 1);
  };

  const handleReprintLast = () => {
    const lastPosInv = db.taxInvoices.find(
      (i) => i.saleType === "direct" || i.saleType === "staff_free"
    ) ?? db.taxInvoices[0];
    if (!lastPosInv) {
      setFeedback({ type: "err", text: "لا توجد فواتير سابقة للطباعة." });
      return;
    }
    setIssuedInvoice(lastPosInv);
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createDirectSale({
      saleKind,
      customerName,
      customerPhone,
      staffName,
      paymentMethod,
      items: cartItems.map((i) => ({ mealId: i.mealId, quantity: i.quantity, option: i.option })),
      delivery:
        deliveryMode !== "none"
          ? {
              deliveryType: deliveryMode,
              deliveryAddress,
              internalDriverId:
                deliveryMode === "internal"
                  ? internalDriverId || internalDrivers[0]?.id
                  : undefined,
              vehiclePlate: deliveryMode === "internal" ? vehiclePlate : undefined,
              externalDriverId:
                deliveryMode === "external"
                  ? externalDriverId || activeExternalDrivers[0]?.id
                  : undefined,
              externalDriverFee:
                deliveryMode === "external" ? externalDriverFee : 0,
              customerDeliveryFee:
                saleKind === "walk_in" ? customerDeliveryFee : 0,
              deliveryNotes,
            }
          : undefined,
    });

    if (!res.ok || !res.data) {
      setFeedback({ type: "err", text: res.error ?? "تعذر إتمام العملية." });
      return;
    }

    setCart({});
    setCustomerName("");
    setCustomerPhone("");
    setDeliveryMode("none");
    setDeliveryAddress("");
    setDeliveryNotes("");
    setCustomerDeliveryFee(0);
    setIssuedInvoice(res.data.invoice);
    setFeedback({
      type: "ok",
      text:
        saleKind === "staff_free"
          ? `تم صرف الوجبة المجانية للموظف (${staffName}) وإصدار سند/فاتورة #${res.data.invoice.invoiceNumber}.`
          : `تم تسجيل البيع المباشر وإصدار الفاتورة الضريبية #${res.data.invoice.invoiceNumber}${
              res.data.deliveryOrder
                ? ` مع طلب التوصيل #${res.data.deliveryOrder.orderNumber}`
                : ""
            } بنجاح.`,
    });
  };

  return (
    <AdminShell
      title="البيع المباشر في المطعم (الكاشير)"
      subtitle="بيع الوجبات مباشرة لزبائن المحل (كاش / مدى / تحويل) بأسعارها المحددة، أو صرف وجبات مجانية للموظفين"
      action={
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setPosLayoutMode("standard")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
              posLayoutMode === "standard"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            الوضع العادي
          </button>
          <button
            type="button"
            onClick={() => setPosLayoutMode("touch")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
              posLayoutMode === "touch"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <MonitorSmartphone className="w-3.5 h-3.5" />
            شاشات اللمس (POS)
          </button>
        </div>
      }
    >
      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border text-sm font-bold flex items-center gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {feedback.text}
        </div>
      )}

      {posLayoutMode === "touch" ? (
        <div className="space-y-3">
          {/* Touch Top Action Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleHoldCurrentInvoice}
                className="min-h-11 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <PauseCircle className="w-4 h-4" />
                تعليق الفاتورة
              </button>
              <button
                type="button"
                onClick={() => setHeldModalOpen(true)}
                className="min-h-11 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <FolderOpen className="w-4 h-4" />
                استدعاء فاتورة معلقة ({heldInvoices.length})
              </button>
              <button
                type="button"
                onClick={handleReprintLast}
                className="min-h-11 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Printer className="w-4 h-4 text-emerald-700" />
                طباعة سابقة (80mm)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setTouchDeliveryOpen(true)}
                className={`min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
                  deliveryMode !== "none"
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <Truck className="w-4 h-4" />
                {deliveryMode === "none"
                  ? "توصيل Delivery"
                  : deliveryMode === "internal"
                  ? "توصيل: سيارة المطعم"
                  : "توصيل: خارجي"}
              </button>
              <button
                type="button"
                onClick={() => setTouchCustomerOpen(true)}
                className="min-h-11 px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5"
              >
                <StickyNote className="w-4 h-4 text-amber-600" />
                العميل / نوع البيع
              </button>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-4">
            {/* Touch Categories + Big Product Tiles */}
            <div className="lg:col-span-7 space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCatId("all")}
                  className={`min-h-12 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                    selectedCatId === "all"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  الكل
                </button>
                {db.categories
                  .filter((c) => c.isActive)
                  .map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCatId(cat.id)}
                      className={`min-h-12 px-4 py-2 rounded-xl text-xs font-extrabold transition-colors ${
                        selectedCatId === cat.id
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {visibleMeals.map((meal) => {
                  const qtyInCart = cart[meal.id] ?? 0;
                  return (
                    <button
                      key={meal.id}
                      type="button"
                      onClick={() => handleMealTap(meal)}
                      className={`min-h-24 p-3 rounded-2xl border text-right flex flex-col justify-between transition-all active:scale-95 ${
                        qtyInCart > 0
                          ? "bg-emerald-50 border-emerald-400 shadow-sm"
                          : "bg-white border-slate-200 hover:border-emerald-300"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 w-full">
                        <span className="font-extrabold text-slate-900 text-xs leading-snug">
                          {meal.name}
                        </span>
                        {qtyInCart > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-extrabold shrink-0">
                            {qtyInCart}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between w-full pt-2">
                        <span className="text-[11px] text-slate-500">
                          {meal.defaultWeightGrams} جم
                        </span>
                        <span className="text-sm font-extrabold text-emerald-700">
                          {meal.directPrice ?? 35} ر.س
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Touch Cart + Summary + Numpad Panel */}
            <form
              onSubmit={handleCheckout}
              className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-3.5 space-y-3 h-fit"
            >
              {/* Summary & Big Green Total Display */}
              <div className="grid grid-cols-2 gap-2 text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">قبل الضريبة:</span>
                  <strong className="font-mono">{(totalAmount / 1.15).toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">ضريبة VAT (15%):</span>
                  <strong className="font-mono">{(totalAmount - totalAmount / 1.15).toFixed(2)}</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">رسوم توصيل:</span>
                  <strong className="font-mono">
                    {(deliveryMode !== "none" ? customerDeliveryFee : 0).toFixed(2)}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">الأصناف:</span>
                  <strong className="font-mono">{cartItems.length}</strong>
                </div>
              </div>

              <div className="bg-emerald-500 text-white rounded-xl py-2.5 px-4 text-center font-mono text-3xl font-extrabold tracking-wide shadow-inner">
                {totalAmount.toFixed(2)} <span className="text-sm font-bold">ر.س</span>
              </div>

              {/* Quick Clear Row */}
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setTouchCustomerOpen(true)}
                  className="min-h-10 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold"
                >
                  بيانات العميل
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedCartMealId ?? cartItems[0]?.cartKey;
                    if (target) setExactQty(target, 0);
                  }}
                  disabled={cartItems.length === 0}
                  className="min-h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 font-bold disabled:opacity-40"
                >
                  إلغاء صنف
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCart({});
                    setSelectedCartMealId(null);
                    setNumpadBuffer("");
                  }}
                  disabled={cartItems.length === 0}
                  className="min-h-10 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold inline-flex items-center justify-center gap-1 disabled:opacity-40"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  إلغاء الفاتورة
                </button>
              </div>

              {/* 5-Column Cart Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden max-h-52 overflow-y-auto">
                <table className="w-full text-[11px] text-right">
                  <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0">
                    <tr>
                      <th className="py-2 px-2">الصنف</th>
                      <th className="py-2 px-1 text-center">الوحدة</th>
                      <th className="py-2 px-1 text-center">كمية</th>
                      <th className="py-2 px-1 text-center">فردي</th>
                      <th className="py-2 px-2 text-left">السعر</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cartItems.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-slate-400">
                          اضغط على الوجبات لإضافتها إلى الفاتورة
                        </td>
                      </tr>
                    ) : (
                      cartItems.map((it) => {
                        const isSel =
                          (selectedCartMealId ?? cartItems[0]?.cartKey) === it.cartKey;
                        return (
                          <tr
                            key={it.cartKey}
                            onClick={() => {
                              setSelectedCartMealId(it.cartKey);
                              setNumpadBuffer("");
                            }}
                            className={`cursor-pointer ${
                              isSel ? "bg-emerald-50 font-bold" : "hover:bg-slate-50"
                            }`}
                          >
                            <td className="py-2 px-2 text-slate-900">
                              {it.meal?.name}
                              {it.option && (
                                <span className="text-[10px] text-emerald-700 font-bold mr-1">
                                  ({it.option})
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-1 text-center text-slate-500">وجبة</td>
                            <td className="py-2 px-1 text-center font-mono font-bold">
                              {it.quantity}
                            </td>
                            <td className="py-2 px-1 text-center font-mono">
                              {it.unitPrice.toFixed(0)}
                            </td>
                            <td className="py-2 px-2 text-left font-mono font-bold text-emerald-700">
                              {(it.unitPrice * it.quantity).toFixed(2)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Touch Numpad + Qty +/- */}
              <div className="grid grid-cols-4 gap-1.5">
                <div className="col-span-1 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedCartMealId ?? cartItems[0]?.cartKey;
                      if (target) updateQty(target, 1);
                    }}
                    disabled={cartItems.length === 0}
                    className="flex-1 min-h-14 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-extrabold disabled:opacity-40"
                  >
                    +
                    <br />
                    زيادة
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedCartMealId ?? cartItems[0]?.cartKey;
                      if (target) updateQty(target, -1);
                    }}
                    disabled={cartItems.length === 0}
                    className="flex-1 min-h-14 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-extrabold disabled:opacity-40"
                  >
                    -
                    <br />
                    إنقاص
                  </button>
                </div>

                <div className="col-span-3 grid grid-cols-3 gap-1.5">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "Clear"].map(
                    (k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => handleNumpadPress(k)}
                        className="min-h-11 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 active:bg-slate-200 font-mono font-extrabold text-sm text-slate-900"
                      >
                        {k}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Quick Payment Method */}
              {saleKind === "walk_in" && (
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {(["cash", "mada", "transfer"] as PaymentMethod[]).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`min-h-10 rounded-xl font-bold border ${
                        paymentMethod === pm
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-white text-slate-700 border-slate-200"
                      }`}
                    >
                      {pm === "cash" ? "نقدي" : pm === "mada" ? "مدى / شبكة" : "تحويل"}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={cartItems.length === 0}
                className="min-h-12 w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-extrabold"
              >
                {saleKind === "staff_free"
                  ? "تأكيد صرف الوجبة المجانية"
                  : "متابعة وإتمام البيع والطباعة (80mm)"}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="grid lg:grid-cols-3 gap-6">
        {/* Meals Grid */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-3 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCatId("all")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                selectedCatId === "all"
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              الكل
            </button>
            {db.categories
              .filter((c) => c.isActive)
              .map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                    selectedCatId === cat.id
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {visibleMeals.map((meal) => {
              const qty = cart[meal.id] ?? 0;
              return (
                <div
                  key={meal.id}
                  className={`bg-white rounded-2xl border p-4 flex items-center justify-between gap-3 transition-colors ${
                    qty > 0 ? "border-emerald-400 bg-emerald-50/30" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {meal.imageUrl && (
                      <img
                        src={meal.imageUrl}
                        alt={meal.name}
                        className="w-14 h-14 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div>
                      <div className="font-extrabold text-sm text-slate-900">{meal.name}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {meal.defaultWeightGrams} جم
                      </div>
                      <div className="text-sm font-extrabold text-emerald-700 mt-1">
                        {saleKind === "staff_free" ? "0.00 ر.س (مجاني)" : `${meal.directPrice ?? 35} ر.س`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {qty > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() => updateQty(meal.id, -1)}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-7 text-center font-extrabold text-sm">{qty}</span>
                        <button
                          type="button"
                          onClick={() => updateQty(meal.id, 1)}
                          className="w-8 h-8 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleMealTap(meal)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        إضافة
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Cart & Checkout Panel */}
        <form
          onSubmit={handleCheckout}
          className="bg-white rounded-2xl border border-slate-200 p-5 h-fit space-y-4 sticky top-4"
        >
          <h2 className="font-bold text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-emerald-600" />
            سلة البيع المباشر
          </h2>

          {/* Sale Kind Toggle */}
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setSaleKind("walk_in")}
              className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 ${
                saleKind === "walk_in"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              بيع لزبون
            </button>
            <button
              type="button"
              onClick={() => setSaleKind("staff_free")}
              className={`py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 ${
                saleKind === "staff_free"
                  ? "bg-white text-amber-800 shadow-sm"
                  : "text-slate-600"
              }`}
            >
              <Gift className="w-3.5 h-3.5" />
              وجبة موظفين مجانية
            </button>
          </div>

          {cartItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              اختر الوجبات من القائمة لإضافتها إلى الفاتورة
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {cartItems.map((it) => (
                <div
                  key={it.cartKey}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {it.meal?.name}
                      {it.option ? ` (${it.option})` : ""} × {it.quantity}
                    </div>
                    <div className="text-slate-500">
                      {(it.unitPrice * it.quantity).toFixed(2)} ر.س
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateQty(it.cartKey, -it.quantity)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {saleKind === "walk_in" ? (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  اسم الزبون (اختياري)
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="زبون مباشر"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  رقم الجوال (لإرسال الفاتورة واتساب)
                </label>
                <input
                  type="text"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  طريقة الدفع
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold bg-white"
                >
                  <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                  <option value="mada">{PAYMENT_METHOD_LABELS.mada}</option>
                  <option value="transfer">{PAYMENT_METHOD_LABELS.transfer}</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="block text-xs font-semibold text-slate-600">
                اختر الموظف المستفيد من الوجبة المجانية
              </label>
              <select
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 text-xs font-bold"
              >
                {db.staff.map((s) => (
                  <option key={s.id} value={s.fullName}>
                    {s.fullName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-700">
              خيار التوصيل
            </label>
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              {[
                { id: "none", label: "استلام من المطعم" },
                { id: "internal", label: "سيارة المطعم" },
                { id: "external", label: "موصل خارجي" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setDeliveryMode(opt.id as "none" | "internal" | "external")
                  }
                  className={`py-2 px-2 rounded-xl font-bold border transition-colors ${
                    deliveryMode === opt.id
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {deliveryMode !== "none" && (
              <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    عنوان التوصيل *
                  </label>
                  <input
                    type="text"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="الحي، الشارع، رقم المبنى..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>

                {deliveryMode === "internal" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        الموظف الموصل *
                      </label>
                      <select
                        value={internalDriverId || internalDrivers[0]?.id || ""}
                        onChange={(e) => setInternalDriverId(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                      >
                        {internalDrivers.length === 0 ? (
                          <option value="">لا يوجد موصل داخلي مفعل</option>
                        ) : (
                          internalDrivers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.fullName}
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        السيارة / اللوحة
                      </label>
                      <input
                        type="text"
                        value={vehiclePlate}
                        onChange={(e) => setVehiclePlate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        الموصل الخارجي *
                      </label>
                      <select
                        value={externalDriverId || activeExternalDrivers[0]?.id || ""}
                        onChange={(e) => {
                          const id = e.target.value;
                          setExternalDriverId(id);
                          const found = activeExternalDrivers.find((d) => d.id === id);
                          if (found) setExternalDriverFee(found.defaultFeePerOrder);
                        }}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                      >
                        {activeExternalDrivers.length === 0 ? (
                          <option value="">أضف موصل خارجي أولاً</option>
                        ) : (
                          activeExternalDrivers.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.defaultFeePerOrder} ر.س)
                            </option>
                          ))
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        أجرة الموصل (ر.س)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        value={externalDriverFee}
                        onChange={(e) => setExternalDriverFee(Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                      />
                    </div>
                  </div>
                )}

                {saleKind === "walk_in" && (
                  <div>
                    <label className="block font-semibold text-slate-600 mb-1">
                      رسوم التوصيل على العميل (ر.س — اختياري)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={customerDeliveryFee}
                      onChange={(e) => setCustomerDeliveryFee(Number(e.target.value))}
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-600 mb-1">
                    ملاحظات التوصيل (اختياري)
                  </label>
                  <input
                    type="text"
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="وقت التسليم المطلوب أو ملاحظات..."
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-sm font-extrabold">
            <span>الإجمالي شامل الضريبة:</span>
            <span className="text-lg text-emerald-700">{totalAmount.toFixed(2)} ر.س</span>
          </div>

          <button
            type="submit"
            disabled={cartItems.length === 0}
            className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-bold"
          >
            {saleKind === "staff_free"
              ? "تأكيد صرف الوجبة المجانية"
              : "إتمام البيع وإصدار الفاتورة"}
          </button>
        </form>
      </div>
      )}

      {/* Held Invoices Modal */}
      <AccessibleModal
        open={heldModalOpen}
        onClose={() => setHeldModalOpen(false)}
        title="الفواتير المعلقة"
      >
        {heldInvoices.length === 0 ? (
          <div className="text-xs text-slate-500 py-6 text-center">
            لا توجد فواتير معلقة حالياً.
          </div>
        ) : (
          <div className="space-y-2 text-xs">
            {heldInvoices.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50"
              >
                <div>
                  <div className="font-bold text-slate-900">{h.label}</div>
                  <div className="text-slate-500">
                    {Object.values(h.cart).reduce((a, b) => a + b, 0)} وجبات • {h.createdAt}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCart(h.cart);
                      setCustomerName(h.customerName);
                      setCustomerPhone(h.customerPhone);
                      setHeldInvoices((prev) => prev.filter((x) => x.id !== h.id));
                      setHeldModalOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold"
                  >
                    استدعاء
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHeldInvoices((prev) => prev.filter((x) => x.id !== h.id))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AccessibleModal>

      {/* Touch Delivery Modal */}
      <AccessibleModal
        open={touchDeliveryOpen}
        onClose={() => setTouchDeliveryOpen(false)}
        title="إعداد التوصيل للطلب"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: "none", label: "استلام من المطعم" },
              { id: "internal", label: "سيارة المطعم" },
              { id: "external", label: "موصل خارجي" },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() =>
                  setDeliveryMode(opt.id as "none" | "internal" | "external")
                }
                className={`py-2.5 rounded-xl font-bold border ${
                  deliveryMode === opt.id
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {deliveryMode !== "none" && (
            <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="عنوان التوصيل *..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
              />
              {deliveryMode === "internal" ? (
                <select
                  value={internalDriverId || internalDrivers[0]?.id || ""}
                  onChange={(e) => setInternalDriverId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                >
                  {internalDrivers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fullName}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={externalDriverId || activeExternalDrivers[0]?.id || ""}
                    onChange={(e) => {
                      const id = e.target.value;
                      setExternalDriverId(id);
                      const found = activeExternalDrivers.find((d) => d.id === id);
                      if (found) setExternalDriverFee(found.defaultFeePerOrder);
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                  >
                    {activeExternalDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.defaultFeePerOrder} ر.س)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={externalDriverFee}
                    onChange={(e) => setExternalDriverFee(Number(e.target.value))}
                    placeholder="أجرة الموصل"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                  />
                </div>
              )}
              <input
                type="number"
                min={0}
                step="0.5"
                value={customerDeliveryFee}
                onChange={(e) => setCustomerDeliveryFee(Number(e.target.value))}
                placeholder="رسوم التوصيل على العميل (ر.س)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white font-bold"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setTouchDeliveryOpen(false)}
              className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold"
            >
              حفظ وإغلاق
            </button>
          </div>
        </div>
      </AccessibleModal>

      {/* Touch Customer / SaleKind Modal */}
      <AccessibleModal
        open={touchCustomerOpen}
        onClose={() => setTouchCustomerOpen(false)}
        title="بيانات العميل ونوع البيع"
      >
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSaleKind("walk_in")}
              className={`py-2.5 rounded-xl font-bold border ${
                saleKind === "walk_in"
                  ? "bg-emerald-600 text-white border-emerald-600"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              بيع لزبون مباشر
            </button>
            <button
              type="button"
              onClick={() => setSaleKind("staff_free")}
              className={`py-2.5 rounded-xl font-bold border ${
                saleKind === "staff_free"
                  ? "bg-amber-500 text-white border-amber-500"
                  : "bg-slate-50 text-slate-700 border-slate-200"
              }`}
            >
              وجبة مجانية لموظف
            </button>
          </div>

          {saleKind === "walk_in" ? (
            <>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="اسم الزبون (اختياري)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="رقم الجوال (اختياري)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </>
          ) : (
            <select
              value={staffName}
              onChange={(e) => setStaffName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-amber-50 font-bold"
            >
              {db.staff.map((s) => (
                <option key={s.id} value={s.fullName}>
                  {s.fullName}
                </option>
              ))}
            </select>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setTouchCustomerOpen(false)}
              className="px-5 py-2 rounded-xl bg-emerald-600 text-white font-bold"
            >
              حفظ وإغلاق
            </button>
          </div>
        </div>
      </AccessibleModal>

      {issuedInvoice && (
        <TaxInvoiceModal
          invoice={issuedInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setIssuedInvoice(null)}
        />
      )}

      <AccessibleModal
        open={Boolean(optionPickerMeal)}
        onClose={() => setOptionPickerMeal(null)}
        title={
          optionPickerMeal
            ? `اختر نوع / طريقة تحضير ${optionPickerMeal.name}`
            : "اختر نوع الوجبة"
        }
      >
        {optionPickerMeal && (
          <div className="space-y-3 text-xs">
            <p className="text-slate-600">
              اختر النوع المطلوب لإضافته إلى الفاتورة:
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(optionPickerMeal.preparationOptions ?? []).map((opt) => {
                const imgs = optionPickerMeal.preparationOptionImages?.[opt] ?? [];
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      updateQty(`${optionPickerMeal.id}::${opt}`, 1);
                      setOptionPickerMeal(null);
                    }}
                    className="min-h-12 py-2.5 px-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-900 font-extrabold transition-colors flex flex-col items-center gap-1.5"
                  >
                    {imgs.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap justify-center">
                        {imgs.slice(0, 3).map((src, i) => (
                          <img
                            key={i}
                            src={src}
                            alt={opt}
                            className="w-12 h-12 rounded-lg object-cover border border-white/70 shadow-xs"
                          />
                        ))}
                      </div>
                    )}
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </AccessibleModal>
    </AdminShell>
  );
}
