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

        <div className="thermal-80mm-sheet p-5 space-y-2.5 text-[11px] text-slate-900">
          {/* Header */}
          <div className="text-center border-b-2 border-slate-900 pb-2">
            <img
              src={logoUrl}
              alt={invoice.sellerName}
              className="thermal-logo w-12 h-12 rounded-xl object-cover mx-auto mb-1.5 border border-slate-300 bg-black"
            />
            <h2 className="text-sm font-extrabold text-slate-900">{invoice.sellerName}</h2>
            <p className="text-[10px] text-slate-800 mt-0.5 font-semibold">
              الرقم الضريبي : <span className="font-mono">{invoice.vatNumber}</span>
            </p>
            {businessAddress && (
              <p className="text-[10px] text-slate-700 mt-0.5">
                العنوان : {businessAddress}
              </p>
            )}
            {db.restaurantWhatsapp && (
              <p className="text-[10px] text-slate-700 mt-0.5">
                جوال : <span dir="ltr" className="font-mono">{db.restaurantWhatsapp}</span>
              </p>
            )}
          </div>

          {/* Simplified Tax Invoice Banner */}
          <div className="text-center font-extrabold text-[11px] py-1 border-b border-slate-800">
            فاتورة ضريبية مبسطة | Simplified Tax Invoice
          </div>

          {/* Order Meta Box */}
          <div className="flex items-start justify-between gap-2 text-[10px] border-b border-slate-400 pb-2">
            <div className="space-y-0.5 flex-1 min-w-0">
              <div className="font-bold text-slate-900">
                العميل : <span className="font-semibold">{invoice.customerName}</span>
              </div>
              {invoice.customerPhone && (
                <div>
                  الجوال : <span dir="ltr" className="font-mono">{invoice.customerPhone}</span>
                </div>
              )}
              <div>
                التاريخ :{" "}
                <span dir="ltr" className="font-mono">
                  {new Date(invoice.issuedAt).toLocaleString("en-GB", {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <div>مستخدم : {invoice.issuedBy}</div>
              <div className="font-mono font-bold">SN#{invoice.invoiceNumber}</div>
            </div>

            <div className="border-2 border-slate-900 px-2.5 py-1 text-center shrink-0">
              <div className="text-base font-extrabold font-mono leading-none">
                {invoice.invoiceNumber.replace(/[^\d]/g, "") || "1"}
              </div>
              <div className="text-[9px] font-bold mt-0.5">
                {invoice.paymentStatus === "paid" ? "مسدد" : invoice.paymentStatus === "partial" ? "جزئي" : "آجل"}
              </div>
            </div>
          </div>

          {/* 4-Column Items Table */}
          <div className="border-b border-slate-800 pb-1.5">
            <table className="w-full table-fixed text-[10px] text-right">
              <thead>
                <tr className="border-b border-slate-800 font-extrabold text-slate-900">
                  <th className="py-1 w-[44%]">الصنف</th>
                  <th className="py-1 w-[18%] text-center">الوحدة</th>
                  <th className="py-1 w-[14%] text-center">كمية</th>
                  <th className="py-1 w-[24%] text-left">السعر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {invoice.items && invoice.items.length > 0 ? (
                  invoice.items.map((item, idx) => (
                    <tr key={`${item.mealId}-${idx}`} className="font-semibold text-slate-900">
                      <td className="py-1 break-words">{item.mealName}</td>
                      <td className="py-1 text-center">وجبة</td>
                      <td className="py-1 text-center font-mono">{item.quantity}</td>
                      <td className="py-1 text-left font-mono font-bold">
                        {(item.unitPrice * item.quantity).toFixed(2)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr className="font-semibold text-slate-900">
                    <td className="py-1 break-words">{invoice.packageName}</td>
                    <td className="py-1 text-center">باقة</td>
                    <td className="py-1 text-center font-mono">1</td>
                    <td className="py-1 text-left font-mono font-bold">
                      {invoice.totalAmount.toFixed(2)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="space-y-1 text-[10.5px]">
            {invoice.discountAmount && invoice.discountAmount > 0 && (
              <div className="flex justify-between font-bold text-slate-800">
                <span>خصم ({invoice.discountLabel ?? "عرض"}) :</span>
                <span className="font-mono">-{invoice.discountAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>مجموع الفاتورة قبل الضريبة :</span>
              <span className="font-mono font-bold">{invoice.subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>يشمل ضريبة القيمة المضافة (15%) :</span>
              <span className="font-mono font-bold">{invoice.vatAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-xs font-extrabold text-slate-900 py-1 border-y border-slate-800">
              <span>الإجمالي :</span>
              <span className="font-mono">{invoice.totalAmount.toFixed(2)} ر.س</span>
            </div>
            <div className="flex justify-between text-[10px] font-bold pt-0.5">
              <span>المبلغ المدفوع : {invoice.paidAmount.toFixed(2)}</span>
              <span>المبلغ المتبقي : {invoice.remainingAmount.toFixed(2)}</span>
            </div>
          </div>

          {/* Invoice Number + ZATCA QR Code */}
          <div className="flex flex-col items-center justify-center pt-1.5 border-t border-dashed border-slate-400">
            <div className="text-[10px] font-mono font-bold tracking-widest mb-1">
              {invoice.invoiceNumber}
            </div>
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt="ZATCA QR Code"
                className="thermal-qr w-28 h-28 border border-slate-300 rounded p-0.5 bg-white"
              />
            ) : (
              <div className="w-28 h-28 bg-slate-100 rounded animate-pulse" />
            )}
            <span className="text-[9px] text-slate-600 mt-1 font-semibold text-center">
              فاتورة متوافقة مع هيئة الزكاة والضريبة والجمارك
            </span>
          </div>

          {/* Footer */}
          {(businessAddress || db.restaurantWhatsapp) && (
            <div className="text-center text-[9px] text-slate-600 pt-1 border-t border-slate-300">
              {businessAddress ? `العنوان : ${businessAddress}` : ""}
              {businessAddress && db.restaurantWhatsapp ? " — " : ""}
              {db.restaurantWhatsapp ? `جوال : ${db.restaurantWhatsapp}` : ""}
            </div>
          )}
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
