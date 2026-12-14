import { NextResponse } from "next/server";
import {
  attachCustomerCookie,
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
  resetRateLimit,
} from "@/lib/server-auth";
import { verifyOtpChallenge } from "@/lib/sqlite-db";
import { normalizeSaudiPhone, sanitizeText } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateKey = `otp_verify:${ip}`;
    const limit = checkRateLimit(rateKey, 5, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `تم حظر محاولات التحقق مؤقتاً بعد تكرار الرمز الخاطئ. يرجى المحاولة بعد ${Math.ceil(
            limit.retryAfterSec / 60
          )} دقيقة.`,
        },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      mode?: "phone" | "nationalId";
      identifier?: string;
      code?: string;
    };
    const mode = body.mode === "nationalId" ? "nationalId" : "phone";
    const rawIdentifier = sanitizeText(body.identifier, 30);
    const code = sanitizeText(body.code, 12);

    if (!rawIdentifier || !code) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال المعرف ورمز التحقق." },
        { status: 400 }
      );
    }

    const normalized =
      mode === "phone" ? normalizeSaudiPhone(rawIdentifier) : rawIdentifier.replace(/[^\d]/g, "");
    const key = `${mode}:${normalized}`;

    const verified = verifyOtpChallenge(key, code);
    if (!verified.ok || !verified.customerId) {
      recordFailedAttempt(rateKey, 5, 15 * 60 * 1000);
      return NextResponse.json(
        { ok: false, error: verified.reason ?? "رمز التحقق غير صحيح." },
        { status: 401 }
      );
    }

    resetRateLimit(rateKey);

    const res = NextResponse.json(
      { ok: true, customerId: verified.customerId },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
    attachCustomerCookie(res, verified.customerId, request);
    return res;
  } catch (err) {
    console.error("[POST /api/auth/customer/verify-otp] Error:", err);
    return NextResponse.json(
      { ok: false, error: "حدث خطأ أثناء التحقق من الرمز." },
      { status: 500 }
    );
  }
}
