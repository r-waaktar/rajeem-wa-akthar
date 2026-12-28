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
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { TaxInvoiceModal } from "@/components/TaxInvoiceModal";
import { useStore } from "@/lib/store";
import {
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
      .map(([mealId, quantity]) => {
        const meal = db.meals.find((m) => m.id === mealId);
        return {
          mealId,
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

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createDirectSale({
      saleKind,
      customerName,
      customerPhone,
      staffName,
      paymentMethod,
      items: cartItems.map((i) => ({ mealId: i.mealId, quantity: i.quantity })),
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
                        onClick={() => updateQty(meal.id, 1)}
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
                  key={it.mealId}
                  className="py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-900">
                      {it.meal?.name} × {it.quantity}
                    </div>
                    <div className="text-slate-500">
                      {(it.unitPrice * it.quantity).toFixed(2)} ر.س
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateQty(it.mealId, -it.quantity)}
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

      {issuedInvoice && (
        <TaxInvoiceModal
          invoice={issuedInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setIssuedInvoice(null)}
        />
      )}
    </AdminShell>
  );
}
