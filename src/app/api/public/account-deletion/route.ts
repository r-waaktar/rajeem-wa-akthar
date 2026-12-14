import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp, recordFailedAttempt } from "@/lib/server-auth";
import { saveAccountDeletionRequest } from "@/lib/sqlite-db";
import {
  sanitizeText,
  validateNationalId,
  validateSaudiPhone,
} from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateKey = `account_del:${ip}`;
    const limit = checkRateLimit(rateKey, 5, 30 * 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { ok: false, error: "تم إرسال عدة طلبات مؤخراً. يرجى المحاولة لاحقاً." },
        { status: 429 }
      );
    }
    recordFailedAttempt(rateKey, 5, 30 * 60 * 1000);

    const body = (await request.json().catch(() => ({}))) as {
      fullName?: string;
      phone?: string;
      nationalId?: string;
      reason?: string;
    };

    const fullName = sanitizeText(body.fullName, 80);
    if (fullName.length < 3) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال الاسم الكامل." },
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

    const reqId = `del-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    saveAccountDeletionRequest({
      id: reqId,
      fullName,
      phone: phoneCheck.normalized,
      nationalId: nidCheck.normalized || undefined,
      reason: sanitizeText(body.reason, 400) || undefined,
      status: "pending",
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, requestId: reqId });
  } catch (err) {
    console.error("[POST /api/public/account-deletion] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر استلام طلب حذف الحساب." },
      { status: 500 }
    );
  }
}
