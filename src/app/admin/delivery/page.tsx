"use client";

import React, { useMemo, useState } from "react";
import {
  Truck,
  UserCheck,
  Car,
  Plus,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  Camera,
  Wallet,
  Phone,
  MapPin,
  Receipt,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AccessibleModal } from "@/components/AccessibleModal";
import { ImageUploadField } from "@/components/ImageUploadField";
import { useStore } from "@/lib/store";
import {
  DELIVERY_STATUS_LABELS,
  DeliveryOrder,
  DeliveryStatus,
  DeliveryType,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from "@/types/database";

const STATUS_BADGE: Record<DeliveryStatus, string> = {
  pending: "bg-slate-100 text-slate-700",
  out_for_delivery: "bg-blue-100 text-blue-800",
  delivered: "bg-emerald-100 text-emerald-800",
  delayed: "bg-amber-100 text-amber-800",
  returned: "bg-rose-100 text-rose-800",
};

export default function DeliveryManagementPage() {
  const {
    db,
    activeStaff,
    permissions,
    addExternalDriver,
    toggleExternalDriver,
    createDeliveryOrder,
    updateDeliveryStatus,
    approveDeliveryReturn,
    rejectDeliveryReturn,
    settleExternalDriver,
  } = useStore();

  const isDriverOnly = activeStaff.role === "driver";
  const [activeTab, setActiveTab] = useState<"orders" | "external">("orders");
  const [typeFilter, setTypeFilter] = useState<"all" | DeliveryType>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | DeliveryStatus>("all");

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Create Delivery Order Modal
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [orderForm, setOrderForm] = useState({
    customerId: "",
    customerName: "",
    customerPhone: "",
    deliveryAddress: "",
    itemsSummary: "",
    deliveryType: "internal" as DeliveryType,
    internalDriverId: "",
    vehiclePlate: "سيارة المطعم",
    externalDriverId: "",
    externalDriverFee: 15,
    customerDeliveryFee: 0,
    deliveryNotes: "",
  });

  // Delivery Action Modal (Delivered with Photo, Delay, or Return)
  const [actionOrder, setActionOrder] = useState<DeliveryOrder | null>(null);
  const [actionStatus, setActionStatus] = useState<DeliveryStatus>("delivered");
  const [actionNotes, setActionNotes] = useState("");
  const [actionPhoto, setActionPhoto] = useState("");

  // Photo preview modal
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);

  // External Driver Form
  const [extForm, setExtForm] = useState({
    name: "",
    phone: "",
    vehicleInfo: "سيارة خاصة",
    defaultFeePerOrder: 15,
  });

  // Settlement Modal
  const [settleTarget, setSettleTarget] = useState<{
    driverId: string;
    driverName: string;
    orderIds: string[];
    totalAmount: number;
  } | null>(null);
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>("cash");
  const [settleNotes, setSettleNotes] = useState("");

  const internalDrivers = useMemo(
    () => db.staff.filter((s) => s.isActive && s.role === "driver"),
    [db.staff]
  );

  const allDeliveryOrders = useMemo(() => db.deliveryOrders ?? [], [db.deliveryOrders]);
  const externalDrivers = useMemo(() => db.externalDrivers ?? [], [db.externalDrivers]);
  const settlements = useMemo(() => db.driverSettlements ?? [], [db.driverSettlements]);
  const pendingManagerReturns = useMemo(
    () =>
      activeStaff.role === "admin"
        ? allDeliveryOrders.filter(
            (o) => o.status === "returned" && o.returnApprovalStatus === "pending"
          )
        : [],
    [allDeliveryOrders, activeStaff.role]
  );

  const visibleOrders = useMemo(() => {
    return allDeliveryOrders.filter((o) => {
      if (isDriverOnly) {
        if (o.deliveryType !== "internal") return false;
        if (o.internalDriverId && o.internalDriverId !== activeStaff.id) return false;
      }
      if (typeFilter !== "all" && o.deliveryType !== typeFilter) return false;
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      return true;
    });
  }, [allDeliveryOrders, isDriverOnly, activeStaff.id, typeFilter, statusFilter]);

  const stats = useMemo(() => {
    const base = isDriverOnly
      ? allDeliveryOrders.filter(
          (o) =>
            o.deliveryType === "internal" &&
            (!o.internalDriverId || o.internalDriverId === activeStaff.id)
        )
      : allDeliveryOrders;
    const total = base.length;
    const active = base.filter(
      (o) => o.status === "pending" || o.status === "out_for_delivery"
    ).length;
    const delivered = base.filter((o) => o.status === "delivered").length;
    const issues = base.filter(
      (o) => o.status === "delayed" || o.status === "returned"
    ).length;
    const unpaidExternal = allDeliveryOrders
      .filter((o) => o.deliveryType === "external" && !o.settledAt)
      .reduce((acc, o) => acc + (o.externalDriverFee ?? 0), 0);
    return { total, active, delivered, issues, unpaidExternal };
  }, [allDeliveryOrders, isDriverOnly, activeStaff.id]);

  const externalDriverAccounts = useMemo(() => {
    return externalDrivers.map((drv) => {
      const orders = allDeliveryOrders.filter(
        (o) => o.deliveryType === "external" && o.externalDriverId === drv.id
      );
      const totalEarned = orders.reduce((acc, o) => acc + (o.externalDriverFee ?? 0), 0);
      const settledOrders = orders.filter((o) => Boolean(o.settledAt));
      const unsettledOrders = orders.filter((o) => !o.settledAt);
      const totalSettled = settledOrders.reduce(
        (acc, o) => acc + (o.externalDriverFee ?? 0),
        0
      );
      const remainingDue = unsettledOrders.reduce(
        (acc, o) => acc + (o.externalDriverFee ?? 0),
        0
      );
      return {
        driver: drv,
        ordersCount: orders.length,
        deliveredCount: orders.filter((o) => o.status === "delivered").length,
        returnedCount: orders.filter((o) => o.status === "returned").length,
        totalEarned,
        totalSettled,
        remainingDue,
        unsettledOrderIds: unsettledOrders.map((o) => o.id),
      };
    });
  }, [externalDrivers, allDeliveryOrders]);

  if (!permissions.manageDelivery) {
    return (
      <AdminShell title="إدارة التوصيل والمناديب">
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-6 flex items-start gap-3 text-amber-900">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">صلاحية مقيدة</div>
            <p className="text-sm mt-1">لا تملك صلاحية إدارة التوصيل.</p>
          </div>
        </div>
      </AdminShell>
    );
  }

  const openActionModal = (order: DeliveryOrder, targetStatus: DeliveryStatus) => {
    setActionOrder(order);
    setActionStatus(targetStatus);
    setActionNotes(order.deliveryNotes ?? "");
    setActionPhoto(order.deliveryPhotoUrl ?? "");
  };

  const handleSaveOrderAction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionOrder) return;
    if (
      (actionStatus === "delayed" || actionStatus === "returned") &&
      !actionNotes.trim()
    ) {
      setFeedback({
        type: "err",
        text:
          actionStatus === "returned"
            ? "يرجى كتابة سبب المرتجع (مثلاً: لم يستلم العميل الطلب)."
            : "يرجى كتابة سبب التأخير في الملاحظات.",
      });
      return;
    }

    const res = updateDeliveryStatus(actionOrder.id, {
      status: actionStatus,
      deliveryNotes: actionNotes,
      deliveryPhotoUrl: actionPhoto || undefined,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error ?? "تعذر تحديث حالة التوصيل." });
      return;
    }
    setActionOrder(null);
    setFeedback({
      type: "ok",
      text: `تم تحديث حالة الطلب #${actionOrder.orderNumber} إلى "${DELIVERY_STATUS_LABELS[actionStatus]}".`,
    });
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createDeliveryOrder({
      sourceType: "manual",
      customerId: orderForm.customerId || undefined,
      customerName: orderForm.customerName,
      customerPhone: orderForm.customerPhone,
      deliveryAddress: orderForm.deliveryAddress,
      itemsSummary: orderForm.itemsSummary,
      deliveryType: orderForm.deliveryType,
      internalDriverId:
        orderForm.deliveryType === "internal"
          ? orderForm.internalDriverId || internalDrivers[0]?.id
          : undefined,
      vehiclePlate:
        orderForm.deliveryType === "internal" ? orderForm.vehiclePlate : undefined,
      externalDriverId:
        orderForm.deliveryType === "external"
          ? orderForm.externalDriverId || externalDrivers.find((d) => d.isActive)?.id
          : undefined,
      externalDriverFee:
        orderForm.deliveryType === "external" ? orderForm.externalDriverFee : 0,
      customerDeliveryFee: orderForm.customerDeliveryFee,
      deliveryNotes: orderForm.deliveryNotes,
    });
    if (!res.ok || !res.data) {
      setFeedback({ type: "err", text: res.error ?? "تعذر إنشاء طلب التوصيل." });
      return;
    }
    setNewOrderOpen(false);
    setOrderForm({
      customerId: "",
      customerName: "",
      customerPhone: "",
      deliveryAddress: "",
      itemsSummary: "",
      deliveryType: "internal",
      internalDriverId: "",
      vehiclePlate: "سيارة المطعم",
      externalDriverId: "",
      externalDriverFee: 15,
      customerDeliveryFee: 0,
      deliveryNotes: "",
    });
    setFeedback({
      type: "ok",
      text: `تم إنشاء طلب التوصيل #${res.data.orderNumber} بنجاح.`,
    });
  };

  const handleAddExternalDriver = (e: React.FormEvent) => {
    e.preventDefault();
    const res = addExternalDriver(extForm);
    if (!res.ok || !res.data) {
      setFeedback({ type: "err", text: res.error ?? "تعذر إضافة الموصل الخارجي." });
      return;
    }
    setExtForm({
      name: "",
      phone: "",
      vehicleInfo: "سيارة خاصة",
      defaultFeePerOrder: 15,
    });
    setFeedback({
      type: "ok",
      text: `تمت إضافة الموصل الخارجي "${res.data.name}" بنجاح.`,
    });
  };

  const handleConfirmSettlement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const res = settleExternalDriver({
      externalDriverId: settleTarget.driverId,
      orderIds: settleTarget.orderIds,
      paymentMethod: settleMethod,
      notes: settleNotes,
    });
    if (!res.ok || !res.data) {
      setFeedback({ type: "err", text: res.error ?? "تعذر تسوية الحساب." });
      return;
    }
    setSettleTarget(null);
    setSettleNotes("");
    setFeedback({
      type: "ok",
      text: `تم تسليم مبلغ ${res.data.totalAmount.toFixed(2)} ر.س للموصل "${res.data.externalDriverName}" (سند تسوية #${res.data.settlementNumber}).`,
    });
  };

  return (
    <AdminShell
      title={isDriverOnly ? "لوحة الموصل الداخلي (سيارة المطعم)" : "إدارة التوصيل والمناديب"}
      subtitle={
        isDriverOnly
          ? "استلام الطلبات المسندة إليك، توثيق الاستلام بالتصوير، وتسجيل أي تأخير أو مرتجع"
          : "إدارة توصيل سيارة المطعم والموصلين الخارجيين، توثيق الاستلام، والمحاسبة المالية لمستحقات التوصيل"
      }
      action={
        !isDriverOnly ? (
          <button
            type="button"
            onClick={() => setNewOrderOpen(true)}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            طلب توصيل جديد
          </button>
        ) : undefined
      }
    >
      {feedback && (
        <div
          className={`mb-5 px-4 py-3 rounded-xl border text-sm font-bold flex items-center justify-between gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs underline"
          >
            إغلاق
          </button>
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">إجمالي طلبات التوصيل</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">{stats.total}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">قيد التوصيل / الانتظار</div>
          <div className="text-2xl font-extrabold text-blue-700 mt-1">{stats.active}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">تم التسليم</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">{stats.delivered}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500 font-semibold">تأخير / مرتجع</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1">{stats.issues}</div>
        </div>
        {!isDriverOnly && (
          <div className="bg-white rounded-2xl border border-amber-200 p-4 col-span-2 lg:col-span-1">
            <div className="text-xs text-amber-800 font-semibold">مستحقات موصلين خارجيين</div>
            <div className="text-2xl font-extrabold text-amber-700 mt-1">
              {stats.unpaidExternal.toFixed(2)} <span className="text-xs">ر.س</span>
            </div>
          </div>
        )}
      </div>

      {/* Pending Return Approvals for Manager */}
      {pendingManagerReturns.length > 0 && (
        <div className="mb-6 bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-3">
          <div className="font-extrabold text-rose-900 text-sm flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-rose-600" />
            طلبات مرتجع من الموصل بانتظار تأكيد المدير لإرجاع الكمية لرصيد العميل ({pendingManagerReturns.length})
          </div>
          <div className="grid gap-2.5">
            {pendingManagerReturns.map((ord) => (
              <div
                key={ord.id}
                className="bg-white border border-rose-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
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
                      if (!res.ok) setFeedback({ type: "err", text: res.error ?? "تعذر تأكيد المرتجع." });
                      else
                        setFeedback({
                          type: "ok",
                          text: `تم تأكيد مرتجع الطلب #${ord.orderNumber} وإرجاع الوجبة لرصيد العميل.`,
                        });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                  >
                    تأكيد المرتجع وإرجاع الوجبة
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = rejectDeliveryReturn(ord.id);
                      if (!res.ok) setFeedback({ type: "err", text: res.error ?? "تعذر رفض المرتجع." });
                      else
                        setFeedback({
                          type: "ok",
                          text: `تم رفض مرتجع الطلب #${ord.orderNumber}.`,
                        });
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 font-bold"
                  >
                    رفض
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs (Admin/Cashier sees both Orders and External Drivers Accounting) */}
      {!isDriverOnly && (
        <div className="flex flex-wrap gap-2 mb-5">
          <button
            type="button"
            onClick={() => setActiveTab("orders")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
              activeTab === "orders"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Truck className="w-4 h-4" />
            طلبات التوصيل ({allDeliveryOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("external")}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border ${
              activeTab === "external"
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            <Wallet className="w-4 h-4" />
            الموصلين الخارجيين وتسليم المستحقات ({externalDrivers.length})
          </button>
        </div>
      )}

      {activeTab === "orders" && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
            {!isDriverOnly && (
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "all", label: "كل الأنواع" },
                  { id: "internal", label: "سيارة المطعم (داخلي)" },
                  { id: "external", label: "موصل خارجي" },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTypeFilter(t.id as "all" | DeliveryType)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      typeFilter === t.id
                        ? "bg-slate-900 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "كل الحالات" },
                  { id: "pending", label: "بانتظار التوصيل" },
                  { id: "out_for_delivery", label: "في الطريق" },
                  { id: "delivered", label: "تم التسليم" },
                  { id: "delayed", label: "تأخير" },
                  { id: "returned", label: "مرتجع" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStatusFilter(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                    statusFilter === s.id
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {visibleOrders.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              لا توجد طلبات توصيل مطابقة للفلتر الحالي.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {visibleOrders.map((order) => (
                <div
                  key={order.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-extrabold text-slate-500">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                              STATUS_BADGE[order.status]
                            }`}
                          >
                            {DELIVERY_STATUS_LABELS[order.status]}
                          </span>
                        </div>
                        <div className="font-extrabold text-slate-900 text-sm mt-1">
                          {order.customerName}
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg inline-flex items-center gap-1 ${
                          order.deliveryType === "internal"
                            ? "bg-teal-50 text-teal-800 border border-teal-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {order.deliveryType === "internal" ? (
                          <>
                            <Car className="w-3.5 h-3.5" /> سيارة المطعم
                          </>
                        ) : (
                          <>
                            <Truck className="w-3.5 h-3.5" /> موصل خارجي ({order.externalDriverFee} ر.س)
                          </>
                        )}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span dir="ltr" className="font-mono font-semibold">
                          {order.customerPhone}
                        </span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{order.deliveryAddress}</span>
                      </div>
                      <div className="font-bold text-slate-800 pt-1">
                        الطلب: {order.itemsSummary}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-600">
                        الموصل:{" "}
                        <strong className="text-slate-900">
                          {order.deliveryType === "internal"
                            ? `${order.internalDriverName ?? "غير محدد"} (${order.vehiclePlate ?? "سيارة المطعم"})`
                            : order.externalDriverName ?? "موصل خارجي"}
                        </strong>
                      </span>
                      {order.deliveryType === "external" && (
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            order.settledAt
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {order.settledAt ? "تم تسليم أجرة الموصل" : "أجرة غير مسددة"}
                        </span>
                      )}
                    </div>

                    {order.deliveryNotes && (
                      <div className="text-xs bg-amber-50/80 border border-amber-200 rounded-xl px-3 py-2 text-amber-900">
                        <strong>ملاحظات التوصيل:</strong> {order.deliveryNotes}
                      </div>
                    )}

                    {order.status === "returned" && order.returnApprovalStatus && (
                      <div
                        className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                          order.returnApprovalStatus === "approved"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : order.returnApprovalStatus === "rejected"
                            ? "bg-slate-100 border-slate-200 text-slate-700"
                            : "bg-rose-50 border-rose-200 text-rose-800"
                        }`}
                      >
                        {order.returnApprovalStatus === "approved"
                          ? `مؤكد من المدير (${order.returnResolvedBy ?? ""}) — أُعيدت الوجبة لرصيد العميل`
                          : order.returnApprovalStatus === "rejected"
                          ? `مرفوض من المدير (${order.returnResolvedBy ?? ""})`
                          : "بانتظار تأكيد مدير المطعم على المرتجع لإرجاع الوجبة للعميل"}
                      </div>
                    )}

                    {order.deliveryPhotoUrl && (
                      <div className="flex items-center gap-3 bg-emerald-50/60 border border-emerald-200 rounded-xl p-2">
                        <img
                          src={order.deliveryPhotoUrl}
                          alt="صورة الاستلام"
                          className="w-12 h-12 rounded-lg object-cover border border-emerald-300 cursor-pointer"
                          onClick={() => setPreviewPhoto(order.deliveryPhotoUrl ?? null)}
                        />
                        <div className="text-xs">
                          <div className="font-bold text-emerald-900">تم توثيق الاستلام بالصورة</div>
                          <button
                            type="button"
                            onClick={() => setPreviewPhoto(order.deliveryPhotoUrl ?? null)}
                            className="text-emerald-700 underline font-semibold"
                          >
                            عرض الصورة بالحجم الكامل
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    {order.status === "pending" && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDeliveryStatus(order.id, { status: "out_for_delivery" })
                        }
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1"
                      >
                        <Truck className="w-3.5 h-3.5" />
                        في الطريق
                      </button>
                    )}
                    {order.status !== "delivered" && order.status !== "returned" && (
                      <>
                        <button
                          type="button"
                          onClick={() => openActionModal(order, "delivered")}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          استلم العميل (مع تصوير)
                        </button>
                        <button
                          type="button"
                          onClick={() => openActionModal(order, "delayed")}
                          className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <Clock className="w-3.5 h-3.5" />
                          تأخير
                        </button>
                        <button
                          type="button"
                          onClick={() => openActionModal(order, "returned")}
                          className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold inline-flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          مرتجع (لم يستلم)
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === "external" && !isDriverOnly && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Add External Driver */}
            <form
              onSubmit={handleAddExternalDriver}
              className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
            >
              <h2 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                إضافة موصل خارجي (سيارة خارجية)
              </h2>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  اسم الموصل *
                </label>
                <input
                  type="text"
                  required
                  value={extForm.name}
                  onChange={(e) => setExtForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="مثال: أبو فهد"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  رقم الجوال *
                </label>
                <input
                  type="text"
                  required
                  value={extForm.phone}
                  onChange={(e) => setExtForm((f) => ({ ...f, phone: e.target.value }))}
                  placeholder="05XXXXXXXX"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    معلومات السيارة
                  </label>
                  <input
                    type="text"
                    value={extForm.vehicleInfo}
                    onChange={(e) =>
                      setExtForm((f) => ({ ...f, vehicleInfo: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    الأجرة للطلب (ر.س) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    required
                    value={extForm.defaultFeePerOrder}
                    onChange={(e) =>
                      setExtForm((f) => ({
                        ...f,
                        defaultFeePerOrder: Number(e.target.value),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                حفظ الموصل الخارجي
              </button>
            </form>

            {/* External Drivers Accounts */}
            <div className="lg:col-span-2 space-y-4">
              {externalDriverAccounts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                  لا يوجد موصلون خارجيون مسجلون بعد.
                </div>
              ) : (
                externalDriverAccounts.map((acc) => (
                  <div
                    key={acc.driver.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                          {acc.driver.name}
                          <span className="text-[11px] font-mono text-slate-500">
                            ({acc.driver.phone})
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {acc.driver.vehicleInfo} • الأجرة الافتراضية للطلب:{" "}
                          <strong>{acc.driver.defaultFeePerOrder} ر.س</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExternalDriver(acc.driver.id)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold ${
                            acc.driver.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {acc.driver.isActive ? "مفعل" : "معطل"}
                        </button>
                        {acc.remainingDue > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setSettleTarget({
                                driverId: acc.driver.id,
                                driverName: acc.driver.name,
                                orderIds: acc.unsettledOrderIds,
                                totalAmount: acc.remainingDue,
                              })
                            }
                            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <Wallet className="w-3.5 h-3.5" />
                            تسليم قيمة التوصيل ({acc.remainingDue.toFixed(2)} ر.س)
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <div>
                        <div className="text-slate-500">إجمالي الطلبات</div>
                        <div className="font-extrabold text-slate-900 mt-0.5">
                          {acc.ordersCount} (مرتجع: {acc.returnedCount})
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">إجمالي المستحق</div>
                        <div className="font-extrabold text-slate-900 mt-0.5">
                          {acc.totalEarned.toFixed(2)} ر.س
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">تم تسليمه</div>
                        <div className="font-extrabold text-emerald-700 mt-0.5">
                          {acc.totalSettled.toFixed(2)} ر.س
                        </div>
                      </div>
                      <div>
                        <div className="text-slate-500">المتبقي غير المسلم</div>
                        <div className="font-extrabold text-amber-700 mt-0.5">
                          {acc.remainingDue.toFixed(2)} ر.س
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {/* Settlement History */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-3">
                  <Receipt className="w-4 h-4 text-emerald-600" />
                  سجل تسليم مستحقات الموصلين الخارجيين ({settlements.length})
                </h3>
                {settlements.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">
                    لا توجد عمليات تسليم مسجلة بعد.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-right">
                      <thead className="bg-slate-50 text-slate-600">
                        <tr>
                          <th className="py-2 px-3 font-bold">رقم السند</th>
                          <th className="py-2 px-3 font-bold">الموصل</th>
                          <th className="py-2 px-3 font-bold">عدد الطلبات</th>
                          <th className="py-2 px-3 font-bold">المبلغ المسلم</th>
                          <th className="py-2 px-3 font-bold">طريقة الدفع</th>
                          <th className="py-2 px-3 font-bold">التاريخ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {settlements.map((s) => (
                          <tr key={s.id}>
                            <td className="py-2 px-3 font-mono font-bold">
                              {s.settlementNumber}
                            </td>
                            <td className="py-2 px-3 font-bold text-slate-900">
                              {s.externalDriverName}
                            </td>
                            <td className="py-2 px-3">{s.ordersCount}</td>
                            <td className="py-2 px-3 font-bold text-emerald-700">
                              {s.totalAmount.toFixed(2)} ر.س
                            </td>
                            <td className="py-2 px-3">
                              {PAYMENT_METHOD_LABELS[s.paymentMethod]}
                            </td>
                            <td className="py-2 px-3 text-slate-500">
                              {s.paidAt.slice(0, 10)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Delivery Order Modal */}
      <AccessibleModal
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        title="إنشاء طلب توصيل جديد"
      >
        <form onSubmit={handleCreateOrder} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              اختيار عميل مسجل (اختياري — للتعبئة التلقائية)
            </label>
            <select
              value={orderForm.customerId}
              onChange={(e) => {
                const c = db.customers.find((x) => x.id === e.target.value);
                setOrderForm((f) => ({
                  ...f,
                  customerId: e.target.value,
                  customerName: c ? c.fullName : f.customerName,
                  customerPhone: c ? c.phone : f.customerPhone,
                }));
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
            >
              <option value="">-- إدخال يدوي / عميل جديد --</option>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.phone})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                اسم العميل *
              </label>
              <input
                type="text"
                required
                value={orderForm.customerName}
                onChange={(e) =>
                  setOrderForm((f) => ({ ...f, customerName: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">
                رقم الجوال *
              </label>
              <input
                type="text"
                required
                value={orderForm.customerPhone}
                onChange={(e) =>
                  setOrderForm((f) => ({ ...f, customerPhone: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              عنوان التوصيل *
            </label>
            <input
              type="text"
              required
              value={orderForm.deliveryAddress}
              onChange={(e) =>
                setOrderForm((f) => ({ ...f, deliveryAddress: e.target.value }))
              }
              placeholder="الحي، الشارع، رقم المبنى..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              تفاصيل الوجبات / الطلب *
            </label>
            <input
              type="text"
              required
              value={orderForm.itemsSummary}
              onChange={(e) =>
                setOrderForm((f) => ({ ...f, itemsSummary: e.target.value }))
              }
              placeholder="مثال: سمك فيليه ×1، سلطة كينوا ×1"
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              نوع التوصيل *
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrderForm((f) => ({ ...f, deliveryType: "internal" }))}
                className={`py-2 rounded-xl font-bold border ${
                  orderForm.deliveryType === "internal"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                سيارة المطعم (موظف داخلي)
              </button>
              <button
                type="button"
                onClick={() => setOrderForm((f) => ({ ...f, deliveryType: "external" }))}
                className={`py-2 rounded-xl font-bold border ${
                  orderForm.deliveryType === "external"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-slate-50 text-slate-700 border-slate-200"
                }`}
              >
                سيارة خارجية (موصل خارجي)
              </button>
            </div>
          </div>

          {orderForm.deliveryType === "internal" ? (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  الموظف الموصل *
                </label>
                <select
                  value={orderForm.internalDriverId || internalDrivers[0]?.id || ""}
                  onChange={(e) =>
                    setOrderForm((f) => ({ ...f, internalDriverId: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  {internalDrivers.length === 0 ? (
                    <option value="">أضف موظف بدور &quot;موصل&quot; أولاً</option>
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
                  value={orderForm.vehiclePlate}
                  onChange={(e) =>
                    setOrderForm((f) => ({ ...f, vehiclePlate: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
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
                    orderForm.externalDriverId ||
                    externalDrivers.find((d) => d.isActive)?.id ||
                    ""
                  }
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = externalDrivers.find((d) => d.id === id);
                    setOrderForm((f) => ({
                      ...f,
                      externalDriverId: id,
                      externalDriverFee: found?.defaultFeePerOrder ?? f.externalDriverFee,
                    }));
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
                >
                  {externalDrivers.filter((d) => d.isActive).length === 0 ? (
                    <option value="">أضف موصل خارجي أولاً</option>
                  ) : (
                    externalDrivers
                      .filter((d) => d.isActive)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.defaultFeePerOrder} ر.س)
                        </option>
                      ))
                  )}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">
                  أجرة الموصل (ر.س) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={orderForm.externalDriverFee}
                  onChange={(e) =>
                    setOrderForm((f) => ({
                      ...f,
                      externalDriverFee: Number(e.target.value),
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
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
              value={orderForm.deliveryNotes}
              onChange={(e) =>
                setOrderForm((f) => ({ ...f, deliveryNotes: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNewOrderOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
            >
              إنشاء الطلب
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Update Delivery Status / Photo / Notes Modal */}
      <AccessibleModal
        open={Boolean(actionOrder)}
        onClose={() => setActionOrder(null)}
        title={
          actionOrder
            ? `تحديث حالة الطلب #${actionOrder.orderNumber} — ${DELIVERY_STATUS_LABELS[actionStatus]}`
            : "تحديث حالة التوصيل"
        }
      >
        <form onSubmit={handleSaveOrderAction} className="space-y-4 text-xs">
          {actionStatus === "delivered" && (
            <ImageUploadField
              label="صورة توثيق استلام العميل للطلب (الكاميرا أو الاستوديو — اختياري)"
              value={actionPhoto}
              onChange={setActionPhoto}
              capture="environment"
            />
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              {actionStatus === "returned"
                ? "سبب المرتجع (لم يستلم العميل) *"
                : actionStatus === "delayed"
                ? "سبب التأخير *"
                : "ملاحظات التوصيل (اختياري)"}
            </label>
            <textarea
              rows={3}
              required={actionStatus === "returned" || actionStatus === "delayed"}
              value={actionNotes}
              onChange={(e) => setActionNotes(e.target.value)}
              placeholder={
                actionStatus === "returned"
                  ? "مثال: العميل لم يرد على الاتصال وتم تسجيل الطلب مرتجع..."
                  : actionStatus === "delayed"
                  ? "مثال: ازدحام مروري / طلب العميل التأجيل ساعة..."
                  : "ملاحظات التسليم..."
              }
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActionOrder(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className={`px-5 py-2 rounded-xl text-white font-bold ${
                actionStatus === "returned"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : actionStatus === "delayed"
                  ? "bg-amber-600 hover:bg-amber-700"
                  : "bg-emerald-600 hover:bg-emerald-700"
              }`}
            >
              حفظ وتأكيد
            </button>
          </div>
        </form>
      </AccessibleModal>

      {/* Settlement Modal */}
      <AccessibleModal
        open={Boolean(settleTarget)}
        onClose={() => setSettleTarget(null)}
        title={
          settleTarget
            ? `تسليم مستحقات التوصيل — ${settleTarget.driverName}`
            : "تسليم مستحقات التوصيل"
        }
      >
        {settleTarget && (
          <form onSubmit={handleConfirmSettlement} className="space-y-4 text-xs">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
              <div>
                عدد الطلبات غير المسددة: <strong>{settleTarget.orderIds.length}</strong>
              </div>
              <div className="text-sm font-extrabold text-amber-900">
                المبلغ المطلوب تسليمه: {settleTarget.totalAmount.toFixed(2)} ر.س
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                طريقة تسليم المبلغ
              </label>
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold"
              >
                <option value="cash">{PAYMENT_METHOD_LABELS.cash}</option>
                <option value="mada">{PAYMENT_METHOD_LABELS.mada}</option>
                <option value="transfer">{PAYMENT_METHOD_LABELS.transfer}</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                ملاحظات (اختياري)
              </label>
              <input
                type="text"
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                placeholder="مثال: تسليم أسبوعي نقدي..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
              >
                تأكيد التسليم والخصم المحاسبي
              </button>
            </div>
          </form>
        )}
      </AccessibleModal>

      {/* Full Photo Preview Modal */}
      <AccessibleModal
        open={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        title="صورة توثيق استلام الطلب"
      >
        {previewPhoto && (
          <div className="flex justify-center">
            <img
              src={previewPhoto}
              alt="صورة الاستلام"
              className="max-h-[70vh] rounded-xl border border-slate-200 object-contain"
            />
          </div>
        )}
      </AccessibleModal>
    </AdminShell>
  );
}
