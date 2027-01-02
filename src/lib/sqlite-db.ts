import { DatabaseSync } from "node:sqlite";
import fs from "fs";
import os from "os";
import path from "path";
import { hashSecret, isHashedSecret, verifySecret } from "@/lib/server-auth";
import { INITIAL_SEED } from "@/lib/seed";
import type {
  AccountDeletionRequest,
  AppDatabase,
  AuditLogEntry,
  BusinessProfile,
  Category,
  Customer,
  CustomerComplaint,
  DirectSale,
  Meal,
  MealRequest,
  MealSelection,
  OtpStaffPreview,
  PaymentGatewaySettings,
  Promotion,
  ReceiptVoucher,
  RenewalRequest,
  StaffUser,
  Subscription,
  SubscriptionPackage,
  SubscriptionQuota,
  TaxInvoice,
  ThemeSettings,
} from "@/types/database";

function resolveWritableDataDir(): { dir: string; isEphemeral: boolean } {
  const preferred = path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(preferred, { recursive: true });
    fs.accessSync(preferred, fs.constants.W_OK);
    return { dir: preferred, isEphemeral: false };
  } catch {
    const fallback = path.join(os.tmpdir(), "rajeem-wa-akthar-data");
    fs.mkdirSync(fallback, { recursive: true });
    return { dir: fallback, isEphemeral: true };
  }
}

const { dir: DATA_DIR, isEphemeral: IS_EPHEMERAL_STORAGE } = resolveWritableDataDir();
const SQLITE_FILE = path.join(DATA_DIR, "rajeem.sqlite");
const LEGACY_JSON_FILE = path.join(DATA_DIR, "rajeem-db.json");
const BACKUPS_DIR = path.join(DATA_DIR, "backups");

const globalForSqlite = globalThis as unknown as {
  __rajeemSqliteDb?: DatabaseSync;
  __rajeemSqliteInitialized?: boolean;
};

function getSqliteConnection(): DatabaseSync {
  if (!globalForSqlite.__rajeemSqliteDb) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const db = new DatabaseSync(SQLITE_FILE);
    // High-capacity, concurrent-safe, flexible SQLite configuration
    db.exec(`
      PRAGMA page_size = 8192;
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      PRAGMA foreign_keys = ON;
      PRAGMA cache_size = -64000;
      PRAGMA temp_store = MEMORY;
      PRAGMA busy_timeout = 5000;
    `);
    globalForSqlite.__rajeemSqliteDb = db;
  }
  if (!globalForSqlite.__rajeemSqliteInitialized) {
    initializeSchema(globalForSqlite.__rajeemSqliteDb);
    seedIfEmpty(globalForSqlite.__rajeemSqliteDb);
    globalForSqlite.__rajeemSqliteInitialized = true;
  }
  return globalForSqlite.__rajeemSqliteDb;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS meals (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL,
      name TEXT NOT NULL,
      default_weight_grams INTEGER NOT NULL DEFAULT 200,
      direct_price REAL NOT NULL DEFAULT 35,
      description TEXT,
      image_url TEXT,
      extra_data TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_meals_category ON meals(category_id);

    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      national_id TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      notes TEXT,
      image_url TEXT,
      extra_data TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
    CREATE INDEX IF NOT EXISTS idx_customers_national_id ON customers(national_id);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(full_name);

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      package_name TEXT NOT NULL,
      total_meals INTEGER NOT NULL,
      duration_days INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      total_amount REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'paid',
      discount_amount REAL,
      discount_label TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_subscriptions_customer ON subscriptions(customer_id);
    CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

    CREATE TABLE IF NOT EXISTS subscription_quotas (
      id TEXT PRIMARY KEY,
      subscription_id TEXT NOT NULL,
      meal_id TEXT NOT NULL,
      allowed_count INTEGER NOT NULL DEFAULT 0,
      used_count INTEGER NOT NULL DEFAULT 0,
      weight_grams INTEGER NOT NULL DEFAULT 200
    );
    CREATE INDEX IF NOT EXISTS idx_quotas_subscription ON subscription_quotas(subscription_id);
    CREATE INDEX IF NOT EXISTS idx_quotas_meal ON subscription_quotas(meal_id);

    CREATE TABLE IF NOT EXISTS meal_selections (
      id TEXT PRIMARY KEY,
      subscription_id TEXT NOT NULL,
      meal_id TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      action_type TEXT DEFAULT 'issue',
      selected_at TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      notes TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_selections_subscription ON meal_selections(subscription_id);
    CREATE INDEX IF NOT EXISTS idx_selections_selected_at ON meal_selections(selected_at);

    CREATE TABLE IF NOT EXISTS subscription_packages (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      duration_days INTEGER NOT NULL,
      total_meals INTEGER NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT,
      default_quotas_json TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS meal_requests (
      id TEXT PRIMARY KEY,
      subscription_id TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      meal_id TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      requested_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_meal_requests_status ON meal_requests(status);
    CREATE INDEX IF NOT EXISTS idx_meal_requests_customer ON meal_requests(customer_id);

    CREATE TABLE IF NOT EXISTS renewal_requests (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      package_id TEXT NOT NULL,
      package_name TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      duration_days INTEGER NOT NULL,
      is_new_customer INTEGER NOT NULL DEFAULT 0,
      new_customer_data_json TEXT,
      online_payment_ref TEXT,
      online_payment_method TEXT,
      online_paid_amount REAL,
      status TEXT NOT NULL DEFAULT 'pending',
      requested_at TEXT NOT NULL,
      resolved_at TEXT,
      resolved_by TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_renewal_requests_status ON renewal_requests(status);
    CREATE INDEX IF NOT EXISTS idx_renewal_requests_customer ON renewal_requests(customer_id);

    CREATE TABLE IF NOT EXISTS complaints (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      type TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      staff_reply TEXT,
      replied_by TEXT,
      replied_at TEXT,
      satisfaction_rating INTEGER,
      satisfaction_comment TEXT,
      rated_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_complaints_customer ON complaints(customer_id);
    CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);

    CREATE TABLE IF NOT EXISTS promotions (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      discount_percent REAL NOT NULL DEFAULT 0,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tax_invoices (
      id TEXT PRIMARY KEY,
      invoice_number TEXT NOT NULL,
      sale_type TEXT,
      subscription_id TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      package_name TEXT NOT NULL,
      items_json TEXT,
      subtotal REAL NOT NULL DEFAULT 0,
      vat_amount REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      discount_amount REAL,
      discount_label TEXT,
      paid_amount REAL NOT NULL DEFAULT 0,
      remaining_amount REAL NOT NULL DEFAULT 0,
      payment_status TEXT NOT NULL DEFAULT 'paid',
      seller_name TEXT NOT NULL,
      vat_number TEXT NOT NULL,
      zatca_qr_base64 TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      issued_by TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_invoices_customer ON tax_invoices(customer_id);
    CREATE INDEX IF NOT EXISTS idx_invoices_subscription ON tax_invoices(subscription_id);

    CREATE TABLE IF NOT EXISTS receipt_vouchers (
      id TEXT PRIMARY KEY,
      voucher_number TEXT NOT NULL,
      invoice_id TEXT,
      subscription_id TEXT NOT NULL,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      notes TEXT,
      issued_at TEXT NOT NULL,
      received_by TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_vouchers_customer ON receipt_vouchers(customer_id);
    CREATE INDEX IF NOT EXISTS idx_vouchers_subscription ON receipt_vouchers(subscription_id);

    CREATE TABLE IF NOT EXISTS direct_sales (
      id TEXT PRIMARY KEY,
      invoice_id TEXT NOT NULL,
      sale_kind TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT,
      staff_name TEXT,
      items_json TEXT NOT NULL DEFAULT '[]',
      total_amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_direct_sales_created_at ON direct_sales(created_at);

    CREATE TABLE IF NOT EXISTS external_drivers (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      vehicle_info TEXT,
      default_fee_per_order REAL NOT NULL DEFAULT 15,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS delivery_orders (
      id TEXT PRIMARY KEY,
      order_number TEXT NOT NULL,
      source_type TEXT NOT NULL,
      source_id TEXT,
      customer_id TEXT,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      items_summary TEXT NOT NULL,
      delivery_type TEXT NOT NULL,
      internal_driver_id TEXT,
      internal_driver_name TEXT,
      vehicle_plate TEXT,
      external_driver_id TEXT,
      external_driver_name TEXT,
      external_driver_fee REAL NOT NULL DEFAULT 0,
      customer_delivery_fee REAL,
      status TEXT NOT NULL DEFAULT 'pending',
      delivery_notes TEXT,
      delivery_photo_url TEXT,
      delivered_at TEXT,
      settled_at TEXT,
      settlement_id TEXT,
      extra_data TEXT,
      created_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_delivery_orders_status ON delivery_orders(status);

    CREATE TABLE IF NOT EXISTS driver_settlements (
      id TEXT PRIMARY KEY,
      settlement_number TEXT NOT NULL,
      external_driver_id TEXT NOT NULL,
      external_driver_name TEXT NOT NULL,
      order_ids_json TEXT NOT NULL DEFAULT '[]',
      orders_count INTEGER NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      payment_method TEXT NOT NULL,
      notes TEXT,
      paid_at TEXT NOT NULL,
      paid_by TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS staff_users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      pin_code TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS otp_challenges (
      identifier TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      plain_preview TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS account_deletion_requests (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      national_id TEXT,
      reason TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    );
  `);

  // Safe schema migrations for existing SQLite files
  const migrations = [
    "ALTER TABLE meals ADD COLUMN extra_data TEXT",
    "ALTER TABLE meal_selections ADD COLUMN action_type TEXT DEFAULT 'issue'",
    "ALTER TABLE promotions ADD COLUMN coupon_code TEXT",
    "ALTER TABLE renewal_requests ADD COLUMN extra_data TEXT",
    "ALTER TABLE delivery_orders ADD COLUMN extra_data TEXT",
    "ALTER TABLE meal_requests ADD COLUMN selected_option TEXT",
  ];
  for (const sql of migrations) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }
}

function seedIfEmpty(db: DatabaseSync): void {
  const row = db.prepare("SELECT COUNT(*) as cnt FROM app_settings").get() as { cnt?: number } | undefined;
  if ((row?.cnt ?? 0) > 0) return;

  let seedData: AppDatabase = INITIAL_SEED;
  if (fs.existsSync(LEGACY_JSON_FILE)) {
    try {
      const raw = fs.readFileSync(LEGACY_JSON_FILE, "utf8");
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.meals)) {
        seedData = {
          ...INITIAL_SEED,
          ...parsed,
          lastUpdatedAt: parsed.lastUpdatedAt || new Date().toISOString(),
        };
      }
    } catch {
      // fallback to INITIAL_SEED
    }
  }

  writeDatabaseToSqlite(db, seedData);
}

function writeDatabaseToSqlite(db: DatabaseSync, data: AppDatabase): void {
  db.exec("BEGIN IMMEDIATE");
  try {
    // Preserve existing hashed PINs and customer passwordHashes on the server when redacted
    const existingPinMap = new Map<string, string>();
    const existingStaffRows = db.prepare("SELECT id, pin_code FROM staff_users").all();
    for (const row of existingStaffRows) {
      existingPinMap.set(String(row.id), String(row.pin_code ?? ""));
    }
    const existingCustPassMap = new Map<string, string>();
    const existingCustRows = db.prepare("SELECT id, extra_data FROM customers").all();
    for (const row of existingCustRows) {
      if (row.extra_data) {
        try {
          const parsed = JSON.parse(String(row.extra_data)) as { passwordHash?: string };
          if (parsed.passwordHash) {
            existingCustPassMap.set(String(row.id), parsed.passwordHash);
          }
        } catch {
          // ignore
        }
      }
    }

    // Clear and rewrite all relational tables atomically
    db.exec(`
      DELETE FROM meal_requests;
      DELETE FROM renewal_requests;
      DELETE FROM complaints;
      DELETE FROM meal_selections;
      DELETE FROM subscription_quotas;
      DELETE FROM receipt_vouchers;
      DELETE FROM tax_invoices;
      DELETE FROM direct_sales;
      DELETE FROM driver_settlements;
      DELETE FROM delivery_orders;
      DELETE FROM external_drivers;
      DELETE FROM subscriptions;
      DELETE FROM customers;
      DELETE FROM subscription_packages;
      DELETE FROM promotions;
      DELETE FROM meals;
      DELETE FROM categories;
      DELETE FROM staff_users;
    `);

    const insertCat = db.prepare(
      "INSERT INTO categories (id, name, sort_order, is_active, created_at) VALUES (?, ?, ?, ?, ?)"
    );
    for (const c of data.categories ?? []) {
      insertCat.run(c.id, c.name, c.sortOrder ?? 0, c.isActive ? 1 : 0, c.createdAt ?? "");
    }

    const insertMeal = db.prepare(
      "INSERT INTO meals (id, category_id, name, default_weight_grams, direct_price, description, image_url, extra_data, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const m of data.meals ?? []) {
      const mealExtra = JSON.stringify({
        calories: m.calories,
        proteinGrams: m.proteinGrams,
        carbsGrams: m.carbsGrams,
        fatGrams: m.fatGrams,
        allergens: m.allergens ?? [],
        preparationOptions: m.preparationOptions ?? [],
        preparationOptionImages: m.preparationOptionImages ?? {},
      });
      insertMeal.run(
        m.id,
        m.categoryId,
        m.name,
        m.defaultWeightGrams ?? 200,
        m.directPrice ?? 35,
        m.description ?? null,
        m.imageUrl ?? null,
        mealExtra,
        m.isActive ? 1 : 0,
        m.createdAt ?? ""
      );
    }

    const insertCustomer = db.prepare(
      "INSERT INTO customers (id, full_name, national_id, phone, notes, image_url, extra_data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const c of data.customers ?? []) {
      const custExtra = JSON.stringify({
        email: c.email || undefined,
        username: c.username || undefined,
        passwordHash: c.passwordHash || existingCustPassMap.get(c.id) || undefined,
        allergies: c.allergies ?? [],
        marketingOptIn: c.marketingOptIn,
        healthConsentAt: c.healthConsentAt,
        privacyConsentAt: c.privacyConsentAt,
      });
      insertCustomer.run(
        c.id,
        c.fullName,
        c.nationalId ?? "",
        c.phone ?? "",
        c.notes ?? null,
        c.imageUrl ?? null,
        custExtra,
        c.createdAt ?? ""
      );
    }

    // Reconcile totalMeals from quotas to guarantee consistency (BUG-038)
    const quotaSumBySub = new Map<string, number>();
    for (const q of data.quotas ?? []) {
      quotaSumBySub.set(
        q.subscriptionId,
        (quotaSumBySub.get(q.subscriptionId) ?? 0) + Number(q.allowedCount ?? 0)
      );
    }

    const insertSub = db.prepare(
      "INSERT INTO subscriptions (id, customer_id, package_name, total_meals, duration_days, start_date, end_date, status, total_amount, paid_amount, payment_status, discount_amount, discount_label, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const s of data.subscriptions ?? []) {
      const computedMeals = quotaSumBySub.get(s.id);
      insertSub.run(
        s.id,
        s.customerId,
        s.packageName,
        computedMeals && computedMeals > 0 ? computedMeals : s.totalMeals,
        s.durationDays,
        s.startDate,
        s.endDate,
        s.status,
        s.totalAmount ?? 0,
        s.paidAmount ?? 0,
        s.paymentStatus ?? "paid",
        s.discountAmount ?? null,
        s.discountLabel ?? null,
        s.createdBy ?? "",
        s.createdAt ?? ""
      );
    }

    const insertQuota = db.prepare(
      "INSERT INTO subscription_quotas (id, subscription_id, meal_id, allowed_count, used_count, weight_grams) VALUES (?, ?, ?, ?, ?, ?)"
    );
    for (const q of data.quotas ?? []) {
      insertQuota.run(
        q.id,
        q.subscriptionId,
        q.mealId,
        q.allowedCount ?? 0,
        q.usedCount ?? 0,
        q.weightGrams ?? 200
      );
    }

    const insertSel = db.prepare(
      "INSERT INTO meal_selections (id, subscription_id, meal_id, quantity, action_type, selected_at, recorded_by, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const sel of data.selections ?? []) {
      insertSel.run(
        sel.id,
        sel.subscriptionId,
        sel.mealId,
        sel.quantity ?? 1,
        sel.actionType ?? "issue",
        sel.selectedAt ?? "",
        sel.recordedBy ?? "",
        sel.notes ?? null
      );
    }

    const insertPkg = db.prepare(
      "INSERT INTO subscription_packages (id, name, duration_days, total_meals, price, description, image_url, default_quotas_json, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const p of data.packages ?? []) {
      insertPkg.run(
        p.id,
        p.name,
        p.durationDays,
        p.totalMeals,
        p.price ?? 0,
        p.description ?? "",
        p.imageUrl ?? null,
        JSON.stringify(p.defaultQuotas ?? []),
        p.isActive ? 1 : 0
      );
    }

    const insertMealReq = db.prepare(
      "INSERT INTO meal_requests (id, subscription_id, customer_id, meal_id, quantity, selected_option, status, requested_at, resolved_at, resolved_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const mr of data.mealRequests ?? []) {
      insertMealReq.run(
        mr.id,
        mr.subscriptionId,
        mr.customerId,
        mr.mealId,
        mr.quantity ?? 1,
        mr.selectedOption ?? null,
        mr.status,
        mr.requestedAt ?? "",
        mr.resolvedAt ?? null,
        mr.resolvedBy ?? null
      );
    }

    const insertRen = db.prepare(
      "INSERT INTO renewal_requests (id, customer_id, package_id, package_name, price, duration_days, is_new_customer, new_customer_data_json, online_payment_ref, online_payment_method, online_paid_amount, status, requested_at, resolved_at, resolved_by, extra_data) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const r of data.renewalRequests ?? []) {
      const renExtra = JSON.stringify({
        discountedPrice: r.discountedPrice,
        discountAmount: r.discountAmount,
        discountLabel: r.discountLabel,
        couponCode: r.couponCode,
      });
      insertRen.run(
        r.id,
        r.customerId,
        r.packageId,
        r.packageName,
        r.price ?? 0,
        r.durationDays,
        r.isNewCustomer ? 1 : 0,
        r.newCustomerData ? JSON.stringify(r.newCustomerData) : null,
        r.onlinePaymentRef ?? null,
        r.onlinePaymentMethod ?? null,
        r.onlinePaidAmount ?? null,
        r.status,
        r.requestedAt ?? "",
        r.resolvedAt ?? null,
        r.resolvedBy ?? null,
        renExtra
      );
    }

    const insertComp = db.prepare(
      "INSERT INTO complaints (id, customer_id, customer_name, customer_phone, type, subject, message, status, staff_reply, replied_by, replied_at, satisfaction_rating, satisfaction_comment, rated_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const cp of data.complaints ?? []) {
      insertComp.run(
        cp.id,
        cp.customerId,
        cp.customerName,
        cp.customerPhone,
        cp.type,
        cp.subject,
        cp.message,
        cp.status,
        cp.staffReply ?? null,
        cp.repliedBy ?? null,
        cp.repliedAt ?? null,
        cp.satisfactionRating ?? null,
        cp.satisfactionComment ?? null,
        cp.ratedAt ?? null,
        cp.createdAt ?? ""
      );
    }

    const insertPromo = db.prepare(
      "INSERT INTO promotions (id, title, coupon_code, discount_percent, start_date, end_date, description, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const pr of data.promotions ?? []) {
      insertPromo.run(
        pr.id,
        pr.title,
        pr.couponCode ?? null,
        pr.discountPercent ?? 0,
        pr.startDate,
        pr.endDate,
        pr.description ?? null,
        pr.isActive ? 1 : 0,
        pr.createdAt ?? ""
      );
    }

    const insertInv = db.prepare(
      "INSERT INTO tax_invoices (id, invoice_number, sale_type, subscription_id, customer_id, customer_name, customer_phone, package_name, items_json, subtotal, vat_amount, total_amount, discount_amount, discount_label, paid_amount, remaining_amount, payment_status, seller_name, vat_number, zatca_qr_base64, issued_at, issued_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const inv of data.taxInvoices ?? []) {
      insertInv.run(
        inv.id,
        inv.invoiceNumber,
        inv.saleType ?? null,
        inv.subscriptionId,
        inv.customerId,
        inv.customerName,
        inv.customerPhone,
        inv.packageName,
        inv.items ? JSON.stringify(inv.items) : null,
        inv.subtotal ?? 0,
        inv.vatAmount ?? 0,
        inv.totalAmount ?? 0,
        inv.discountAmount ?? null,
        inv.discountLabel ?? null,
        inv.paidAmount ?? 0,
        inv.remainingAmount ?? 0,
        inv.paymentStatus,
        inv.sellerName,
        inv.vatNumber,
        inv.zatcaQrBase64,
        inv.issuedAt,
        inv.issuedBy
      );
    }

    const insertVoucher = db.prepare(
      "INSERT INTO receipt_vouchers (id, voucher_number, invoice_id, subscription_id, customer_id, customer_name, amount, payment_method, notes, issued_at, received_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const v of data.receiptVouchers ?? []) {
      insertVoucher.run(
        v.id,
        v.voucherNumber,
        v.invoiceId ?? null,
        v.subscriptionId,
        v.customerId,
        v.customerName,
        v.amount ?? 0,
        v.paymentMethod,
        v.notes ?? null,
        v.issuedAt,
        v.receivedBy
      );
    }

    const insertSale = db.prepare(
      "INSERT INTO direct_sales (id, invoice_id, sale_kind, customer_name, customer_phone, staff_name, items_json, total_amount, payment_method, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const ds of data.directSales ?? []) {
      insertSale.run(
        ds.id,
        ds.invoiceId,
        ds.saleKind,
        ds.customerName,
        ds.customerPhone ?? null,
        ds.staffName ?? null,
        JSON.stringify(ds.items ?? []),
        ds.totalAmount ?? 0,
        ds.paymentMethod,
        ds.createdBy,
        ds.createdAt
      );
    }

    const insertExtDrv = db.prepare(
      "INSERT INTO external_drivers (id, name, phone, vehicle_info, default_fee_per_order, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    for (const d of data.externalDrivers ?? []) {
      insertExtDrv.run(
        d.id,
        d.name,
        d.phone,
        d.vehicleInfo ?? null,
        d.defaultFeePerOrder ?? 15,
        d.isActive ? 1 : 0,
        d.createdAt
      );
    }

    const insertDlvOrder = db.prepare(
      "INSERT INTO delivery_orders (id, order_number, source_type, source_id, customer_id, customer_name, customer_phone, delivery_address, items_summary, delivery_type, internal_driver_id, internal_driver_name, vehicle_plate, external_driver_id, external_driver_name, external_driver_fee, customer_delivery_fee, status, delivery_notes, delivery_photo_url, delivered_at, settled_at, settlement_id, extra_data, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const o of data.deliveryOrders ?? []) {
      const extraDlv = JSON.stringify({
        returnApprovalStatus: o.returnApprovalStatus,
        returnResolvedBy: o.returnResolvedBy,
        returnResolvedAt: o.returnResolvedAt,
      });
      insertDlvOrder.run(
        o.id,
        o.orderNumber,
        o.sourceType,
        o.sourceId ?? null,
        o.customerId ?? null,
        o.customerName,
        o.customerPhone,
        o.deliveryAddress,
        o.itemsSummary,
        o.deliveryType,
        o.internalDriverId ?? null,
        o.internalDriverName ?? null,
        o.vehiclePlate ?? null,
        o.externalDriverId ?? null,
        o.externalDriverName ?? null,
        o.externalDriverFee ?? 0,
        o.customerDeliveryFee ?? null,
        o.status,
        o.deliveryNotes ?? null,
        o.deliveryPhotoUrl ?? null,
        o.deliveredAt ?? null,
        o.settledAt ?? null,
        o.settlementId ?? null,
        extraDlv,
        o.createdBy,
        o.createdAt
      );
    }

    const insertDrvSet = db.prepare(
      "INSERT INTO driver_settlements (id, settlement_number, external_driver_id, external_driver_name, order_ids_json, orders_count, total_amount, payment_method, notes, paid_at, paid_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const s of data.driverSettlements ?? []) {
      insertDrvSet.run(
        s.id,
        s.settlementNumber,
        s.externalDriverId,
        s.externalDriverName,
        JSON.stringify(s.orderIds ?? []),
        s.ordersCount ?? 0,
        s.totalAmount ?? 0,
        s.paymentMethod,
        s.notes ?? null,
        s.paidAt,
        s.paidBy
      );
    }

    const insertStaff = db.prepare(
      "INSERT INTO staff_users (id, full_name, email, role, pin_code, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    );
    for (const st of data.staff ?? []) {
      const incomingPin = (st.pinCode ?? "").trim();
      const rawPin = incomingPin || existingPinMap.get(st.id) || "";
      const storedPin = rawPin
        ? isHashedSecret(rawPin)
          ? rawPin
          : hashSecret(rawPin)
        : hashSecret("000000");
      insertStaff.run(
        st.id,
        st.fullName,
        st.email,
        st.role,
        storedPin,
        st.isActive ? 1 : 0,
        st.createdAt ?? ""
      );
    }

    const now = data.lastUpdatedAt || new Date().toISOString();
    const upsertSetting = db.prepare(
      "INSERT INTO app_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at"
    );
    upsertSetting.run("businessProfile", JSON.stringify(data.businessProfile ?? INITIAL_SEED.businessProfile), now);
    upsertSetting.run("paymentGateway", JSON.stringify(data.paymentGateway ?? INITIAL_SEED.paymentGateway), now);
    upsertSetting.run("themeSettings", JSON.stringify(data.themeSettings ?? INITIAL_SEED.themeSettings), now);
    upsertSetting.run("restaurantWhatsapp", JSON.stringify(data.restaurantWhatsapp ?? INITIAL_SEED.restaurantWhatsapp), now);
    if (data.preparationTypes) {
      upsertSetting.run("preparationTypes", JSON.stringify(data.preparationTypes), now);
    }
    if (data.hiddenPreparationTypes) {
      upsertSetting.run("hiddenPreparationTypes", JSON.stringify(data.hiddenPreparationTypes), now);
    }
    if (data.categoryPreparationTypes) {
      upsertSetting.run("categoryPreparationTypes", JSON.stringify(data.categoryPreparationTypes), now);
    }
    if (data.preparationImages) {
      upsertSetting.run("preparationImages", JSON.stringify(data.preparationImages), now);
    }
    upsertSetting.run("lastUpdatedAt", JSON.stringify(now), now);

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function readFullDatabase(): AppDatabase {
  const db = getSqliteConnection();

  const categories = db.prepare("SELECT * FROM categories ORDER BY sort_order ASC, created_at ASC").all().map((r): Category => ({
    id: String(r.id),
    name: String(r.name),
    sortOrder: Number(r.sort_order),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
  }));

  const meals = db.prepare("SELECT * FROM meals ORDER BY created_at ASC").all().map((r): Meal => {
    let extra: Partial<Meal> = {};
    if (r.extra_data) {
      try {
        extra = JSON.parse(String(r.extra_data)) as Partial<Meal>;
      } catch {
        // ignore invalid extra_data
      }
    }
    return {
      id: String(r.id),
      categoryId: String(r.category_id),
      name: String(r.name),
      defaultWeightGrams: Number(r.default_weight_grams),
      directPrice: Number(r.direct_price),
      calories: extra.calories != null ? Number(extra.calories) : undefined,
      proteinGrams: extra.proteinGrams != null ? Number(extra.proteinGrams) : undefined,
      carbsGrams: extra.carbsGrams != null ? Number(extra.carbsGrams) : undefined,
      fatGrams: extra.fatGrams != null ? Number(extra.fatGrams) : undefined,
      allergens: Array.isArray(extra.allergens) ? extra.allergens.map(String) : undefined,
      preparationOptions: Array.isArray(extra.preparationOptions)
        ? extra.preparationOptions.map(String)
        : undefined,
      preparationOptionImages:
        extra.preparationOptionImages && typeof extra.preparationOptionImages === "object"
          ? Object.fromEntries(
              Object.entries(extra.preparationOptionImages as Record<string, unknown>)
                .filter(([, v]) => Array.isArray(v))
                .map(([k, v]) => [k, (v as unknown[]).map(String).filter(Boolean)])
            )
          : undefined,
      description: r.description ? String(r.description) : undefined,
      imageUrl: r.image_url ? String(r.image_url) : undefined,
      isActive: Boolean(r.is_active),
      createdAt: String(r.created_at),
    };
  });

  const customers = db.prepare("SELECT * FROM customers ORDER BY created_at DESC").all().map((r): Customer => {
    let extra: Partial<Customer> = {};
    if (r.extra_data) {
      try {
        extra = JSON.parse(String(r.extra_data)) as Partial<Customer>;
      } catch {
        // ignore invalid extra_data
      }
    }
    return {
      id: String(r.id),
      fullName: String(r.full_name),
      nationalId: String(r.national_id ?? ""),
      phone: String(r.phone ?? ""),
      email: extra.email ? String(extra.email) : undefined,
      username: extra.username ? String(extra.username) : undefined,
      passwordHash: extra.passwordHash ? String(extra.passwordHash) : undefined,
      notes: r.notes ? String(r.notes) : undefined,
      allergies: Array.isArray(extra.allergies) ? extra.allergies.map(String) : undefined,
      marketingOptIn: extra.marketingOptIn !== undefined ? Boolean(extra.marketingOptIn) : undefined,
      healthConsentAt: extra.healthConsentAt ? String(extra.healthConsentAt) : undefined,
      privacyConsentAt: extra.privacyConsentAt ? String(extra.privacyConsentAt) : undefined,
      imageUrl: r.image_url ? String(r.image_url) : undefined,
      createdAt: String(r.created_at),
    };
  });

  const subscriptions = db.prepare("SELECT * FROM subscriptions ORDER BY created_at DESC").all().map((r): Subscription => ({
    id: String(r.id),
    customerId: String(r.customer_id),
    packageName: String(r.package_name),
    totalMeals: Number(r.total_meals),
    durationDays: Number(r.duration_days),
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    status: String(r.status) as Subscription["status"],
    totalAmount: Number(r.total_amount),
    paidAmount: Number(r.paid_amount),
    paymentStatus: String(r.payment_status) as Subscription["paymentStatus"],
    discountAmount: r.discount_amount != null ? Number(r.discount_amount) : undefined,
    discountLabel: r.discount_label ? String(r.discount_label) : undefined,
    createdBy: String(r.created_by),
    createdAt: String(r.created_at),
  }));

  const quotas = db.prepare("SELECT * FROM subscription_quotas").all().map((r): SubscriptionQuota => ({
    id: String(r.id),
    subscriptionId: String(r.subscription_id),
    mealId: String(r.meal_id),
    allowedCount: Number(r.allowed_count),
    usedCount: Number(r.used_count),
    weightGrams: Number(r.weight_grams),
  }));

  const selections = db.prepare("SELECT * FROM meal_selections ORDER BY selected_at DESC").all().map((r): MealSelection => ({
    id: String(r.id),
    subscriptionId: String(r.subscription_id),
    mealId: String(r.meal_id),
    quantity: Number(r.quantity),
    actionType: r.action_type ? (String(r.action_type) as MealSelection["actionType"]) : "issue",
    selectedAt: String(r.selected_at),
    recordedBy: String(r.recorded_by),
    notes: r.notes ? String(r.notes) : undefined,
  }));

  const packages = db.prepare("SELECT * FROM subscription_packages").all().map((r): SubscriptionPackage => ({
    id: String(r.id),
    name: String(r.name),
    durationDays: Number(r.duration_days),
    totalMeals: Number(r.total_meals),
    price: Number(r.price),
    description: String(r.description ?? ""),
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    defaultQuotas: JSON.parse(String(r.default_quotas_json || "[]")),
    isActive: Boolean(r.is_active),
  }));

  const mealRequests = db.prepare("SELECT * FROM meal_requests ORDER BY requested_at DESC").all().map((r): MealRequest => ({
    id: String(r.id),
    subscriptionId: String(r.subscription_id),
    customerId: String(r.customer_id),
    mealId: String(r.meal_id),
    quantity: Number(r.quantity),
    selectedOption: r.selected_option ? String(r.selected_option) : undefined,
    status: String(r.status) as MealRequest["status"],
    requestedAt: String(r.requested_at),
    resolvedAt: r.resolved_at ? String(r.resolved_at) : undefined,
    resolvedBy: r.resolved_by ? String(r.resolved_by) : undefined,
  }));

  const renewalRequests = db.prepare("SELECT * FROM renewal_requests ORDER BY requested_at DESC").all().map((r): RenewalRequest => {
    let extra: Partial<RenewalRequest> = {};
    if (r.extra_data) {
      try {
        extra = JSON.parse(String(r.extra_data)) as Partial<RenewalRequest>;
      } catch {
        // ignore
      }
    }
    return {
      id: String(r.id),
      customerId: String(r.customer_id),
      packageId: String(r.package_id),
      packageName: String(r.package_name),
      price: Number(r.price),
      discountedPrice: extra.discountedPrice != null ? Number(extra.discountedPrice) : undefined,
      discountAmount: extra.discountAmount != null ? Number(extra.discountAmount) : undefined,
      discountLabel: extra.discountLabel ? String(extra.discountLabel) : undefined,
      couponCode: extra.couponCode ? String(extra.couponCode) : undefined,
      durationDays: Number(r.duration_days),
      isNewCustomer: Boolean(r.is_new_customer),
      newCustomerData: r.new_customer_data_json ? JSON.parse(String(r.new_customer_data_json)) : undefined,
      onlinePaymentRef: r.online_payment_ref ? String(r.online_payment_ref) : undefined,
      onlinePaymentMethod: r.online_payment_method ? String(r.online_payment_method) : undefined,
      onlinePaidAmount: r.online_paid_amount != null ? Number(r.online_paid_amount) : undefined,
      status: String(r.status) as RenewalRequest["status"],
      requestedAt: String(r.requested_at),
      resolvedAt: r.resolved_at ? String(r.resolved_at) : undefined,
      resolvedBy: r.resolved_by ? String(r.resolved_by) : undefined,
    };
  });

  const complaints = db.prepare("SELECT * FROM complaints ORDER BY created_at DESC").all().map((r): CustomerComplaint => ({
    id: String(r.id),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    type: String(r.type) as CustomerComplaint["type"],
    subject: String(r.subject),
    message: String(r.message),
    status: String(r.status) as CustomerComplaint["status"],
    staffReply: r.staff_reply ? String(r.staff_reply) : undefined,
    repliedBy: r.replied_by ? String(r.replied_by) : undefined,
    repliedAt: r.replied_at ? String(r.replied_at) : undefined,
    satisfactionRating: r.satisfaction_rating != null ? Number(r.satisfaction_rating) : undefined,
    satisfactionComment: r.satisfaction_comment ? String(r.satisfaction_comment) : undefined,
    ratedAt: r.rated_at ? String(r.rated_at) : undefined,
    createdAt: String(r.created_at),
  }));

  const promotions = db.prepare("SELECT * FROM promotions ORDER BY created_at DESC").all().map((r): Promotion => ({
    id: String(r.id),
    title: String(r.title),
    couponCode: r.coupon_code ? String(r.coupon_code) : undefined,
    discountPercent: Number(r.discount_percent),
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    description: r.description ? String(r.description) : undefined,
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
  }));

  const taxInvoices = db.prepare("SELECT * FROM tax_invoices ORDER BY issued_at DESC").all().map((r): TaxInvoice => ({
    id: String(r.id),
    invoiceNumber: String(r.invoice_number),
    saleType: r.sale_type ? (String(r.sale_type) as TaxInvoice["saleType"]) : undefined,
    subscriptionId: String(r.subscription_id),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone),
    packageName: String(r.package_name),
    items: r.items_json ? JSON.parse(String(r.items_json)) : undefined,
    subtotal: Number(r.subtotal),
    vatAmount: Number(r.vat_amount),
    totalAmount: Number(r.total_amount),
    discountAmount: r.discount_amount != null ? Number(r.discount_amount) : undefined,
    discountLabel: r.discount_label ? String(r.discount_label) : undefined,
    paidAmount: Number(r.paid_amount),
    remainingAmount: Number(r.remaining_amount),
    paymentStatus: String(r.payment_status) as TaxInvoice["paymentStatus"],
    sellerName: String(r.seller_name),
    vatNumber: String(r.vat_number),
    zatcaQrBase64: String(r.zatca_qr_base64),
    issuedAt: String(r.issued_at),
    issuedBy: String(r.issued_by),
  }));

  const receiptVouchers = db.prepare("SELECT * FROM receipt_vouchers ORDER BY issued_at DESC").all().map((r): ReceiptVoucher => ({
    id: String(r.id),
    voucherNumber: String(r.voucher_number),
    invoiceId: r.invoice_id ? String(r.invoice_id) : undefined,
    subscriptionId: String(r.subscription_id),
    customerId: String(r.customer_id),
    customerName: String(r.customer_name),
    amount: Number(r.amount),
    paymentMethod: String(r.payment_method) as ReceiptVoucher["paymentMethod"],
    notes: r.notes ? String(r.notes) : undefined,
    issuedAt: String(r.issued_at),
    receivedBy: String(r.received_by),
  }));

  const directSales = db.prepare("SELECT * FROM direct_sales ORDER BY created_at DESC").all().map((r): DirectSale => ({
    id: String(r.id),
    invoiceId: String(r.invoice_id),
    saleKind: String(r.sale_kind) as DirectSale["saleKind"],
    customerName: String(r.customer_name),
    customerPhone: r.customer_phone ? String(r.customer_phone) : undefined,
    staffName: r.staff_name ? String(r.staff_name) : undefined,
    items: JSON.parse(String(r.items_json || "[]")),
    totalAmount: Number(r.total_amount),
    paymentMethod: String(r.payment_method) as DirectSale["paymentMethod"],
    createdBy: String(r.created_by),
    createdAt: String(r.created_at),
  }));

  const staff = db.prepare("SELECT * FROM staff_users ORDER BY created_at ASC").all().map((r): StaffUser => ({
    id: String(r.id),
    fullName: String(r.full_name),
    email: String(r.email),
    role: String(r.role) as StaffUser["role"],
    pinCode: String(r.pin_code),
    isActive: Boolean(r.is_active),
    createdAt: String(r.created_at),
  }));

  const settingsRows = db.prepare("SELECT key, value_json FROM app_settings").all();
  const settingsMap = new Map<string, unknown>();
  for (const row of settingsRows) {
    try {
      settingsMap.set(String(row.key), JSON.parse(String(row.value_json)));
    } catch {
      // ignore
    }
  }

  return {
    categories,
    meals,
    customers,
    subscriptions,
    quotas,
    selections,
    mealRequests,
    renewalRequests,
    complaints,
    promotions,
    taxInvoices,
    receiptVouchers,
    directSales,
    externalDrivers: db
      .prepare("SELECT * FROM external_drivers ORDER BY created_at DESC")
      .all()
      .map((r) => ({
        id: String(r.id),
        name: String(r.name),
        phone: String(r.phone),
        vehicleInfo: r.vehicle_info ? String(r.vehicle_info) : undefined,
        defaultFeePerOrder: Number(r.default_fee_per_order ?? 15),
        isActive: Boolean(r.is_active),
        createdAt: String(r.created_at),
      })),
    deliveryOrders: db
      .prepare("SELECT * FROM delivery_orders ORDER BY created_at DESC")
      .all()
      .map((r) => {
        let extra: {
          returnApprovalStatus?: "pending" | "approved" | "rejected";
          returnResolvedBy?: string;
          returnResolvedAt?: string;
        } = {};
        if (r.extra_data) {
          try {
            extra = JSON.parse(String(r.extra_data));
          } catch {
            // ignore
          }
        }
        return {
          id: String(r.id),
          orderNumber: String(r.order_number),
          sourceType: String(r.source_type) as "direct_sale" | "subscription_meal" | "manual",
          sourceId: r.source_id ? String(r.source_id) : undefined,
          customerId: r.customer_id ? String(r.customer_id) : undefined,
          customerName: String(r.customer_name),
          customerPhone: String(r.customer_phone),
          deliveryAddress: String(r.delivery_address),
          itemsSummary: String(r.items_summary),
          deliveryType: String(r.delivery_type) as "internal" | "external",
          internalDriverId: r.internal_driver_id ? String(r.internal_driver_id) : undefined,
          internalDriverName: r.internal_driver_name ? String(r.internal_driver_name) : undefined,
          vehiclePlate: r.vehicle_plate ? String(r.vehicle_plate) : undefined,
          externalDriverId: r.external_driver_id ? String(r.external_driver_id) : undefined,
          externalDriverName: r.external_driver_name ? String(r.external_driver_name) : undefined,
          externalDriverFee: Number(r.external_driver_fee ?? 0),
          customerDeliveryFee: r.customer_delivery_fee != null ? Number(r.customer_delivery_fee) : undefined,
          status: String(r.status) as "pending" | "out_for_delivery" | "delivered" | "delayed" | "returned",
          deliveryNotes: r.delivery_notes ? String(r.delivery_notes) : undefined,
          deliveryPhotoUrl: r.delivery_photo_url ? String(r.delivery_photo_url) : undefined,
          deliveredAt: r.delivered_at ? String(r.delivered_at) : undefined,
          settledAt: r.settled_at ? String(r.settled_at) : undefined,
          settlementId: r.settlement_id ? String(r.settlement_id) : undefined,
          returnApprovalStatus: extra.returnApprovalStatus,
          returnResolvedBy: extra.returnResolvedBy,
          returnResolvedAt: extra.returnResolvedAt,
          createdBy: String(r.created_by),
          createdAt: String(r.created_at),
        };
      }),
    driverSettlements: db
      .prepare("SELECT * FROM driver_settlements ORDER BY paid_at DESC")
      .all()
      .map((r) => ({
        id: String(r.id),
        settlementNumber: String(r.settlement_number),
        externalDriverId: String(r.external_driver_id),
        externalDriverName: String(r.external_driver_name),
        orderIds: JSON.parse(String(r.order_ids_json || "[]")) as string[],
        ordersCount: Number(r.orders_count ?? 0),
        totalAmount: Number(r.total_amount ?? 0),
        paymentMethod: String(r.payment_method) as "cash" | "mada" | "transfer",
        notes: r.notes ? String(r.notes) : undefined,
        paidAt: String(r.paid_at),
        paidBy: String(r.paid_by),
      })),
    packages,
    staff,
    businessProfile: (settingsMap.get("businessProfile") as BusinessProfile) ?? INITIAL_SEED.businessProfile,
    paymentGateway: (settingsMap.get("paymentGateway") as PaymentGatewaySettings) ?? INITIAL_SEED.paymentGateway,
    themeSettings: (settingsMap.get("themeSettings") as ThemeSettings) ?? INITIAL_SEED.themeSettings,
    restaurantWhatsapp: (settingsMap.get("restaurantWhatsapp") as string) ?? INITIAL_SEED.restaurantWhatsapp,
    preparationTypes: (settingsMap.get("preparationTypes") as string[] | undefined) ?? undefined,
    hiddenPreparationTypes: (settingsMap.get("hiddenPreparationTypes") as string[] | undefined) ?? undefined,
    categoryPreparationTypes: (settingsMap.get("categoryPreparationTypes") as Record<string, string[]> | undefined) ?? undefined,
    preparationImages: (settingsMap.get("preparationImages") as Record<string, string[]> | undefined) ?? undefined,
    lastUpdatedAt: (settingsMap.get("lastUpdatedAt") as string) ?? new Date().toISOString(),
  };
}

function mergeConcurrentRecords<T extends { id: string }>(
  serverList: T[],
  clientList: T[],
  getTimestamp: (item: T) => string | undefined,
  baseUpdatedAt: string
): T[] {
  const clientIds = new Set(clientList.map((item) => item.id));
  const newerFromServer = serverList.filter((item) => {
    if (clientIds.has(item.id)) return false;
    const ts = getTimestamp(item);
    return Boolean(ts && ts > baseUpdatedAt);
  });
  return [...newerFromServer, ...clientList];
}

function pruneOldBackups(maxCount = 24): void {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) return;
    const files = fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((f) => ({
        name: f,
        mtime: fs.statSync(path.join(BACKUPS_DIR, f)).mtimeMs,
      }))
      .sort((a, b) => b.mtime - a.mtime);
    for (const extra of files.slice(maxCount)) {
      fs.unlinkSync(path.join(BACKUPS_DIR, extra.name));
    }
  } catch {
    // ignore cleanup errors
  }
}

function maybeWriteHourlyBackup(data: AppDatabase): void {
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const hourKey = new Date().toISOString().slice(0, 13).replace(/[:T]/g, "-");
    const file = path.join(BACKUPS_DIR, `auto-${hourKey}.json`);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify(data), "utf8");
      pruneOldBackups(24);
    }
  } catch {
    // ignore auto-backup errors
  }
}

export function saveFullDatabase(incoming: AppDatabase, clientBaseUpdatedAt?: string): AppDatabase {
  const db = getSqliteConnection();
  const currentServer = readFullDatabase();

  // Safety backup before any operation that reduces customer count
  if (currentServer.customers.length > (incoming.customers?.length ?? 0)) {
    try {
      fs.mkdirSync(BACKUPS_DIR, { recursive: true });
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      fs.writeFileSync(
        path.join(BACKUPS_DIR, `safety-${stamp}.json`),
        JSON.stringify(currentServer),
        "utf8"
      );
    } catch {
      // ignore safety backup failure
    }
  }

  let toWrite: AppDatabase = {
    ...incoming,
    lastUpdatedAt: new Date().toISOString(),
  };

  if (clientBaseUpdatedAt) {
    if (currentServer.lastUpdatedAt > clientBaseUpdatedAt) {
      // Preserve any records added by another concurrent user (e.g. subscriber portal vs restaurant admin)
      const mergedCustomers = mergeConcurrentRecords(
        currentServer.customers,
        incoming.customers,
        (c) => c.createdAt,
        clientBaseUpdatedAt
      );
      const mergedSubs = mergeConcurrentRecords(
        currentServer.subscriptions,
        incoming.subscriptions,
        (s) => s.createdAt,
        clientBaseUpdatedAt
      );
      const mergedSubIds = new Set(mergedSubs.map((s) => s.id));
      const clientQuotaIds = new Set(incoming.quotas.map((q) => q.id));
      const extraQuotas = currentServer.quotas.filter(
        (q) => !clientQuotaIds.has(q.id) && mergedSubIds.has(q.subscriptionId)
      );

      toWrite = {
        ...incoming,
        customers: mergedCustomers,
        subscriptions: mergedSubs,
        quotas: [...incoming.quotas, ...extraQuotas],
        renewalRequests: mergeConcurrentRecords(
          currentServer.renewalRequests,
          incoming.renewalRequests ?? [],
          (r) => r.requestedAt,
          clientBaseUpdatedAt
        ),
        mealRequests: mergeConcurrentRecords(
          currentServer.mealRequests,
          incoming.mealRequests ?? [],
          (m) => m.requestedAt,
          clientBaseUpdatedAt
        ),
        complaints: mergeConcurrentRecords(
          currentServer.complaints,
          incoming.complaints ?? [],
          (c) => c.createdAt,
          clientBaseUpdatedAt
        ),
        selections: mergeConcurrentRecords(
          currentServer.selections,
          incoming.selections ?? [],
          (s) => s.selectedAt,
          clientBaseUpdatedAt
        ),
        taxInvoices: mergeConcurrentRecords(
          currentServer.taxInvoices,
          incoming.taxInvoices ?? [],
          (i) => i.issuedAt,
          clientBaseUpdatedAt
        ),
        receiptVouchers: mergeConcurrentRecords(
          currentServer.receiptVouchers,
          incoming.receiptVouchers ?? [],
          (v) => v.issuedAt,
          clientBaseUpdatedAt
        ),
        directSales: mergeConcurrentRecords(
          currentServer.directSales,
          incoming.directSales ?? [],
          (d) => d.createdAt,
          clientBaseUpdatedAt
        ),
        externalDrivers: mergeConcurrentRecords(
          currentServer.externalDrivers ?? [],
          incoming.externalDrivers ?? [],
          (d) => d.createdAt,
          clientBaseUpdatedAt
        ),
        deliveryOrders: mergeConcurrentRecords(
          currentServer.deliveryOrders ?? [],
          incoming.deliveryOrders ?? [],
          (d) => d.createdAt,
          clientBaseUpdatedAt
        ),
        driverSettlements: mergeConcurrentRecords(
          currentServer.driverSettlements ?? [],
          incoming.driverSettlements ?? [],
          (s) => s.paidAt,
          clientBaseUpdatedAt
        ),
        lastUpdatedAt: new Date().toISOString(),
      };
    }
  }

  writeDatabaseToSqlite(db, toWrite);
  maybeWriteHourlyBackup(toWrite);
  return toWrite;
}

export interface ServerBackupMeta {
  filename: string;
  createdAt: string;
  sizeBytes: number;
  customersCount: number;
  subscriptionsCount: number;
}

export function createServerBackup(label = "manual"): ServerBackupMeta {
  const data = readFullDatabase();
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 20) || "manual";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `${safeLabel}-${stamp}.json`;
  const fullPath = path.join(BACKUPS_DIR, filename);
  const content = JSON.stringify(data, null, 2);
  fs.writeFileSync(fullPath, content, "utf8");
  pruneOldBackups(30);
  return {
    filename,
    createdAt: new Date().toISOString(),
    sizeBytes: Buffer.byteLength(content, "utf8"),
    customersCount: data.customers.length,
    subscriptionsCount: data.subscriptions.length,
  };
}

export function listServerBackups(): ServerBackupMeta[] {
  try {
    if (!fs.existsSync(BACKUPS_DIR)) return [];
    return fs
      .readdirSync(BACKUPS_DIR)
      .filter((f) => f.endsWith(".json"))
      .map((filename) => {
        const fullPath = path.join(BACKUPS_DIR, filename);
        const stat = fs.statSync(fullPath);
        let customersCount = 0;
        let subscriptionsCount = 0;
        try {
          const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8")) as Partial<AppDatabase>;
          customersCount = parsed.customers?.length ?? 0;
          subscriptionsCount = parsed.subscriptions?.length ?? 0;
        } catch {
          // ignore
        }
        return {
          filename,
          createdAt: stat.mtime.toISOString(),
          sizeBytes: stat.size,
          customersCount,
          subscriptionsCount,
        };
      })
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  } catch {
    return [];
  }
}

export function restoreServerBackup(filename: string): AppDatabase {
  const safeName = path.basename(filename);
  const fullPath = path.join(BACKUPS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    throw new Error("ملف النسخة الاحتياطية غير موجود.");
  }
  const parsed = JSON.parse(fs.readFileSync(fullPath, "utf8")) as AppDatabase;
  if (!parsed || !Array.isArray(parsed.customers) || !Array.isArray(parsed.meals)) {
    throw new Error("ملف النسخة الاحتياطية غير صالح.");
  }
  return saveFullDatabase(parsed);
}

export function getDatabaseStats(): {
  engine: string;
  isEphemeralStorage: boolean;
  customersCount: number;
  subscriptionsCount: number;
  activeSubscriptionsCount: number;
  pendingRenewalsCount: number;
  dbSizeBytes: number;
} {
  const db = getSqliteConnection();
  const customersCount = Number((db.prepare("SELECT COUNT(*) as c FROM customers").get() as { c: number }).c);
  const subscriptionsCount = Number((db.prepare("SELECT COUNT(*) as c FROM subscriptions").get() as { c: number }).c);
  const activeSubscriptionsCount = Number(
    (db.prepare("SELECT COUNT(*) as c FROM subscriptions WHERE status = 'active'").get() as { c: number }).c
  );
  const pendingRenewalsCount = Number(
    (db.prepare("SELECT COUNT(*) as c FROM renewal_requests WHERE status = 'pending'").get() as { c: number }).c
  );
  let dbSizeBytes = 0;
  try {
    dbSizeBytes = fs.statSync(SQLITE_FILE).size;
  } catch {
    // ignore
  }
  return {
    engine: "sqlite-wal",
    isEphemeralStorage: IS_EPHEMERAL_STORAGE,
    customersCount,
    subscriptionsCount,
    activeSubscriptionsCount,
    pendingRenewalsCount,
    dbSizeBytes,
  };
}

export function appendAuditLog(entry: Omit<AuditLogEntry, "id" | "createdAt">): void {
  try {
    const db = getSqliteConnection();
    const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const createdAt = new Date().toISOString();
    db.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_name, actor_role, action, target_type, target_id, summary, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(
      id,
      entry.actorId,
      entry.actorName,
      entry.actorRole,
      entry.action,
      entry.targetType,
      entry.targetId,
      entry.summary,
      createdAt
    );
  } catch {
    // ignore audit write errors
  }
}

export function readAuditLogs(limit = 50): AuditLogEntry[] {
  try {
    const db = getSqliteConnection();
    return db
      .prepare("SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT ?")
      .all(limit)
      .map((r): AuditLogEntry => ({
        id: String(r.id),
        actorId: String(r.actor_id),
        actorName: String(r.actor_name),
        actorRole: String(r.actor_role) as AuditLogEntry["actorRole"],
        action: String(r.action),
        targetType: String(r.target_type),
        targetId: String(r.target_id),
        summary: String(r.summary),
        createdAt: String(r.created_at),
      }));
  } catch {
    return [];
  }
}

export function upgradeStaffPinHash(staffId: string, plainPin: string): void {
  const db = getSqliteConnection();
  const hashed = hashSecret(plainPin);
  db.prepare("UPDATE staff_users SET pin_code = ? WHERE id = ?").run(hashed, staffId);
}

export function saveOtpChallenge(input: {
  identifier: string;
  customerId: string;
  customerName: string;
  code: string;
  ttlSeconds?: number;
}): void {
  const db = getSqliteConnection();
  const now = new Date();
  const expires = new Date(now.getTime() + (input.ttlSeconds ?? 300) * 1000);
  db.prepare(
    `INSERT INTO otp_challenges (identifier, customer_id, customer_name, code_hash, plain_preview, expires_at, attempts, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)
     ON CONFLICT(identifier) DO UPDATE SET
       customer_id = excluded.customer_id,
       customer_name = excluded.customer_name,
       code_hash = excluded.code_hash,
       plain_preview = excluded.plain_preview,
       expires_at = excluded.expires_at,
       attempts = 0,
       created_at = excluded.created_at`
  ).run(
    input.identifier,
    input.customerId,
    input.customerName,
    hashSecret(input.code),
    input.code,
    expires.toISOString(),
    now.toISOString()
  );
}

export function verifyOtpChallenge(
  identifier: string,
  code: string
): { ok: boolean; customerId?: string; reason?: string } {
  const db = getSqliteConnection();
  const row = db
    .prepare("SELECT * FROM otp_challenges WHERE identifier = ?")
    .get(identifier) as
    | {
        identifier: string;
        customer_id: string;
        code_hash: string;
        expires_at: string;
        attempts: number;
      }
    | undefined;

  if (!row) {
    return { ok: false, reason: "لم يتم طلب رمز تحقق لهذا الحساب أو انتهت صلاحيته." };
  }
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare("DELETE FROM otp_challenges WHERE identifier = ?").run(identifier);
    return { ok: false, reason: "انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد." };
  }
  if (Number(row.attempts) >= 5) {
    return { ok: false, reason: "تم تجاوز الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد." };
  }

  const check = verifySecret(code.trim(), row.code_hash);
  if (!check.ok) {
    db.prepare("UPDATE otp_challenges SET attempts = attempts + 1 WHERE identifier = ?").run(
      identifier
    );
    return { ok: false, reason: "رمز التحقق غير صحيح. يرجى التأكد من الرمز." };
  }

  db.prepare("DELETE FROM otp_challenges WHERE identifier = ?").run(identifier);
  return { ok: true, customerId: row.customer_id };
}

export function listActiveOtpPreviews(): OtpStaffPreview[] {
  try {
    const db = getSqliteConnection();
    const nowIso = new Date().toISOString();
    db.prepare("DELETE FROM otp_challenges WHERE expires_at < ?").run(nowIso);
    return db
      .prepare("SELECT * FROM otp_challenges ORDER BY created_at DESC LIMIT 20")
      .all()
      .map((r): OtpStaffPreview => ({
        identifier: String(r.identifier),
        customerId: String(r.customer_id),
        customerName: String(r.customer_name),
        code: String(r.plain_preview),
        expiresAt: String(r.expires_at),
      }));
  } catch {
    return [];
  }
}

export function saveAccountDeletionRequest(req: AccountDeletionRequest): void {
  const db = getSqliteConnection();
  db.prepare(
    "INSERT INTO account_deletion_requests (id, full_name, phone, national_id, reason, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    req.id,
    req.fullName,
    req.phone,
    req.nationalId ?? null,
    req.reason ?? null,
    req.status,
    req.createdAt
  );
}
