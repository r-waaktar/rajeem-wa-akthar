import { PaymentGatewayProvider, PaymentGatewaySettings } from "@/types/database";

export const PAYMENT_GATEWAY_LABELS: Record<PaymentGatewayProvider, string> = {
  moyasar: "Moyasar (ميسر - معتمد في السعودية)",
  hyperpay: "HyperPay (هايبر باي)",
  tap: "Tap Payments (تاب)",
  paytabs: "PayTabs (باي تابس)",
};

export type CustomerCheckoutMethod = "pay_at_branch" | "bank_transfer" | "stc_pay";

export const CUSTOMER_CHECKOUT_LABELS: Record<CustomerCheckoutMethod, string> = {
  pay_at_branch: "الدفع عند الاستلام / شبكة مدى بالفرع",
  bank_transfer: "تحويل بنكي (بانتظار مطابقة المالية)",
  stc_pay: "تحويل STC Pay (بانتظار المطابقة)",
};

export interface CheckoutSubmissionRequest {
  amountSar: number;
  method: CustomerCheckoutMethod;
  transferReference?: string;
  settings: PaymentGatewaySettings;
}

export interface CheckoutSubmissionResult {
  ok: boolean;
  paymentRef?: string;
  methodLabel: string;
  declaredPaidAmount: number;
  error?: string;
}

/**
 * يعالج اختيار وسيلة السداد بأمان دون جمع أو تخزين أي أرقام بطاقات ائتمانية داخل التطبيق (PCI-DSS).
 * لا يتم اعتماد أي مبلغ كإيراد مدفوع في النظام إلا بعد تأكيد الموظف أو التحقق الخادمي الفعلي.
 */
export async function submitCustomerCheckoutChoice(
  req: CheckoutSubmissionRequest
): Promise<CheckoutSubmissionResult> {
  if (req.amountSar <= 0) {
    return {
      ok: false,
      methodLabel: CUSTOMER_CHECKOUT_LABELS[req.method],
      declaredPaidAmount: 0,
      error: "مبلغ الطلب يجب أن يكون أكبر من صفر.",
    };
  }

  if (req.method === "bank_transfer" || req.method === "stc_pay") {
    const cleanRef = (req.transferReference ?? "").trim();
    if (cleanRef.length < 4) {
      return {
        ok: false,
        methodLabel: CUSTOMER_CHECKOUT_LABELS[req.method],
        declaredPaidAmount: 0,
        error: "يرجى إدخال رقم مرجع الحوالة (4 خانات على الأقل) ليتمكن الموظف من مطابقتها.",
      };
    }
    return {
      ok: true,
      paymentRef: `حوالة: ${cleanRef}`,
      methodLabel: CUSTOMER_CHECKOUT_LABELS[req.method],
      // لا يُحتسب المبلغ مدفوعاً نقداً قبل مطابقة موظف المالية في لوحة التحكم
      declaredPaidAmount: 0,
    };
  }

  return {
    ok: true,
    paymentRef: "الدفع بالفرع / عند الاستلام",
    methodLabel: CUSTOMER_CHECKOUT_LABELS[req.method],
    declaredPaidAmount: 0,
  };
}
