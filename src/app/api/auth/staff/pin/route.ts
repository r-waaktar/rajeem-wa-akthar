import { NextResponse } from "next/server";
import {
  getStaffSessionFromRequest,
  hashSecret,
  verifySecret,
} from "@/lib/server-auth";
import { getAuthoritativeDb, saveAuthoritativeDb } from "@/lib/server-db";
import { appendAuditLog } from "@/lib/sqlite-db";

export async function POST(request: Request) {
  try {
    const session = getStaffSessionFromRequest(request);
    if (!session) {
      return NextResponse.json({ ok: false, error: "غير مصرح." }, { status: 401 });
    }
    if (session.role !== "admin") {
      return NextResponse.json(
        { ok: false, error: "تعديل رموز الدخول متاح لمدير النظام فقط." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => ({}))) as {
      staffId?: string;
      newPin?: string;
    };
    const staffId = typeof body.staffId === "string" ? body.staffId.trim() : "";
    const newPin = typeof body.newPin === "string" ? body.newPin.trim() : "";

    if (!staffId) {
      return NextResponse.json({ ok: false, error: "معرف الموظف مطلوب." }, { status: 400 });
    }
    if (!/^\d{4,12}$/.test(newPin)) {
      return NextResponse.json(
        { ok: false, error: "يجب أن يتكون الرمز السري من 4 إلى 12 رقماً." },
        { status: 400 }
      );
    }

    const db = await getAuthoritativeDb();
    const target = db.staff.find((s) => s.id === staffId);
    if (!target) {
      return NextResponse.json({ ok: false, error: "الموظف غير موجود." }, { status: 404 });
    }

    const pinInUse = db.staff.some(
      (s) => s.id !== staffId && verifySecret(newPin, s.pinCode).ok
    );
    if (pinInUse) {
      return NextResponse.json(
        { ok: false, error: "رمز الدخول مستخدم لموظف آخر؛ اختر رمزاً مختلفاً." },
        { status: 409 }
      );
    }

    const updatedDb = {
      ...db,
      staff: db.staff.map((s) =>
        s.id === staffId ? { ...s, pinCode: hashSecret(newPin) } : s
      ),
      lastUpdatedAt: new Date().toISOString(),
    };
    await saveAuthoritativeDb(updatedDb);

    appendAuditLog({
      actorId: session.staffId,
      actorName: session.fullName,
      actorRole: session.role,
      action: "STAFF_PIN_RESET",
      targetType: "staff",
      targetId: staffId,
      summary: `إعادة تعيين الرمز السري للموظف ${target.fullName}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[POST /api/auth/staff/pin] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر تحديث رمز الدخول." },
      { status: 500 }
    );
  }
}
