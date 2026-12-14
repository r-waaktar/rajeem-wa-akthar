import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  listActiveOtpPreviews,
  readAuditLogs,
  readFullDatabase,
  saveFullDatabase,
} from "@/lib/sqlite-db";
import type {
  AppDatabase,
  PublicCatalogPayload,
  StaffRole,
} from "@/types/database";

const globalForSupa = globalThis as unknown as {
  __rajeemServerSupa?: SupabaseClient | null;
  __rajeemSupaWarned?: boolean;
};

function getServerSupabase(): SupabaseClient | null {
  if (globalForSupa.__rajeemServerSupa !== undefined) {
    return globalForSupa.__rajeemServerSupa;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    globalForSupa.__rajeemServerSupa = null;
    return null;
  }
  globalForSupa.__rajeemServerSupa = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return globalForSupa.__rajeemServerSupa;
}

export function isServerSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export async function getAuthoritativeDb(): Promise<AppDatabase> {
  const localDb = readFullDatabase();
  const supa = getServerSupabase();
  if (supa) {
    try {
      const { data, error } = await supa
        .from("app_state")
        .select("data")
        .eq("id", "main")
        .maybeSingle();

      if (!error && data?.data) {
        const remote = data.data as AppDatabase;
        if (
          Array.isArray(remote.customers) &&
          Array.isArray(remote.meals) &&
          remote.lastUpdatedAt > localDb.lastUpdatedAt
        ) {
          return saveFullDatabase(remote);
        }
      } else if (error && !globalForSupa.__rajeemSupaWarned) {
        globalForSupa.__rajeemSupaWarned = true;
        console.warn("[server-db] Supabase read fallback to SQLite:", error.message);
      }
    } catch {
      // fallback to SQLite
    }
  }
  return localDb;
}

export async function saveAuthoritativeDb(
  incoming: AppDatabase,
  clientBaseUpdatedAt?: string
): Promise<AppDatabase> {
  const saved = saveFullDatabase(incoming, clientBaseUpdatedAt);
  const supa = getServerSupabase();
  if (supa) {
    try {
      // Never sync raw/hashed PINs to public app_state; keep server-safe redacted copy for Supabase mirror if anon
      const sanitizedForCloud: AppDatabase = {
        ...saved,
        staff: saved.staff.map((s) => ({ ...s, pinCode: "" })),
      };
      const { error } = await supa.from("app_state").upsert({
        id: "main",
        data: sanitizedForCloud,
        updated_at: saved.lastUpdatedAt,
      });
      if (error && !globalForSupa.__rajeemSupaWarned) {
        globalForSupa.__rajeemSupaWarned = true;
        console.warn("[server-db] Supabase write warning:", error.message);
      }
    } catch {
      // SQLite already saved
    }
  }
  return saved;
}

export function buildPublicCatalog(db: AppDatabase): PublicCatalogPayload {
  return {
    categories: (db.categories ?? []).filter((c) => c.isActive),
    meals: (db.meals ?? []).filter((m) => m.isActive),
    packages: (db.packages ?? []).filter((p) => p.isActive),
    promotions: (db.promotions ?? []).filter((p) => p.isActive),
    businessProfile: {
      sellerName: db.businessProfile?.sellerName ?? "مطعم رجيم وأكثر",
      address: db.businessProfile?.address ?? "",
    },
    paymentGateway: {
      provider: db.paymentGateway?.provider ?? "moyasar",
      mode: db.paymentGateway?.mode ?? "sandbox",
      isEnabled: Boolean(db.paymentGateway?.isEnabled),
    },
    themeSettings: db.themeSettings,
    restaurantWhatsapp: db.restaurantWhatsapp,
    lastUpdatedAt: db.lastUpdatedAt,
  };
}

export function buildCustomerScopedDb(db: AppDatabase, customerId: string): AppDatabase {
  const customer = db.customers.find((c) => c.id === customerId);
  const customerSubs = db.subscriptions.filter((s) => s.customerId === customerId);
  const subIds = new Set(customerSubs.map((s) => s.id));

  return {
    categories: db.categories,
    meals: db.meals,
    packages: db.packages,
    promotions: db.promotions.filter((p) => p.isActive),
    customers: customer ? [customer] : [],
    subscriptions: customerSubs,
    quotas: db.quotas.filter((q) => subIds.has(q.subscriptionId)),
    selections: db.selections.filter((sel) => subIds.has(sel.subscriptionId)),
    mealRequests: db.mealRequests.filter((mr) => mr.customerId === customerId),
    renewalRequests: db.renewalRequests.filter((rr) => rr.customerId === customerId),
    complaints: db.complaints.filter((cp) => cp.customerId === customerId),
    taxInvoices: db.taxInvoices.filter((inv) => inv.customerId === customerId),
    receiptVouchers: db.receiptVouchers.filter((rv) => rv.customerId === customerId),
    directSales: [],
    staff: [],
    businessProfile: {
      sellerName: db.businessProfile.sellerName,
      vatNumber: db.businessProfile.vatNumber,
      address: db.businessProfile.address,
    },
    paymentGateway: {
      provider: db.paymentGateway.provider,
      mode: db.paymentGateway.mode,
      publishableKey: db.paymentGateway.publishableKey,
      merchantId: "",
      isEnabled: db.paymentGateway.isEnabled,
    },
    themeSettings: db.themeSettings,
    restaurantWhatsapp: db.restaurantWhatsapp,
    lastUpdatedAt: db.lastUpdatedAt,
  };
}

export function buildStaffScopedDb(db: AppDatabase, role: StaffRole): AppDatabase {
  const hideFinance = role === "kitchen";
  return {
    ...db,
    // NEVER return staff PIN hashes or plaintext PINs to the browser (BUG-001, BUG-033)
    staff: db.staff.map((s) => ({ ...s, pinCode: "" })),
    taxInvoices: hideFinance ? [] : db.taxInvoices,
    receiptVouchers: hideFinance ? [] : db.receiptVouchers,
    directSales: hideFinance ? [] : db.directSales,
    auditLogs: role === "admin" ? readAuditLogs(50) : [],
    otpPreviews: listActiveOtpPreviews(),
  };
}

export function nextSequentialNumber(
  prefix: "INV" | "RV",
  existingNumbers: string[]
): string {
  let max = 1000;
  for (const num of existingNumbers) {
    const match = num.match(/(\d+)$/);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${max + 1}`;
}
