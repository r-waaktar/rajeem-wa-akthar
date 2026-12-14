"use client";

import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Printer, MessageCircle, X, FileText, Receipt } from "lucide-react";
import { useStore } from "@/lib/store";
import {
  PAYMENT_METHOD_LABELS,
  ReceiptVoucher,
  TaxInvoice,
} from "@/types/database";

export function TaxInvoiceModal({
  invoice,
  businessAddress,
  onClose,
  hideWhatsApp = false,
}: {
  invoice: TaxInvoice;
  businessAddress?: string;
  onClose: () => void;
  hideWhatsApp?: boolean;
}) {
  const { db } = useStore();
  const logoUrl = db.themeSettings.logoUrl || "/logo.jpg";
  const [qrDataUrl, setQrDataUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(invoice.zatcaQrBase64, {
      width: 180,
      margin: 1,
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [invoice.zatcaQrBase64]);

  const phoneDigits = invoice.customerPhone.replace(/^0/, "966").replace(/[^\d]/g, "");
  const waText = encodeURIComponent(
    `فاتورة ضريبية مبسطة رقم: ${invoice.invoiceNumber}\n` +
      `المنشأة: ${invoice.sellerName}\n` +
      `الرقم الضريبي: ${invoice.vatNumber}\n` +
      `العميل: ${invoice.customerName}\n` +
      `الباقة: ${invoice.packageName}\n` +
      (invoice.discountAmount && invoice.discountAmount > 0
        ? `الخصم الترويجي (${invoice.discountLabel ?? "عرض"}): -${invoice.discountAmount.toFixed(2)} ر.س\n`
        : "") +
      `الإجمالي شامل الضريبة (15%): ${invoice.totalAmount.toFixed(2)} ر.س\n` +
      `المدفوع: ${invoice.paidAmount.toFixed(2)} ر.س\n` +
      `المتبقي: ${invoice.remainingAmount.toFixed(2)} ر.س\n` +
      `التاريخ: ${new Date(invoice.issuedAt).toLocaleString("ar-SA")}`
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="فاتورة ضريبية مبسطة"
        className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full shadow-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between print:hidden">
          <div className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4 text-emerald-600" />
            فاتورة ضريبية مبسطة (ZATCA)
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الفاتورة"
            className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="text-center border-b border-dashed border-slate-200 pb-4">
            <img
              src={logoUrl}
              alt={invoice.sellerName}
              className="w-16 h-16 rounded-2xl object-cover mx-auto mb-2 border border-amber-300/70 bg-black"
            />
            <h2 className="text-lg font-extrabold text-slate-900">{invoice.sellerName}</h2>
            {businessAddress && (
              <p className="text-xs text-slate-500 mt-0.5">{businessAddress}</p>
            )}
            <p className="text-xs text-slate-600 mt-1 font-semibold">
              الرقم الضريبي: <span className="font-mono">{invoice.vatNumber}</span>
            </p>
            <div className="inline-block mt-2 px-3 py-1 rounded-full bg-slate-100 text-xs font-extrabold text-slate-800">
              فاتورة ضريبية مبسطة #{invoice.invoiceNumber}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl">
            <div>
              <span className="text-slate-500">العميل:</span>{" "}
              <strong className="text-slate-900">{invoice.customerName}</strong>
            </div>
            <div>
              <span className="text-slate-500">الجوال:</span>{" "}
              <strong className="text-slate-900">{invoice.customerPhone || "—"}</strong>
            </div>
            <div>
              <span className="text-slate-500">التاريخ:</span>{" "}
              <strong className="text-slate-900">
                {new Date(invoice.issuedAt).toLocaleDateString("ar-SA")}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">المصدر:</span>{" "}
              <strong className="text-slate-900">{invoice.issuedBy}</strong>
            </div>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 flex justify-between">
              <span>البيان / الصنف</span>
              <span>المبلغ (شامل الضريبة)</span>
            </div>
            {invoice.items && invoice.items.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {invoice.items.map((item, idx) => (
                  <div
                    key={`${item.mealId}-${idx}`}
                    className="px-3.5 py-2.5 flex justify-between items-center text-xs font-bold text-slate-900"
                  >
                    <span>
                      {item.mealName} (×{item.quantity})
                    </span>
                    <span>{(item.unitPrice * item.quantity).toFixed(2)} ر.س</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="px-3.5 py-3 flex justify-between items-center text-sm font-bold text-slate-900">
                <span>{invoice.packageName}</span>
                <span>{invoice.totalAmount.toFixed(2)} ر.س</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5 text-xs border-t border-slate-200 pt-3">
            {invoice.discountAmount && invoice.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>خصم ترويجي ({invoice.discountLabel ?? "عرض خاص"}):</span>
                <span>-{invoice.discountAmount.toFixed(2)} ر.س</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>المبلغ غير شامل الضريبة:</span>
              <span className="font-bold">{invoice.subtotal.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>ضريبة القيمة المضافة (15%):</span>
              <span className="font-bold">{invoice.vatAmount.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-1 border-t border-slate-100">
              <span>الإجمالي المستحق:</span>
              <span>{invoice.totalAmount.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>المبلغ المدفوع:</span>
              <span>{invoice.paidAmount.toFixed(2)} ر.س</span>
            </div>
            {invoice.remainingAmount > 0 && (
              <div className="flex justify-between text-rose-700 font-bold">
                <span>المبلغ المتبقي:</span>
                <span>{invoice.remainingAmount.toFixed(2)} ر.س</span>
              </div>
            )}
          </div>

          {/* ZATCA QR Code */}
          <div className="flex flex-col items-center justify-center pt-3 border-t border-dashed border-slate-200">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="ZATCA QR Code"
                className="w-36 h-36 border border-slate-200 rounded-xl p-1 bg-white"
              />
            ) : (
              <div className="w-36 h-36 bg-slate-100 rounded-xl animate-pulse" />
            )}
            <span className="text-[11px] text-slate-500 mt-1.5 font-semibold">
              رمز QR متوافق مع متطلبات هيئة الزكاة والضريبة والجمارك
            </span>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            طباعة الفاتورة
          </button>

          {!hideWhatsApp && phoneDigits && (
            <a
              href={`https://wa.me/${phoneDigits}?text=${waText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              إرسال للعميل واتساب
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

export function ReceiptVoucherModal({
  voucher,
  sellerName,
  onClose,
}: {
  voucher: ReceiptVoucher;
  sellerName: string;
  onClose: () => void;
}) {
  const { db } = useStore();
  const logoUrl = db.themeSettings.logoUrl || "/logo.jpg";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`سند قبض ${voucher.voucherNumber}`}
        className="bg-white rounded-2xl border border-slate-200 max-w-md w-full shadow-xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between print:hidden">
          <div className="font-bold text-slate-900 flex items-center gap-2 text-sm">
            <Receipt className="w-4 h-4 text-emerald-600" />
            سند قبض #{voucher.voucherNumber}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق سند القبض"
            className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="text-center border-b border-dashed border-slate-200 pb-3">
            <img
              src={logoUrl}
              alt={sellerName}
              className="w-14 h-14 rounded-xl object-cover mx-auto mb-2 border border-amber-300/70 bg-black"
            />
            <div className="font-extrabold text-slate-900 text-base">{sellerName}</div>
            <div className="text-xs font-bold text-emerald-700 mt-1">
              سند قبض مالي رقم {voucher.voucherNumber}
            </div>
          </div>

          <div className="space-y-2.5 text-xs bg-slate-50 p-4 rounded-xl">
            <div className="flex justify-between">
              <span className="text-slate-500">استلمنا من السيد/ة:</span>
              <strong className="text-slate-900">{voucher.customerName}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">مبلغ وقدره:</span>
              <strong className="text-emerald-700 text-sm">
                {voucher.amount.toFixed(2)} ر.س
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">طريقة الدفع:</span>
              <strong className="text-slate-900">
                {PAYMENT_METHOD_LABELS[voucher.paymentMethod]}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">وذلك عن:</span>
              <strong className="text-slate-900">{voucher.notes || "سداد اشتراك"}</strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">تاريخ السند:</span>
              <strong className="text-slate-900">
                {new Date(voucher.issuedAt).toLocaleString("ar-SA")}
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">المستلم (الموظف):</span>
              <strong className="text-slate-900">{voucher.receivedBy}</strong>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
          >
            <Printer className="w-4 h-4" />
            طباعة سند القبض
          </button>
        </div>
      </div>
    </div>
  );
}
