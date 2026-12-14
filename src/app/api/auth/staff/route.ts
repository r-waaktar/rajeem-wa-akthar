import { NextResponse } from "next/server";
import {
  attachStaffCookie,
  checkRateLimit,
  getClientIp,
  isHashedSecret,
  recordFailedAttempt,
  resetRateLimit,
  verifySecret,
} from "@/lib/server-auth";
import { getAuthoritativeDb } from "@/lib/server-db";
import { appendAuditLog, upgradeStaffPinHash } from "@/lib/sqlite-db";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rateKey = `staff_login:${ip}`;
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

    const body = (await request.json().catch(() => ({}))) as { pinCode?: string };
    const pin = typeof body.pinCode === "string" ? body.pinCode.trim() : "";
    if (!pin) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال رمز الدخول." },
        { status: 400 }
      );
    }

    const db = await getAuthoritativeDb();
    let matchedStaff = null;

    for (const staff of db.staff) {
      if (!staff.isActive) continue;
      const check = verifySecret(pin, staff.pinCode);
      if (check.ok) {
        matchedStaff = staff;
        if (check.needsUpgrade || !isHashedSecret(staff.pinCode)) {
          upgradeStaffPinHash(staff.id, pin);
        }
        break;
      }
    }

    if (!matchedStaff) {
      recordFailedAttempt(rateKey, 5, 15 * 60 * 1000);
      return NextResponse.json(
        { ok: false, error: "رمز الدخول غير صحيح أو الحساب معطل." },
        { status: 401 }
      );
    }

    resetRateLimit(rateKey);

    appendAuditLog({
      actorId: matchedStaff.id,
      actorName: matchedStaff.fullName,
      actorRole: matchedStaff.role,
      action: "STAFF_LOGIN",
      targetType: "staff",
      targetId: matchedStaff.id,
      summary: `تسجيل دخول الموظف ${matchedStaff.fullName} (${matchedStaff.role})`,
    });

    const res = NextResponse.json(
      {
        ok: true,
        staff: {
          id: matchedStaff.id,
          fullName: matchedStaff.fullName,
          email: matchedStaff.email,
          role: matchedStaff.role,
          isActive: matchedStaff.isActive,
          createdAt: matchedStaff.createdAt,
        },
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
    attachStaffCookie(res, matchedStaff, request);
    return res;
  } catch (err) {
    console.error("[POST /api/auth/staff] Error:", err);
    return NextResponse.json(
      { ok: false, error: "حدث خطأ أثناء التحقق من رمز الدخول." },
      { status: 500 }
    );
  }
}
