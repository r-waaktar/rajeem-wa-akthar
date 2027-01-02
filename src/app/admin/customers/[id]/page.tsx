"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowRight,
  Calendar,
  CreditCard,
  Phone,
  Plus,
  AlertOctagon,
  CheckCircle2,
  Clock,
  History,
  PlusCircle,
  MessageCircle,
  User,
  FileText,
  Receipt,
  RotateCcw,
  ArrowLeftRight,
  Edit3,
  KeyRound,
  Trash2,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ImageUploadField } from "@/components/ImageUploadField";
import { ReceiptVoucherModal, TaxInvoiceModal } from "@/components/TaxInvoiceModal";
import { useStore } from "@/lib/store";
import { DeliveryType, ReceiptVoucher, TaxInvoice } from "@/types/database";

export default function CustomerDetailPage() {
  return (
    <Suspense
      fallback={
        <AdminShell title="ملف المشترك">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500">
            جاري تحميل بيانات المشترك...
          </div>
        </AdminShell>
      }
    >
      <CustomerDetailContent />
    </Suspense>
  );
}

function CustomerDetailContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const customerId = params?.id;
  const {
    db,
    permissions,
    recordMealSelection,
    refundMealSelection,
    swapMealSelection,
    updateCustomerImage,
    updateCustomerDetails,
    deleteCustomer,
    updateSubscriptionDetails,
    setCustomerCredentials,
  } = useStore();

  const [alert, setAlert] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [confirmMealId, setConfirmMealId] = useState<string | null>(null);
  const [mealSelectedOption, setMealSelectedOption] = useState<string>("");
  const [mealDeliveryMode, setMealDeliveryMode] = useState<"local" | "delivery">("local");
  const [mealDeliveryType, setMealDeliveryType] = useState<DeliveryType>("internal");
  const [mealDeliveryAddress, setMealDeliveryAddress] = useState("");
  const [mealInternalDriverId, setMealInternalDriverId] = useState("");
  const [mealVehiclePlate, setMealVehiclePlate] = useState("سيارة المطعم");
  const [mealExternalDriverId, setMealExternalDriverId] = useState("");
  const [mealExternalDriverFee, setMealExternalDriverFee] = useState<number>(15);
  const [mealDeliveryNotes, setMealDeliveryNotes] = useState("");

  const internalDrivers = useMemo(
    () => db.staff.filter((s) => s.isActive && s.role === "driver"),
    [db.staff]
  );
  const activeExternalDrivers = useMemo(
    () => (db.externalDrivers ?? []).filter((d) => d.isActive),
    [db.externalDrivers]
  );
  const [confirmRefundMealId, setConfirmRefundMealId] = useState<string | null>(null);
  const [credModalOpen, setCredModalOpen] = useState(false);
  const [credForm, setCredForm] = useState({ username: "", email: "", password: "" });
  const [credError, setCredError] = useState<string | null>(null);
  const [credSaving, setCredSaving] = useState(false);
  const [swapFromMealId, setSwapFromMealId] = useState<string | null>(null);
  const [swapToMealId, setSwapToMealId] = useState<string>("");

  const [editingCustomer, setEditingCustomer] = useState(false);
  const [confirmDeleteCustomer, setConfirmDeleteCustomer] = useState(false);
  const [custForm, setCustForm] = useState({ fullName: "", nationalId: "", phone: "", notes: "" });

  const [editingSub, setEditingSub] = useState(false);
  const [subForm, setSubForm] = useState<{
    packageName: string;
    startDate: string;
    endDate: string;
    durationDays: number;
    status: "active" | "expired" | "paused";
    quotas: { id: string; allowedCount: number; weightGrams: number }[];
  } | null>(null);

  const [viewInvoice, setViewInvoice] = useState<TaxInvoice | null>(null);
  const [viewVoucher, setViewVoucher] = useState<ReceiptVoucher | null>(null);

  const customer = db.customers.find((c) => c.id === customerId);

  const customerSubs = useMemo(
    () => db.subscriptions.filter((s) => s.customerId === customerId),
    [db.subscriptions, customerId]
  );

  const activeSub = customerSubs.find((s) => s.status === "active");
  const pastSubs = customerSubs.filter((s) => s.id !== activeSub?.id);

  const activeQuotas = useMemo(
    () => (activeSub ? db.quotas.filter((q) => q.subscriptionId === activeSub.id) : []),
    [db.quotas, activeSub]
  );

  const activeSelections = useMemo(
    () =>
      activeSub
        ? db.selections.filter((sel) => sel.subscriptionId === activeSub.id)
        : [],
    [db.selections, activeSub]
  );

  const activeInvoice = useMemo(
    () => (activeSub ? db.taxInvoices.find((i) => i.subscriptionId === activeSub.id) ?? null : null),
    [db.taxInvoices, activeSub]
  );

  const customerVouchers = useMemo(
    () => db.receiptVouchers.filter((v) => v.customerId === customerId),
    [db.receiptVouchers, customerId]
  );

  if (!customer) {
    return (
      <AdminShell title="ملف المشترك">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <p className="text-slate-600 font-bold mb-3">لم يتم العثور على هذا المشترك.</p>
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700"
          >
            <ArrowRight className="w-4 h-4" />
            العودة إلى قائمة المشتركين
          </Link>
        </div>
        {viewInvoice && (
        <TaxInvoiceModal
          invoice={viewInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setViewInvoice(null)}
        />
      )}

      {viewVoucher && (
        <ReceiptVoucherModal
          voucher={viewVoucher}
          sellerName={db.businessProfile.sellerName}
          onClose={() => setViewVoucher(null)}
        />
      )}
    </AdminShell>
    );
  }

  const totalAllowed = activeQuotas.reduce((acc, q) => acc + q.allowedCount, 0);
  const totalUsed = activeQuotas.reduce((acc, q) => acc + q.usedCount, 0);
  const totalRemaining = Math.max(0, totalAllowed - totalUsed);

  const handleRecordMeal = (mealId: string) => {
    if (!activeSub) return;
    const deliveryPayload =
      mealDeliveryMode === "delivery"
        ? {
            deliveryType: mealDeliveryType,
            deliveryAddress: mealDeliveryAddress,
            internalDriverId:
              mealDeliveryType === "internal"
                ? mealInternalDriverId || internalDrivers[0]?.id
                : undefined,
            vehiclePlate:
              mealDeliveryType === "internal" ? mealVehiclePlate : undefined,
            externalDriverId:
              mealDeliveryType === "external"
                ? mealExternalDriverId || activeExternalDrivers[0]?.id
                : undefined,
            externalDriverFee:
              mealDeliveryType === "external" ? mealExternalDriverFee : 0,
            deliveryNotes: mealDeliveryNotes,
          }
        : undefined;

    const chosenMeal = db.meals.find((m) => m.id === mealId);
    const hiddenPreps = db.hiddenPreparationTypes ?? [];
    const activeMealOpts = (chosenMeal?.preparationOptions ?? []).filter(
      (opt) => !hiddenPreps.includes(opt)
    );
    const resolvedOption =
      activeMealOpts.length > 0
        ? mealSelectedOption || activeMealOpts[0]
        : undefined;

    const res = recordMealSelection(
      activeSub.id,
      mealId,
      1,
      undefined,
      deliveryPayload,
      resolvedOption
    );
    if (!res.ok) {
      setAlert({ type: "err", text: res.error ?? "تعذر تسجيل الوجبة." });
      return;
    }
    setConfirmMealId(null);
    setMealSelectedOption("");
    setMealDeliveryMode("local");
    setMealDeliveryAddress("");
    setMealDeliveryNotes("");
    const mealName = db.meals.find((m) => m.id === mealId)?.name ?? "الوجبة";
    setAlert({
      type: "ok",
      text: res.data?.deliveryOrder
        ? `تم صرف وجبة "${mealName}" وإرسال طلب التوصيل #${res.data.deliveryOrder.orderNumber} إلى لوحة الموصل.`
        : `تمت الموافقة على صرف وجبة "${mealName}" وخصمها من رصيد العميل.`,
    });
  };

  const whatsappPhone = customer.phone.replace(/^0/, "966").replace(/[^\d]/g, "");
  const whatsappMessage = encodeURIComponent(
    `مرحباً ${customer.fullName}، معك مطعم رجيم وأكثر. نذكرك بإمكانية تجديد اشتراكك واختيار باقتك المناسبة عبر بوابة العملاء.`
  );
  const whatsappUrl = `https://wa.me/${whatsappPhone}?text=${whatsappMessage}`;

  return (
    <AdminShell
      title={customer.fullName}
      subtitle="ملف المشترك، تفاصيل الحصص المسموحة، وسجل الوجبات المختارة"
      action={
        <div className="flex items-center gap-2">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-bold hover:bg-slate-50"
          >
            <ArrowRight className="w-4 h-4" />
            المشتركين
          </Link>
          {permissions.createSubscription && (
            <Link
              href={`/admin/subscriptions/new?customerId=${customer.id}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold"
            >
              <PlusCircle className="w-4 h-4" />
              {activeSub ? "تجديد / تمديد الاشتراك" : "إضافة اشتراك جديد"}
            </Link>
          )}
        </div>
      }
    >
      {/* Customer Info Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5 text-sm">
          {customer.imageUrl ? (
            <img
              src={customer.imageUrl}
              alt={customer.fullName}
              className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
              <User className="w-7 h-7" />
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex items-center gap-2 text-slate-600">
                <CreditCard className="w-4 h-4 text-emerald-600" />
                <span>رقم الهوية:</span>
                <strong className="text-slate-900">{customer.nationalId || "—"}</strong>
              </div>
              <div className="flex items-center gap-2 text-slate-600">
                <Phone className="w-4 h-4 text-emerald-600" />
                <span>رقم الجوال:</span>
                <strong className="text-slate-900">{customer.phone || "—"}</strong>
              </div>
            </div>
            {customer.notes && (
              <div className="text-xs bg-slate-100 text-slate-700 px-3 py-1 rounded-lg inline-block">
                ملاحظة: {customer.notes}
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <ImageUploadField
            label="صورة العميل (اختياري)"
            value={customer.imageUrl}
            onChange={(val) => updateCustomerImage(customer.id, val)}
          />
          {permissions.editCustomerAndSub && (
            <>
              <button
                type="button"
                onClick={() => {
                  setCustForm({
                    fullName: customer.fullName,
                    nationalId: customer.nationalId,
                    phone: customer.phone,
                    notes: customer.notes ?? "",
                  });
                  setEditingCustomer((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
              >
                <Edit3 className="w-4 h-4 text-emerald-600" />
                تعديل بيانات العميل
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteCustomer(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-xs font-bold transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                حذف المشترك
              </button>
            </>
          )}
          {(permissions.editCustomerAndSub || permissions.createSubscription) && (
            <button
              type="button"
              onClick={() => {
                setCredForm({
                  username: customer.username ?? "",
                  email: customer.email ?? "",
                  password: "",
                });
                setCredError(null);
                setCredModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-teal-200 bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-bold cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-teal-700" />
              كلمة مرور العميل
            </button>
          )}
          {customer.phone && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              رسالة تجديد عبر واتساب
            </a>
          )}
        </div>
      </div>

      {/* Admin Edit Customer Form */}
      {editingCustomer && permissions.editCustomerAndSub && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = updateCustomerDetails(customer.id, custForm);
            if (!res.ok) setAlert({ type: "err", text: res.error ?? "تعذر التحديث." });
            else {
              setEditingCustomer(false);
              setAlert({ type: "ok", text: "تم تحديث بيانات العميل بنجاح." });
            }
          }}
          className="mb-6 bg-white rounded-2xl border-2 border-emerald-200 p-5 space-y-3"
        >
          <div className="font-bold text-slate-900 text-sm">تعديل بيانات العميل (صلاحية المدير)</div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              value={custForm.fullName}
              onChange={(e) => setCustForm((f) => ({ ...f, fullName: e.target.value }))}
              placeholder="الاسم الكامل"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={custForm.nationalId}
              onChange={(e) => setCustForm((f) => ({ ...f, nationalId: e.target.value }))}
              placeholder="رقم الهوية الوطنية"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={custForm.phone}
              onChange={(e) => setCustForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="رقم الجوال"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <input
              type="text"
              value={custForm.notes}
              onChange={(e) => setCustForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="ملاحظات"
              className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              حفظ التعديلات
            </button>
            <button
              type="button"
              onClick={() => setEditingCustomer(false)}
              className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
          </div>
        </form>
      )}

      {/* Centered Accessible Modals for Meal Issue & Refund Confirmation */}
      <AccessibleModal
        open={Boolean(confirmMealId)}
        onClose={() => setConfirmMealId(null)}
        title="تأكيد صرف الوجبة"
      >
        {(() => {
          const m = db.meals.find((meal) => meal.id === confirmMealId);
          const matchingAllergens =
            customer.allergies && m?.allergens
              ? m.allergens.filter((a) => customer.allergies?.includes(a))
              : [];
          return (
            <div className="space-y-4 text-sm">
              <p className="text-slate-700 leading-relaxed">
                هل توافق على صرف وجبة <strong>«{m?.name ?? "الوجبة"}»</strong> وخصمها من رصيد
                العميل <strong>{customer.fullName}</strong>؟
              </p>
              {matchingAllergens.length > 0 && (
                <div className="bg-rose-50 border border-rose-300 text-rose-900 rounded-xl p-3 text-xs font-bold">
                  تحذير حساسية: هذه الوجبة تحتوي على ({matchingAllergens.join("، ")}) المسجلة في
                  ملف حساسية العميل!
                </div>
              )}

              {(() => {
                const hiddenPreps = db.hiddenPreparationTypes ?? [];
                const activeOpts = (m?.preparationOptions ?? []).filter(
                  (opt) => !hiddenPreps.includes(opt)
                );
                if (activeOpts.length === 0) return null;
                return (
                <div className="space-y-1.5 pt-1 text-xs">
                  <label className="block font-bold text-slate-700">
                    اختر نوع / طريقة تحضير الوجبة:
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {activeOpts.map((opt) => {
                      const activeOpt =
                        (mealSelectedOption || activeOpts[0]) === opt;
                      const optImg =
                        m?.preparationOptionImages?.[opt]?.[0] ??
                        db.preparationImages?.[opt]?.[0];
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setMealSelectedOption(opt)}
                          className={`px-3 py-1.5 rounded-xl font-bold border inline-flex items-center gap-2 ${
                            activeOpt
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {optImg && (
                            <img
                              src={optImg}
                              alt={opt}
                              className="w-7 h-7 rounded-lg object-cover border border-white/60 bg-white"
                            />
                          )}
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                );
              })()}

              <div className="space-y-2.5 pt-2 border-t border-slate-100 text-xs">
                <label className="block font-bold text-slate-700">نوع الاستلام:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setMealDeliveryMode("local")}
                    className={`py-2 rounded-xl font-bold border ${
                      mealDeliveryMode === "local"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    محلي (استلام من المطعم)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMealDeliveryMode("delivery")}
                    className={`py-2 rounded-xl font-bold border ${
                      mealDeliveryMode === "delivery"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    توصيل
                  </button>
                </div>

                {mealDeliveryMode === "delivery" && (
                  <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setMealDeliveryType("internal")}
                        className={`py-2 rounded-lg font-bold border ${
                          mealDeliveryType === "internal"
                            ? "bg-teal-600 text-white border-teal-600"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        توصيل سيارة المحل
                      </button>
                      <button
                        type="button"
                        onClick={() => setMealDeliveryType("external")}
                        className={`py-2 rounded-lg font-bold border ${
                          mealDeliveryType === "external"
                            ? "bg-amber-600 text-white border-amber-600"
                            : "bg-white text-slate-700 border-slate-200"
                        }`}
                      >
                        توصيل خارجي
                      </button>
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        عنوان التوصيل *
                      </label>
                      <input
                        type="text"
                        value={mealDeliveryAddress}
                        onChange={(e) => setMealDeliveryAddress(e.target.value)}
                        placeholder="الحي، الشارع، رقم المبنى..."
                        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>

                    {mealDeliveryType === "internal" ? (
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            الموظف الموصل *
                          </label>
                          <select
                            value={mealInternalDriverId || internalDrivers[0]?.id || ""}
                            onChange={(e) => setMealInternalDriverId(e.target.value)}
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
                            value={mealVehiclePlate}
                            onChange={(e) => setMealVehiclePlate(e.target.value)}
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
                            value={
                              mealExternalDriverId || activeExternalDrivers[0]?.id || ""
                            }
                            onChange={(e) => {
                              const id = e.target.value;
                              setMealExternalDriverId(id);
                              const found = activeExternalDrivers.find(
                                (d) => d.id === id
                              );
                              if (found)
                                setMealExternalDriverFee(found.defaultFeePerOrder);
                            }}
                            className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                          >
                            {activeExternalDrivers.length === 0 ? (
                              <option value="">لا يوجد موصل خارجي مفعل</option>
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
                            value={mealExternalDriverFee}
                            onChange={(e) =>
                              setMealExternalDriverFee(Number(e.target.value))
                            }
                            className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white font-bold"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        ملاحظات التوصيل (اختياري)
                      </label>
                      <input
                        type="text"
                        value={mealDeliveryNotes}
                        onChange={(e) => setMealDeliveryNotes(e.target.value)}
                        placeholder="ملاحظات للموصل..."
                        className="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmMealId(null)}
                  className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => confirmMealId && handleRecordMeal(confirmMealId)}
                  className="min-h-11 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                >
                  موافقة وتأكيد الصرف
                </button>
              </div>
            </div>
          );
        })()}
      </AccessibleModal>

      <AccessibleModal
        open={confirmDeleteCustomer}
        onClose={() => setConfirmDeleteCustomer(false)}
        title="تأكيد حذف المشترك"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-700">
            هل أنت متأكد من حذف المشترك <strong>«{customer.fullName}»</strong>؟ سيتم حذف ملفه
            واشتراكاته المرتبطة نهائياً.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteCustomer(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => {
                const res = deleteCustomer(customer.id);
                setConfirmDeleteCustomer(false);
                if (!res.ok) {
                  setAlert({ type: "err", text: res.error ?? "تعذر الحذف." });
                } else {
                  router.push("/admin");
                }
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
            >
              تأكيد الحذف
            </button>
          </div>
        </div>
      </AccessibleModal>

      <AccessibleModal
        open={credModalOpen}
        onClose={() => !credSaving && setCredModalOpen(false)}
        title={`بيانات دخول العميل — ${customer.fullName}`}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setCredError(null);
            if (credForm.password.trim() && credForm.password.trim().length < 4) {
              setCredError("يجب أن تتكون كلمة المرور من 4 خانات على الأقل.");
              return;
            }
            if (!credForm.password.trim() && !credForm.username.trim() && !credForm.email.trim()) {
              setCredError("يرجى إدخال كلمة المرور أو اسم المستخدم أو البريد الإلكتروني.");
              return;
            }
            setCredSaving(true);
            try {
              const res = await setCustomerCredentials({
                customerId: customer.id,
                username: credForm.username,
                email: credForm.email,
                password: credForm.password,
              });
              if (!res.ok) {
                setCredError(res.error ?? "تعذر تحديث بيانات الدخول.");
              } else {
                setCredModalOpen(false);
                setAlert({
                  type: "ok",
                  text: "تم حفظ بيانات دخول العميل (اسم المستخدم/البريد وكلمة المرور) في قاعدة البيانات بنجاح.",
                });
              }
            } finally {
              setCredSaving(false);
            }
          }}
          className="space-y-3 text-sm"
        >
          {credError && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3 py-2.5 rounded-xl">
              {credError}
            </div>
          )}
          <div>
            <label htmlFor="cust-cred-username" className="block text-xs font-semibold text-slate-700 mb-1">
              اسم المستخدم (اختياري)
            </label>
            <input
              id="cust-cred-username"
              type="text"
              value={credForm.username}
              onChange={(e) => setCredForm((f) => ({ ...f, username: e.target.value }))}
              placeholder="مثال: ahmed99"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base"
            />
          </div>
          <div>
            <label htmlFor="cust-cred-email" className="block text-xs font-semibold text-slate-700 mb-1">
              البريد الإلكتروني (اختياري)
            </label>
            <input
              id="cust-cred-email"
              type="email"
              value={credForm.email}
              onChange={(e) => setCredForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="customer@example.com"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base"
            />
          </div>
          <div>
            <label htmlFor="cust-cred-pass" className="block text-xs font-semibold text-slate-700 mb-1">
              كلمة المرور الجديدة (4 خانات أو أكثر)
            </label>
            <input
              id="cust-cred-pass"
              type="text"
              autoComplete="off"
              value={credForm.password}
              onChange={(e) => setCredForm((f) => ({ ...f, password: e.target.value }))}
              placeholder="اتركه فارغاً للإبقاء على كلمة المرور الحالية"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-base"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCredModalOpen(false)}
              className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={credSaving}
              className="min-h-11 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold disabled:opacity-60"
            >
              {credSaving ? "جاري الحفظ..." : "حفظ بيانات الدخول"}
            </button>
          </div>
        </form>
      </AccessibleModal>

      <AccessibleModal
        open={Boolean(confirmRefundMealId)}
        onClose={() => setConfirmRefundMealId(null)}
        title="تأكيد استرجاع وجبة"
      >
        <div className="space-y-4 text-sm">
          <p className="text-slate-700 leading-relaxed">
            هل تريد فعلاً استرجاع وجبة{" "}
            <strong>
              «{db.meals.find((m) => m.id === confirmRefundMealId)?.name ?? "الوجبة"}»
            </strong>{" "}
            وإعادتها إلى رصيد العميل <strong>{customer.fullName}</strong>؟
          </p>
          <div className="flex gap-2 justify-end pt-1">
            <button
              type="button"
              onClick={() => setConfirmRefundMealId(null)}
              className="min-h-11 px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={() => {
                if (!activeSub || !confirmRefundMealId) return;
                const mealName = db.meals.find((m) => m.id === confirmRefundMealId)?.name ?? "الوجبة";
                const res = refundMealSelection(activeSub.id, confirmRefundMealId);
                setConfirmRefundMealId(null);
                if (!res.ok) setAlert({ type: "err", text: res.error ?? "تعذر الاسترجاع" });
                else setAlert({ type: "ok", text: `تم استرجاع وجبة "${mealName}" وإعادتها لرصيد العميل.` });
              }}
              className="min-h-11 px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
            >
              تأكيد الاسترجاع للرصيد
            </button>
          </div>
        </div>
      </AccessibleModal>

      {/* Prominent Alert Banner */}
      {alert && (
        <div
          className={`mb-6 px-4 py-3.5 rounded-2xl border flex items-center gap-3 text-sm font-bold ${
            alert.type === "err"
              ? "bg-rose-50 border-rose-300 text-rose-800"
              : "bg-emerald-50 border-emerald-300 text-emerald-800"
          }`}
        >
          {alert.type === "err" ? (
            <AlertOctagon className="w-5 h-5 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      {/* Active Subscription */}
      {activeSub ? (
        <div className="space-y-6 mb-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    الاشتراك الحالي النشط
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {activeSub.packageName}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-2">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    من {activeSub.startDate} إلى {activeSub.endDate} ({activeSub.durationDays} يوم)
                  </span>
                  <span>
                    • القيمة: <strong>{activeSub.totalAmount} ر.س</strong> • المدفوع:{" "}
                    <strong className="text-emerald-700">{activeSub.paidAmount} ر.س</strong>
                    {activeSub.totalAmount > activeSub.paidAmount && (
                      <span className="text-rose-700 mr-1">
                        (متبقي {(activeSub.totalAmount - activeSub.paidAmount).toFixed(2)} ر.س)
                      </span>
                    )}
                  </span>
                </div>
                {activeInvoice && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setViewInvoice(activeInvoice)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      الفاتورة الضريبية + QR ({activeInvoice.invoiceNumber})
                    </button>
                    {customerVouchers.slice(0, 2).map((rv) => (
                      <button
                        key={rv.id}
                        type="button"
                        onClick={() => setViewVoucher(rv)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold"
                      >
                        <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                        سند قبض {rv.voucherNumber} ({rv.amount} ر.س)
                      </button>
                    ))}
                    {permissions.editCustomerAndSub && (
                      <button
                        type="button"
                        onClick={() => {
                          setSubForm({
                            packageName: activeSub.packageName,
                            startDate: activeSub.startDate,
                            endDate: activeSub.endDate,
                            durationDays: activeSub.durationDays,
                            status: activeSub.status,
                            quotas: activeQuotas.map((q) => ({
                              id: q.id,
                              allowedCount: q.allowedCount,
                              weightGrams: q.weightGrams,
                            })),
                          });
                          setEditingSub((v) => !v);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        تعديل الاشتراك والحصص
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-4 bg-emerald-50 px-4 py-2.5 rounded-xl">
                <div className="text-center">
                  <div className="text-[11px] text-emerald-700 font-semibold">المتبقي</div>
                  <div className="text-xl font-extrabold text-emerald-800">{totalRemaining}</div>
                </div>
                <div className="h-7 w-px bg-emerald-200" />
                <div className="text-center">
                  <div className="text-[11px] text-slate-600 font-semibold">المستهلك</div>
                  <div className="text-xl font-extrabold text-slate-800">{totalUsed}</div>
                </div>
                <div className="h-7 w-px bg-emerald-200" />
                <div className="text-center">
                  <div className="text-[11px] text-slate-600 font-semibold">الإجمالي</div>
                  <div className="text-xl font-extrabold text-slate-800">{totalAllowed}</div>
                </div>
              </div>
            </div>

            {/* Admin Edit Subscription Form */}
            {editingSub && subForm && permissions.editCustomerAndSub && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const res = updateSubscriptionDetails(activeSub.id, subForm);
                  if (!res.ok) setAlert({ type: "err", text: res.error ?? "تعذر التعديل." });
                  else {
                    setEditingSub(false);
                    setAlert({ type: "ok", text: "تم تعديل بيانات الاشتراك والحصص بنجاح." });
                  }
                }}
                className="mt-4 p-4 rounded-xl bg-slate-50 border border-emerald-200 space-y-3"
              >
                <div className="font-bold text-xs text-slate-900">
                  تعديل الاشتراك الحالي والحصص (صلاحية المدير)
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                  <input
                    type="text"
                    value={subForm.packageName}
                    onChange={(e) =>
                      setSubForm((f) => (f ? { ...f, packageName: e.target.value } : f))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  />
                  <input
                    type="date"
                    value={subForm.startDate}
                    onChange={(e) =>
                      setSubForm((f) => (f ? { ...f, startDate: e.target.value } : f))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    type="date"
                    value={subForm.endDate}
                    onChange={(e) =>
                      setSubForm((f) => (f ? { ...f, endDate: e.target.value } : f))
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={subForm.durationDays}
                    onChange={(e) =>
                      setSubForm((f) =>
                        f ? { ...f, durationDays: Number(e.target.value) } : f
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <select
                    value={subForm.status}
                    onChange={(e) =>
                      setSubForm((f) =>
                        f
                          ? { ...f, status: e.target.value as "active" | "expired" | "paused" }
                          : f
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-bold"
                  >
                    <option value="active">نشط</option>
                    <option value="paused">موقوف</option>
                    <option value="expired">منتهي</option>
                  </select>
                </div>
                <div className="grid sm:grid-cols-2 gap-2 text-xs">
                  {subForm.quotas.map((sq, idx) => {
                    const orig = activeQuotas.find((q) => q.id === sq.id);
                    const meal = db.meals.find((m) => m.id === orig?.mealId);
                    return (
                      <div
                        key={sq.id}
                        className="flex items-center justify-between gap-2 bg-white p-2 rounded-lg border border-slate-200"
                      >
                        <span className="font-bold">{meal?.name ?? "وجبة"}</span>
                        <div className="flex items-center gap-1.5">
                          <span>العدد:</span>
                          <input
                            type="number"
                            min={orig?.usedCount ?? 0}
                            value={sq.allowedCount}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setSubForm((f) =>
                                f
                                  ? {
                                      ...f,
                                      quotas: f.quotas.map((item, i) =>
                                        i === idx ? { ...item, allowedCount: val } : item
                                      ),
                                    }
                                  : f
                              );
                            }}
                            className="w-16 px-2 py-1 rounded border border-slate-300 font-bold text-center"
                          />
                          <span>جم:</span>
                          <input
                            type="number"
                            min={50}
                            step={10}
                            value={sq.weightGrams}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              setSubForm((f) =>
                                f
                                  ? {
                                      ...f,
                                      quotas: f.quotas.map((item, i) =>
                                        i === idx ? { ...item, weightGrams: val } : item
                                      ),
                                    }
                                  : f
                              );
                            }}
                            className="w-16 px-2 py-1 rounded border border-slate-300 font-bold text-center"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                  >
                    حفظ تعديلات الاشتراك
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSub(false)}
                    className="px-4 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}

            {/* Swap Meal Inline Panel */}
            {swapFromMealId && (
              <div className="mt-4 p-4 rounded-xl bg-teal-50 border border-teal-200 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-bold text-teal-950">
                  استبدال وجبة «{db.meals.find((m) => m.id === swapFromMealId)?.name}» بوجبة:
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={swapToMealId}
                    onChange={(e) => setSwapToMealId(e.target.value)}
                    className="px-3 py-1.5 rounded-lg border border-teal-300 bg-white text-xs font-bold"
                  >
                    <option value="">— اختر الوجبة البديلة —</option>
                    {activeQuotas
                      .filter((oq) => oq.mealId !== swapFromMealId && oq.usedCount < oq.allowedCount)
                      .map((oq) => {
                        const m = db.meals.find((ml) => ml.id === oq.mealId);
                        return (
                          <option key={oq.mealId} value={oq.mealId}>
                            {m?.name ?? "وجبة"} (متبقي {oq.allowedCount - oq.usedCount})
                          </option>
                        );
                      })}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const res = swapMealSelection(activeSub.id, swapFromMealId, swapToMealId);
                      if (!res.ok) setAlert({ type: "err", text: res.error ?? "تعذر الاستبدال." });
                      else {
                        setAlert({ type: "ok", text: "تم استبدال الوجبة وتحديث الحصص بنجاح." });
                        setSwapFromMealId(null);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-600 text-white text-xs font-bold"
                  >
                    تأكيد الاستبدال
                  </button>
                  <button
                    type="button"
                    onClick={() => setSwapFromMealId(null)}
                    className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-bold"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {/* Quotas Grid */}
            <h3 className="font-bold text-slate-900 mt-5 mb-3">
              تفاصيل حصص الوجبات المسموحة (يُمنع التجاوز تلقائياً)
            </h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {activeQuotas.map((q) => {
                const meal = db.meals.find((m) => m.id === q.mealId);
                const category = db.categories.find((c) => c.id === meal?.categoryId);
                const remaining = Math.max(0, q.allowedCount - q.usedCount);
                const exhausted = remaining === 0;
                const percent = Math.min(100, Math.round((q.usedCount / q.allowedCount) * 100));

                return (
                  <div
                    key={q.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      exhausted
                        ? "bg-rose-50/60 border-rose-200"
                        : "bg-slate-50/70 border-slate-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          {category?.name ?? "تصنيف"} • {q.weightGrams} جم
                        </div>
                        <div className="text-base font-extrabold text-slate-900 mt-0.5">
                          {meal?.name ?? "وجبة"}
                        </div>
                      </div>

                      {exhausted ? (
                        <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800">
                          اكتمل الحد المسموح
                        </span>
                      ) : (
                        <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800">
                          متبقي {remaining}
                        </span>
                      )}
                    </div>

                    {/* Progress bar */}
                    <div className="mt-3">
                      <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                        <span>المستهلك: {q.usedCount}</span>
                        <span>المسموح: {q.allowedCount}</span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            exhausted ? "bg-rose-500" : "bg-emerald-600"
                          }`}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 pt-3 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {q.usedCount > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmRefundMealId(q.mealId)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold"
                              title="استرجاع وجبة لم يستلمها العميل"
                            >
                              <RotateCcw className="w-3 h-3" />
                              استرجاع
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSwapFromMealId(q.mealId);
                                setSwapToMealId("");
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 text-[11px] font-bold"
                              title="استبدال بوجبة أخرى"
                            >
                              <ArrowLeftRight className="w-3 h-3" />
                              استبدال
                            </button>
                          </>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmMealId(q.mealId)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                          exhausted
                            ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
                            : "bg-emerald-600 hover:bg-emerald-700 text-white"
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        تسجيل وجبة
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Meal Selections History */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-4">
              <History className="w-5 h-5 text-emerald-600" />
              سجل الوجبات المختارة في الاشتراك الحالي
            </h3>

            {activeSelections.length === 0 ? (
              <p className="text-sm text-slate-500">لم يتم تسجيل أي وجبات في هذا الاشتراك بعد.</p>
            ) : (
              <div className="divide-y divide-slate-100">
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
                      className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2 font-bold text-slate-800">
                          <span>
                            {meal?.name ?? "وجبة"} (×{sel.quantity})
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        {sel.notes && (
                          <div className="text-xs text-slate-500 mt-0.5">{sel.notes}</div>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        بواسطة: {sel.recordedBy} •{" "}
                        {new Date(sel.selectedAt).toLocaleString("ar-SA")}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Clock className="w-6 h-6 text-amber-600" />
            <div>
              <div className="font-bold text-amber-900">لا يوجد اشتراك نشط حالياً</div>
              <div className="text-xs text-amber-700 mt-0.5">
                يمكنك إنشاء اشتراك جديد لهذا العميل من الزر أعلاه.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Past Subscriptions */}
      {pastSubs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="font-bold text-slate-900 mb-3">الاشتراكات السابقة</h3>
          <div className="space-y-3">
            {pastSubs.map((sub) => (
              <div
                key={sub.id}
                className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <div className="font-bold text-slate-800">{sub.packageName}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    من {sub.startDate} إلى {sub.endDate} • {sub.totalMeals} وجبة
                  </div>
                </div>
                <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-200 text-slate-700">
                  منتهي
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {viewInvoice && (
        <TaxInvoiceModal
          invoice={viewInvoice}
          businessAddress={db.businessProfile.address}
          onClose={() => setViewInvoice(null)}
        />
      )}

      {viewVoucher && (
        <ReceiptVoucherModal
          voucher={viewVoucher}
          sellerName={db.businessProfile.sellerName}
          onClose={() => setViewVoucher(null)}
        />
      )}
    </AdminShell>
  );
}
