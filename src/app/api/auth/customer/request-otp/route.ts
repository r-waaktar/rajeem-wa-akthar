import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientIp,
  recordFailedAttempt,
} from "@/lib/server-auth";
import { getAuthoritativeDb } from "@/lib/server-db";
import { saveOtpChallenge } from "@/lib/sqlite-db";
import { normalizeSaudiPhone, sanitizeText } from "@/lib/validation";

const UNIFORM_RESPONSE =
  "إذا كانت البيانات مسجلة في النظام، فقد تم إصدار رمز تحقق صالح لمدة 5 دقائق. يمكنك إدخاله الآن أو طلبه من خدمة العملاء عبر واتساب المطعم.";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateKey = `otp_req:${ip}`;
    const limit = checkRateLimit(rateKey, 8, 15 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        {
          ok: false,
          error: `تم تجاوز عدد طلبات رمز التحقق. يرجى المحاولة بعد ${Math.ceil(
            limit.retryAfterSec / 60
          )} دقيقة.`,
        },
        { status: 429 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      mode?: "phone" | "nationalId";
      identifier?: string;
    };
    const mode = body.mode === "nationalId" ? "nationalId" : "phone";
    const rawIdentifier = sanitizeText(body.identifier, 30);

    if (!rawIdentifier) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال رقم الجوال أو رقم الهوية الوطنية." },
        { status: 400 }
      );
    }

    recordFailedAttempt(rateKey, 8, 15 * 60 * 1000);

    const normalized =
      mode === "phone" ? normalizeSaudiPhone(rawIdentifier) : rawIdentifier.replace(/[^\d]/g, "");

    const db = await getAuthoritativeDb();
    const customer = db.customers.find((c) =>
      mode === "phone"
        ? normalizeSaudiPhone(c.phone) === normalized
        : c.nationalId.trim() === normalized
    );

    if (customer) {
      const code = String(crypto.randomInt(100000, 999999));
      saveOtpChallenge({
        identifier: `${mode}:${normalized}`,
        customerId: customer.id,
        customerName: customer.fullName,
        code,
        ttlSeconds: 300,
      });

      // Optional SMS Gateway webhook integration (e.g. Unifonic / Taqnyat relay)
      const smsWebhook = process.env.SMS_WEBHOOK_URL;
      if (smsWebhook && customer.phone) {
        fetch(smsWebhook, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(process.env.SMS_API_KEY
              ? { Authorization: `Bearer ${process.env.SMS_API_KEY}` }
              : {}),
          },
          body: JSON.stringify({
            to: customer.phone,
            message: `رمز التحقق للدخول إلى بوابة رجيم وأكثر هو: ${code} (صالح لمدة 5 دقائق)`,
          }),
        }).catch(() => {});
      }
    }

    // Always return uniform non-enumerating message (BUG-014)
    return NextResponse.json(
      { ok: true, message: UNIFORM_RESPONSE },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("[POST /api/auth/customer/request-otp] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر إرسال رمز التحقق حالياً." },
      { status: 500 }
    );
  }
}
