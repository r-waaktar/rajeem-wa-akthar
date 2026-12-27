import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, hashSecret, recordFailedAttempt } from "@/lib/server-auth";
import { getAuthoritativeDb, saveAuthoritativeDb } from "@/lib/server-db";
import {
  resolveCouponDiscount,
  sanitizeText,
  validateNationalId,
  validateSaudiPhone,
} from "@/lib/validation";
import type { RenewalRequest } from "@/types/database";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateKey = `public_register:${ip}`;
    const limit = checkRateLimit(rateKey, 6, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: "تم إرسال عدة طلبات متتالية. يرجى الانتظار قليلاً ثم المحاولة." },
        { status: 429 }
      );
    }
    recordFailedAttempt(rateKey, 6, 15 * 60 * 1000);

    const body = (await request.json().catch(() => ({}))) as {
      fullName?: string;
      nationalId?: string;
      phone?: string;
      email?: string;
      username?: string;
      password?: string;
      notes?: string;
      packageId?: string;
      couponCode?: string;
      onlinePaymentRef?: string;
      onlinePaymentMethod?: string;
      onlinePaidAmount?: number;
      privacyAccepted?: boolean;
      healthAccepted?: boolean;
      marketingOptIn?: boolean;
    };

    const fullName = sanitizeText(body.fullName, 80);
    if (fullName.length < 3) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال الاسم الكامل (3 أحرف على الأقل)." },
        { status: 400 }
      );
    }

    const phoneCheck = validateSaudiPhone(body.phone);
    if (!phoneCheck.ok) {
      return NextResponse.json({ ok: false, error: phoneCheck.error }, { status: 400 });
    }

    const nidCheck = validateNationalId(body.nationalId, false);
    if (!nidCheck.ok) {
      return NextResponse.json({ ok: false, error: nidCheck.error }, { status: 400 });
    }

    const email = sanitizeText(body.email, 100).toLowerCase();
    const username = sanitizeText(body.username, 60);
    const password = typeof body.password === "string" ? body.password.trim() : "";
    if (password.length < 4) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال كلمة مرور من 4 خانات/أحرف على الأقل." },
        { status: 400 }
      );
    }

    if (!body.privacyAccepted) {
      return NextResponse.json(
        { ok: false, error: "يجب الموافقة على سياسة الخصوصية وشروط الاشتراك للمتابعة." },
        { status: 400 }
      );
    }

    const notes = sanitizeText(body.notes, 300);
    if (notes && !body.healthAccepted) {
      return NextResponse.json(
        { ok: false, error: "يرجى الموافقة على معالجة الملاحظات الغذائية والحساسية لتخصيص وجباتك." },
        { status: 400 }
      );
    }

    const db = await getAuthoritativeDb();
    const pkg = db.packages.find((p) => p.id === body.packageId && p.isActive);
    if (!pkg) {
      return NextResponse.json(
        { ok: false, error: "يرجى اختيار باقة اشتراك متاحة." },
        { status: 400 }
      );
    }

    if (db.customers.some((c) => c.phone === phoneCheck.normalized)) {
      return NextResponse.json(
        { ok: false, error: "رقم الجوال مسجل مسبقاً. يرجى تسجيل الدخول كمشترك حالي." },
        { status: 409 }
      );
    }
    if (nidCheck.normalized && db.customers.some((c) => c.nationalId === nidCheck.normalized)) {
      return NextResponse.json(
        { ok: false, error: "رقم الهوية مسجل مسبقاً. يرجى تسجيل الدخول كمشترك حالي." },
        { status: 409 }
      );
    }

    const pendingDup = db.renewalRequests.find(
      (r) =>
        r.status === "pending" &&
        r.isNewCustomer &&
        (r.newCustomerData?.phone === phoneCheck.normalized ||
          (nidCheck.normalized && r.newCustomerData?.nationalId === nidCheck.normalized))
    );
    if (pendingDup) {
      return NextResponse.json(
        { ok: false, error: "يوجد طلب تسجيل قيد المراجعة بالفعل بنفس البيانات." },
        { status: 409 }
      );
    }

    const couponRes = resolveCouponDiscount(db.promotions, body.couponCode, pkg.price);
    if (!couponRes.ok) {
      return NextResponse.json({ ok: false, error: couponRes.error }, { status: 400 });
    }

    const req: RenewalRequest = {
      id: `ren-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      customerId: `cust-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      packageId: pkg.id,
      packageName: pkg.name,
      price: pkg.price,
      discountedPrice: couponRes.couponCode ? couponRes.discountedPrice : undefined,
      discountAmount: couponRes.discountAmount > 0 ? couponRes.discountAmount : undefined,
      discountLabel: couponRes.discountLabel,
      couponCode: couponRes.couponCode,
      durationDays: pkg.durationDays,
      isNewCustomer: true,
      newCustomerData: {
        fullName,
        nationalId: nidCheck.normalized,
        phone: phoneCheck.normalized,
        email: email || undefined,
        username: username || undefined,
        passwordHash: hashSecret(password),
        notes: notes || undefined,
      },
      onlinePaymentRef: sanitizeText(body.onlinePaymentRef, 60) || undefined,
      onlinePaymentMethod: sanitizeText(body.onlinePaymentMethod, 60) || undefined,
      onlinePaidAmount:
        typeof body.onlinePaidAmount === "number" && body.onlinePaidAmount >= 0
          ? body.onlinePaidAmount
          : undefined,
      status: "pending",
      requestedAt: new Date().toISOString(),
    };

    await saveAuthoritativeDb({
      ...db,
      renewalRequests: [req, ...db.renewalRequests],
    });

    return NextResponse.json({ ok: true, request: req });
  } catch (err) {
    console.error("[POST /api/public/register] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر إرسال طلب التسجيل." },
      { status: 500 }
    );
  }
}
