"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setMounted(true));
  }, []);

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

  const content = (
    <div
      className="thermal-80mm-overlay fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="فاتورة ضريبية مبسطة"
        className="thermal-80mm-dialog bg-white rounded-2xl border border-slate-200 max-w-[340px] w-full shadow-xl overflow-hidden my-auto"
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between print:hidden">
          <div className="font-bold text-slate-900 flex items-center gap-2 text-xs">
            <FileText className="w-4 h-4 text-emerald-600" />
            <span>فاتورة ضريبية (طابعة 80mm)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الفاتورة"
            className="min-w-10 min-h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="thermal-80mm-sheet p-4 space-y-2.5 text-xs text-slate-900">
          <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
            <img
              src={logoUrl}
              alt={invoice.sellerName}
              className="thermal-logo w-14 h-14 rounded-xl object-cover mx-auto mb-1.5 border border-amber-300/70 bg-black"
            />
            <h2 className="text-sm font-extrabold text-slate-900">{invoice.sellerName}</h2>
            {businessAddress && (
              <p className="text-[11px] text-slate-600 mt-0.5">{businessAddress}</p>
            )}
            <p className="text-[11px] text-slate-700 mt-0.5 font-semibold">
              الرقم الضريبي: <span className="font-mono">{invoice.vatNumber}</span>
            </p>
            <div className="inline-block mt-1.5 px-2.5 py-0.5 rounded-md bg-slate-100 text-[11px] font-extrabold text-slate-900">
              فاتورة ضريبية مبسطة #{invoice.invoiceNumber}
            </div>
          </div>

          <div className="space-y-1 text-[11px] border-b border-dashed border-slate-300 pb-2">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">العميل:</span>
              <strong className="text-slate-900 text-left">{invoice.customerName}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">الجوال:</span>
              <strong className="text-slate-900 font-mono">{invoice.customerPhone || "—"}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">التاريخ:</span>
              <strong className="text-slate-900">
                {new Date(invoice.issuedAt).toLocaleString("ar-SA")}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">الموظف:</span>
              <strong className="text-slate-900">{invoice.issuedBy}</strong>
            </div>
          </div>

          <div className="border-b border-dashed border-slate-300 pb-2">
            <div className="text-[11px] font-extrabold text-slate-800 flex justify-between pb-1 border-b border-slate-200">
              <span>البيان / الصنف</span>
              <span>الإجمالي</span>
            </div>
            {invoice.items && invoice.items.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {invoice.items.map((item, idx) => (
                  <div
                    key={`${item.mealId}-${idx}`}
                    className="py-1.5 flex justify-between items-center gap-2 text-[11px] font-bold text-slate-900"
                  >
                    <span>
                      {item.mealName} ×{item.quantity}
                    </span>
                    <span className="shrink-0">{(item.unitPrice * item.quantity).toFixed(2)} ر.س</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-2 flex justify-between items-center gap-2 text-xs font-bold text-slate-900">
                <span>{invoice.packageName}</span>
                <span className="shrink-0">{invoice.totalAmount.toFixed(2)} ر.س</span>
              </div>
            )}
          </div>

          <div className="space-y-1 text-[11px]">
            {invoice.discountAmount && invoice.discountAmount > 0 && (
              <div className="flex justify-between text-emerald-700 font-bold">
                <span>خصم ({invoice.discountLabel ?? "عرض"}):</span>
                <span>-{invoice.discountAmount.toFixed(2)} ر.س</span>
              </div>
            )}
            <div className="flex justify-between text-slate-700">
              <span>قبل الضريبة:</span>
              <span className="font-bold">{invoice.subtotal.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span>ضريبة القيمة المضافة (15%):</span>
              <span className="font-bold">{invoice.vatAmount.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-slate-900 pt-1 border-t border-slate-200">
              <span>الإجمالي المستحق:</span>
              <span>{invoice.totalAmount.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-emerald-700 font-bold">
              <span>المدفوع:</span>
              <span>{invoice.paidAmount.toFixed(2)} ر.س</span>
            </div>
            {invoice.remainingAmount > 0 && (
              <div className="flex justify-between text-rose-700 font-bold">
                <span>المتبقي:</span>
                <span>{invoice.remainingAmount.toFixed(2)} ر.س</span>
              </div>
            )}
          </div>

          {/* ZATCA QR Code */}
          <div className="flex flex-col items-center justify-center pt-2 border-t border-dashed border-slate-300">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="ZATCA QR Code"
                className="thermal-qr w-32 h-32 border border-slate-200 rounded-lg p-1 bg-white"
              />
            ) : (
              <div className="w-32 h-32 bg-slate-100 rounded-lg animate-pulse" />
            )}
            <span className="text-[10px] text-slate-600 mt-1 font-semibold text-center">
              رمز QR متوافق مع هيئة الزكاة والضريبة والجمارك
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

  if (!mounted || typeof document === "undefined") return content;
  return createPortal(content, document.body);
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setMounted(true));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const content = (
    <div
      className="thermal-80mm-overlay fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`سند قبض ${voucher.voucherNumber}`}
        className="thermal-80mm-dialog bg-white rounded-2xl border border-slate-200 max-w-[340px] w-full shadow-xl overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between print:hidden">
          <div className="font-bold text-slate-900 flex items-center gap-2 text-xs">
            <Receipt className="w-4 h-4 text-emerald-600" />
            <span>سند قبض #{voucher.voucherNumber} (80mm)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق سند القبض"
            className="min-w-10 min-h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="thermal-80mm-sheet p-4 space-y-2.5 text-xs text-slate-900">
          <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
            <img
              src={logoUrl}
              alt={sellerName}
              className="thermal-logo w-14 h-14 rounded-xl object-cover mx-auto mb-1.5 border border-amber-300/70 bg-black"
            />
            <div className="font-extrabold text-slate-900 text-sm">{sellerName}</div>
            <div className="inline-block mt-1 px-2.5 py-0.5 rounded-md bg-slate-100 text-[11px] font-extrabold text-emerald-800">
              سند قبض مالي #{voucher.voucherNumber}
            </div>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">استلمنا من:</span>
              <strong className="text-slate-900 text-left">{voucher.customerName}</strong>
            </div>
            <div className="flex justify-between gap-2 border-y border-dashed border-slate-200 py-1.5">
              <span className="text-slate-600 font-bold">المبلغ:</span>
              <strong className="text-emerald-800 text-sm font-extrabold">
                {voucher.amount.toFixed(2)} ر.س
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">طريقة الدفع:</span>
              <strong className="text-slate-900">
                {PAYMENT_METHOD_LABELS[voucher.paymentMethod]}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">وذلك عن:</span>
              <strong className="text-slate-900 text-left">{voucher.notes || "سداد اشتراك"}</strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">التاريخ:</span>
              <strong className="text-slate-900">
                {new Date(voucher.issuedAt).toLocaleString("ar-SA")}
              </strong>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-600">المستلم:</span>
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

  if (!mounted || typeof document === "undefined") return content;
  return createPortal(content, document.body);
}
