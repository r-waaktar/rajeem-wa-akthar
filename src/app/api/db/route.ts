import { NextResponse } from "next/server";
import {
  getCustomerSessionFromRequest,
  getStaffSessionFromRequest,
} from "@/lib/server-auth";
import {
  buildCustomerScopedDb,
  buildStaffScopedDb,
  getAuthoritativeDb,
  isServerSupabaseConfigured,
  saveAuthoritativeDb,
} from "@/lib/server-db";
import { getDatabaseStats } from "@/lib/sqlite-db";
import { AppDatabase, ROLE_PERMISSIONS } from "@/types/database";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const staffSession = getStaffSessionFromRequest(request);
  const customerSession = getCustomerSessionFromRequest(request);

  if (!staffSession && !customerSession) {
    return NextResponse.json(
      { ok: false, error: "يجب تسجيل الدخول للوصول إلى البيانات." },
      { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  try {
    if (url.searchParams.get("stats") === "1") {
      if (!staffSession || staffSession.role !== "admin") {
        return NextResponse.json(
          { ok: false, error: "هذه الإحصائيات متاحة لمدير النظام فقط." },
          { status: 403, headers: { "Cache-Control": "no-store, max-age=0" } }
        );
      }
      return NextResponse.json(
        { ...getDatabaseStats(), supabaseConfigured: isServerSupabaseConfigured() },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    const dbData = await getAuthoritativeDb();

    if (staffSession) {
      return NextResponse.json(buildStaffScopedDb(dbData, staffSession.role), {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    if (customerSession) {
      return NextResponse.json(buildCustomerScopedDb(dbData, customerSession.customerId), {
        headers: { "Cache-Control": "no-store, max-age=0" },
      });
    }

    return NextResponse.json({ ok: false, error: "غير مصرح" }, { status: 401 });
  } catch (err) {
    console.error("[GET /api/db] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to read database" },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}

export async function POST(request: Request) {
  const staffSession = getStaffSessionFromRequest(request);
  if (!staffSession) {
    return NextResponse.json(
      { ok: false, error: "غير مصرح: يتطلب الحفظ تسجيل دخول الموظف." },
      { status: 401, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  try {
    const rawBody = (await request.json()) as AppDatabase & { clientBaseUpdatedAt?: string };
    const { clientBaseUpdatedAt, ...body } = rawBody;

    if (!body || !Array.isArray(body.customers) || !Array.isArray(body.meals)) {
      return NextResponse.json({ ok: false, error: "Invalid database payload" }, { status: 400 });
    }

    const currentServer = await getAuthoritativeDb();
    const perms = ROLE_PERMISSIONS[staffSession.role];

    // Preserve server-side passwordHash on existing customers and new customers approved from renewalRequests
    const serverCustPassMap = new Map(
      currentServer.customers
        .filter((c) => Boolean(c.passwordHash))
        .map((c) => [c.id, c.passwordHash!])
    );
    const serverReqByCustId = new Map(
      currentServer.renewalRequests
        .filter((r) => r.newCustomerData?.passwordHash)
        .map((r) => [r.customerId, r.newCustomerData!.passwordHash!])
    );
    const mergedCustomers = body.customers.map((c) => {
      if (!c.passwordHash) {
        const preserved = serverCustPassMap.get(c.id) || serverReqByCustId.get(c.id);
        if (preserved) return { ...c, passwordHash: preserved };
      }
      return c;
    });

    const serverStaffPinMap = new Map(
      currentServer.staff.filter((s) => Boolean(s.pinCode)).map((s) => [s.id, s.pinCode])
    );
    const mergedStaff = body.staff.map((s) => {
      if (!s.pinCode && serverStaffPinMap.has(s.id)) {
        return { ...s, pinCode: serverStaffPinMap.get(s.id)! };
      }
      return s;
    });

    // Enforce server-side RBAC on restricted collections
    const safePayload: AppDatabase = {
      ...body,
      customers: mergedCustomers,
      categories: perms.manageCatalog ? body.categories : currentServer.categories,
      meals: perms.manageCatalog ? body.meals : currentServer.meals,
      packages: perms.managePackages ? body.packages : currentServer.packages,
      promotions: perms.managePromotions ? body.promotions : currentServer.promotions,
      staff: perms.manageStaff ? mergedStaff : currentServer.staff,
      businessProfile: perms.manageFinance ? body.businessProfile : currentServer.businessProfile,
      paymentGateway: perms.manageFinance ? body.paymentGateway : currentServer.paymentGateway,
      taxInvoices: perms.manageFinance || perms.createSubscription || perms.recordMeal
        ? body.taxInvoices
        : currentServer.taxInvoices,
      receiptVouchers: perms.manageFinance || perms.createSubscription || perms.recordMeal
        ? body.receiptVouchers
        : currentServer.receiptVouchers,
      directSales: perms.manageFinance || perms.recordMeal
        ? body.directSales
        : currentServer.directSales,
    };

    const saved = await saveAuthoritativeDb(safePayload, clientBaseUpdatedAt);

    return NextResponse.json(
      {
        ok: true,
        lastUpdatedAt: saved.lastUpdatedAt,
        db: buildStaffScopedDb(saved, staffSession.role),
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("[POST /api/db] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save database" },
      { status: 500 }
    );
  }
}
