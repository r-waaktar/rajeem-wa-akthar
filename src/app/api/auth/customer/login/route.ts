import { NextResponse } from "next/server";
import {
  attachCustomerCookie,
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
  resetRateLimit,
  verifySecret,
} from "@/lib/server-auth";
import { getAuthoritativeDb } from "@/lib/server-db";
import { normalizeSaudiPhone, sanitizeText } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateKey = `cust_login:${ip}`;
    const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `تم تجاوز الحد الأقصى لمحاولات الدخول الخاطئة. يرجى الانتظار ${Math.ceil(
            limit.retryAfterSec / 60
          )} دقيقة قبل المحاولة مجدداً.`,
        },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      identifier?: string;
      password?: string;
    };
    const rawIdentifier = sanitizeText(body.identifier, 120);
    const password = typeof body.password === "string" ? body.password : "";

    if (!rawIdentifier || !password) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال اسم المستخدم (أو البريد/الجوال) وكلمة المرور." },
        { status: 400 }
      );
    }

    const lower = rawIdentifier.toLowerCase();
    const phoneNorm = normalizeSaudiPhone(rawIdentifier);
    const digitsOnly = rawIdentifier.replace(/[^\d]/g, "");

    const db = await getAuthoritativeDb();
    const customer = db.customers.find(
      (c) =>
        (c.email && c.email.toLowerCase() === lower) ||
        (c.username && c.username.toLowerCase() === lower) ||
        (phoneNorm && normalizeSaudiPhone(c.phone) === phoneNorm) ||
        (digitsOnly && c.nationalId.trim() === digitsOnly)
    );

    if (!customer) {
      // Check if customer has a pending self-registration request
      const pendingReg = db.renewalRequests.find(
        (r) =>
          r.isNewCustomer &&
          r.status === "pending" &&
          ((r.newCustomerData?.email && r.newCustomerData.email.toLowerCase() === lower) ||
            (r.newCustomerData?.username && r.newCustomerData.username.toLowerCase() === lower) ||
            (phoneNorm && normalizeSaudiPhone(r.newCustomerData?.phone) === phoneNorm) ||
            (digitsOnly && r.newCustomerData?.nationalId === digitsOnly))
      );
      if (pendingReg) {
        return NextResponse.json(
          {
            ok: false,
            error: `طلب اشتراكك في "${pendingReg.packageName}" قيد المراجعة والموافقة من إدارة المطعم. سيتم تفعيل دخولك فور الموافقة.`,
          },
          { status: 403 }
        );
      }

      recordFailedAttempt(rateKey, 5, 15 * 60 * 1000);
      return NextResponse.json(
        { ok: false, error: "بيانات الدخول أو كلمة المرور غير صحيحة." },
        { status: 401 }
      );
    }

    if (!customer.passwordHash) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "لم يتم تعيين كلمة مرور لهذا الحساب بعد. يرجى التواصل مع إدارة المطعم لتعيين كلمة المرور الخاصة بك.",
        },
        { status: 403 }
      );
    }

    const check = verifySecret(password, customer.passwordHash);
    if (!check.ok) {
      recordFailedAttempt(rateKey, 5, 15 * 60 * 1000);
      return NextResponse.json(
        { ok: false, error: "بيانات الدخول أو كلمة المرور غير صحيحة." },
        { status: 401 }
      );
    }

    resetRateLimit(rateKey);

    const res = NextResponse.json(
      { ok: true, customerId: customer.id },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
    attachCustomerCookie(res, customer.id, request);
    return res;
  } catch (err) {
    console.error("[POST /api/auth/customer/login] Error:", err);
    return NextResponse.json(
      { ok: false, error: "حدث خطأ أثناء تسجيل الدخول." },
      { status: 500 }
    );
  }
}
