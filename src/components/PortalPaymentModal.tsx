"use client";

import React, { useState } from "react";
import { CreditCard, ShieldCheck, Loader2, Building2, Banknote } from "lucide-react";
import {
  CUSTOMER_CHECKOUT_LABELS,
  CustomerCheckoutMethod,
  PAYMENT_GATEWAY_LABELS,
  submitCustomerCheckoutChoice,
} from "@/lib/payment-gateway";
import { AccessibleModal } from "@/components/AccessibleModal";
import { PaymentGatewaySettings } from "@/types/database";

export function PortalPaymentModal({
  title,
  amountSar,
  gatewaySettings,
  onSuccess,
  onCancel,
}: {
  title: string;
  amountSar: number;
  customerName?: string;
  customerPhone?: string;
  gatewaySettings: PaymentGatewaySettings;
  onSuccess: (result: {
    transactionRef: string;
    methodLabel: string;
    paidAmount: number;
  }) => void;
  onCancel: () => void;
}) {
  const [method, setMethod] = useState<CustomerCheckoutMethod>("pay_at_branch");
  const [transferRef, setTransferRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await submitCustomerCheckoutChoice({
        amountSar,
        method,
        transferReference: transferRef,
        settings: gatewaySettings,
      });

      if (!res.ok || !res.paymentRef) {
        setError(res.error ?? "تعذر تأكيد وسيلة الدفع.");
        return;
      }

      onSuccess({
        transactionRef: res.paymentRef,
        methodLabel: res.methodLabel,
        paidAmount: res.declaredPaidAmount,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <AccessibleModal
      open={true}
      onClose={onCancel}
      title={
        <span className="inline-flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-teal-600" />
          تأكيد وسيلة السداد وإرسال الطلب
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-teal-50 border border-teal-100 rounded-xl p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-xs text-teal-900 font-bold">{title}</div>
            <div className="text-[11px] text-teal-700 mt-0.5">
              المزود المربوط: {PAYMENT_GATEWAY_LABELS[gatewaySettings.provider]}
            </div>
          </div>
          <div className="text-lg font-extrabold text-teal-900 shrink-0">{amountSar} ر.س</div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3 py-2.5 rounded-xl">
            {error}
          </div>
        )}

        <div>
          <span className="block text-xs font-semibold text-slate-700 mb-2">
            اختر طريقة السداد المناسبة
          </span>
          <div className="grid gap-2">
            {(Object.keys(CUSTOMER_CHECKOUT_LABELS) as CustomerCheckoutMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMethod(m);
                  setError(null);
                }}
                className={`min-h-11 py-2.5 px-3.5 rounded-xl border text-xs font-bold text-right flex items-center gap-2.5 transition-colors cursor-pointer ${
                  method === m
                    ? "bg-teal-600 text-white border-teal-600"
                    : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {m === "pay_at_branch" ? (
                  <Banknote className="w-4 h-4 shrink-0" />
                ) : (
                  <Building2 className="w-4 h-4 shrink-0" />
                )}
                <span>{CUSTOMER_CHECKOUT_LABELS[m]}</span>
              </button>
            ))}
          </div>
        </div>

        {(method === "bank_transfer" || method === "stc_pay") && (
          <div>
            <label
              htmlFor="transfer-ref-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              رقم مرجع الحوالة / العملية *
            </label>
            <input
              id="transfer-ref-input"
              type="text"
              required
              value={transferRef}
              onChange={(e) => setTransferRef(e.target.value)}
              placeholder="مثال: 9482710"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-base font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        )}

        <div className="flex items-start gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            حماية لبياناتك المالية، لا يطلب التطبيق إدخال أرقام بطاقتك البنكية مباشرة؛ يتم التحقق
            من السداد واعتماد الاشتراك من قبل إدارة المطعم.
          </span>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="min-h-11 w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loading ? "جاري إرسال الطلب..." : `تأكيد وإرسال الطلب (${amountSar} ر.س)`}
        </button>
      </form>
    </AccessibleModal>
  );
}
