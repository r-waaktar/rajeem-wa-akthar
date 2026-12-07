"use client";

import React, { useState } from "react";
import { CreditCard, ShieldCheck, X, Loader2 } from "lucide-react";
import {
  ONLINE_METHOD_LABELS,
  OnlineCardMethod,
  PAYMENT_GATEWAY_LABELS,
  processSaudiGatewayPayment,
} from "@/lib/payment-gateway";
import { PaymentGatewaySettings } from "@/types/database";

export function PortalPaymentModal({
  title,
  amountSar,
  customerName,
  customerPhone,
  gatewaySettings,
  onSuccess,
  onCancel,
}: {
  title: string;
  amountSar: number;
  customerName: string;
  customerPhone: string;
  gatewaySettings: PaymentGatewaySettings;
  onSuccess: (result: {
    transactionRef: string;
    methodLabel: string;
    paidAmount: number;
  }) => void;
  onCancel: () => void;
}) {
  const [method, setMethod] = useState<OnlineCardMethod>("mada");
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if ((method === "mada" || method === "visa_master") && cardNumber.replace(/\s/g, "").length < 8) {
      setError("يرجى إدخال رقم البطاقة لإتمام الدفع.");
      return;
    }

    setLoading(true);
    try {
      const res = await processSaudiGatewayPayment({
        amountSar,
        method,
        customerName,
        customerPhone,
        description: title,
        settings: gatewaySettings,
        cardLast4: cardNumber.slice(-4),
      });

      if (!res.ok || !res.transactionRef) {
        setError(res.error ?? "تعذر إتمام عملية الدفع.");
        return;
      }

      onSuccess({
        transactionRef: res.transactionRef,
        methodLabel: ONLINE_METHOD_LABELS[method],
        paidAmount: amountSar,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <div className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <CreditCard className="w-4 h-4 text-teal-600" />
            بوابة الدفع الإلكتروني
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handlePay} className="p-5 space-y-4">
          <div className="bg-teal-50 border border-teal-100 rounded-xl p-3.5 flex items-center justify-between">
            <div>
              <div className="text-xs text-teal-800 font-semibold">{title}</div>
              <div className="text-[11px] text-teal-700 mt-0.5">
                {PAYMENT_GATEWAY_LABELS[gatewaySettings.provider]} (
                {gatewaySettings.mode === "live" ? "فعلي" : "وضع التجربة"})
              </div>
            </div>
            <div className="text-lg font-extrabold text-teal-800">{amountSar} ر.س</div>
          </div>

          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold px-3 py-2 rounded-xl">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              اختر وسيلة الدفع
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(ONLINE_METHOD_LABELS) as OnlineCardMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethod(m)}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition-colors ${
                    method === m
                      ? "bg-teal-600 text-white border-teal-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {ONLINE_METHOD_LABELS[m]}
                </button>
              ))}
            </div>
          </div>

          {(method === "mada" || method === "visa_master") && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  رقم البطاقة
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  placeholder="4000 1234 5678 9010"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    تاريخ الانتهاء
                  </label>
                  <input
                    type="text"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    placeholder="12/28"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    رمز الأمان (CVV)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={cvv}
                    onChange={(e) => setCvv(e.target.value)}
                    placeholder="123"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>عملية دفع مشفرة وآمنة؛ يتم تفعيل الاشتراك فور موافقة إدارة المطعم.</span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? "جاري تنفيذ الدفع..." : `دفع ${amountSar} ر.س وإرسال الطلب`}
          </button>
        </form>
      </div>
    </div>
  );
}
