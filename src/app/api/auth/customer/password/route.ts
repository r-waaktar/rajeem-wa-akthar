import { NextResponse } from "next/server";
import {
  getCustomerSessionFromRequest,
  getStaffSessionFromRequest,
  hashSecret,
} from "@/lib/server-auth";
import {
  buildStaffScopedDb,
  getAuthoritativeDb,
  saveAuthoritativeDb,
} from "@/lib/server-db";
import { appendAuditLog } from "@/lib/sqlite-db";
import { sanitizeText } from "@/lib/validation";

export async function POST(request: Request) {
  const staffSession = getStaffSessionFromRequest(request);
  const customerSession = getCustomerSessionFromRequest(request);

  if (!staffSession && !customerSession) {
    return NextResponse.json({ ok: false, error: "غير مصرح." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      customerId?: string;
      username?: string;
      email?: string;
      password?: string;
    };

    const targetCustomerId = staffSession
      ? sanitizeText(body.customerId, 80)
      : customerSession!.customerId;

    if (!targetCustomerId) {
      return NextResponse.json({ ok: false, error: "معرف العميل مطلوب." }, { status: 400 });
    }

    const password = typeof body.password === "string" ? body.password.trim() : "";
    const username = sanitizeText(body.username, 60);
    const email = sanitizeText(body.email, 100).toLowerCase();

    if (password && password.length < 4) {
      return NextResponse.json(
        { ok: false, error: "يجب أن تتكون كلمة المرور من 4 خانات على الأقل." },
        { status: 400 }
      );
    }

    if (!password && !username && !email) {
      return NextResponse.json(
        { ok: false, error: "يرجى إدخال كلمة المرور أو اسم المستخدم/البريد." },
        { status: 400 }
      );
    }

    const db = await getAuthoritativeDb();
    const target = db.customers.find((c) => c.id === targetCustomerId);
    if (!target) {
      return NextResponse.json({ ok: false, error: "العميل غير موجود." }, { status: 404 });
    }

    if (
      email &&
      db.customers.some(
        (c) => c.id !== targetCustomerId && c.email?.toLowerCase() === email
      )
    ) {
      return NextResponse.json(
        { ok: false, error: "البريد الإلكتروني مسجل لعميل آخر." },
        { status: 409 }
      );
    }
    if (
      username &&
      db.customers.some(
        (c) => c.id !== targetCustomerId && c.username?.toLowerCase() === username.toLowerCase()
      )
    ) {
      return NextResponse.json(
        { ok: false, error: "اسم المستخدم مسجل لعميل آخر." },
        { status: 409 }
      );
    }

    const updatedDb = {
      ...db,
      customers: db.customers.map((c) =>
        c.id === targetCustomerId
          ? {
              ...c,
              username: username || c.username,
              email: email || c.email,
              passwordHash: password ? hashSecret(password) : c.passwordHash,
            }
          : c
      ),
      lastUpdatedAt: new Date().toISOString(),
    };

    const saved = await saveAuthoritativeDb(updatedDb);

    if (staffSession) {
      appendAuditLog({
        actorId: staffSession.staffId,
        actorName: staffSession.fullName,
        actorRole: staffSession.role,
        action: "CUSTOMER_CREDENTIALS_SET",
        targetType: "customer",
        targetId: targetCustomerId,
        summary: `تحديث بيانات دخول العميل ${target.fullName}`,
      });
    }

    return NextResponse.json({
      ok: true,
      db: staffSession ? buildStaffScopedDb(saved, staffSession.role) : undefined,
    });
  } catch (err) {
    console.error("[POST /api/auth/customer/password] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر تحديث بيانات دخول العميل." },
      { status: 500 }
    );
  }
}
