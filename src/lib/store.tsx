"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AppDatabase,
  BusinessProfile,
  Category,
  ComplaintStatus,
  ComplaintType,
  Customer,
  CustomerComplaint,
  DirectSale,
  Meal,
  MealRequest,
  MealSelection,
  PaymentGatewaySettings,
  PaymentMethod,
  PaymentStatus,
  Promotion,
  ReceiptVoucher,
  RenewalRequest,
  ROLE_PERMISSIONS,
  StaffRole,
  StaffUser,
  Subscription,
  SubscriptionPackage,
  SubscriptionQuota,
  TaxInvoice,
  ThemeSettings,
} from "@/types/database";
import { INITIAL_SEED, SEED_LAST_UPDATED_AT } from "./seed";
import { isSupabaseConfigured, supabase } from "./supabase";
import { buildZatcaQrTlvBase64, calculateVatBreakdown } from "./zatca";
import {
  AUTO_BACKUP_INTERVAL_KEY,
  idbCreateBackupSnapshot,
  idbLoadAppState,
  idbSaveAppState,
} from "./backup";

const STORAGE_KEY = "rajeem_wa_akthar_db_v1";
const STAFF_SESSION_KEY = "rajeem_active_staff_id_v1";
const STAFF_AUTH_KEY = "rajeem_staff_auth_v1";
const CHANNEL_NAME = "rajeem_realtime_sync";

export interface ActionResult<T = void> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface CreateSubscriptionInput {
  customerId?: string;
  newCustomer?: {
    fullName: string;
    nationalId: string;
    phone: string;
    notes?: string;
    imageUrl?: string;
  };
  packageName: string;
  durationDays: number;
  startDate: string;
  endDate: string;
  totalAmount?: number;
  paidAmount?: number;
  paymentMethod?: PaymentMethod;
  promotionId?: string;
  extendExisting?: boolean;
  quotas: { mealId: string; allowedCount: number; weightGrams: number }[];
}

export interface PackageInput {
  name: string;
  durationDays: number;
  price: number;
  description?: string;
  imageUrl?: string;
  defaultQuotas: { mealId: string; allowedCount: number; weightGrams: number }[];
}

interface StoreContextValue {
  db: AppDatabase;
  hydrated: boolean;
  syncMode: "supabase" | "local-realtime";
  activeStaff: StaffUser;
  staffAuthenticated: boolean;
  permissions: (typeof ROLE_PERMISSIONS)[StaffRole];
  setActiveStaffId: (staffId: string) => void;
  loginStaffByPin: (pinCode: string) => ActionResult<StaffUser>;
  logoutStaff: () => void;

  // Categories
  addCategory: (name: string) => ActionResult<Category>;
  updateCategory: (id: string, updates: Partial<Pick<Category, "name" | "isActive" | "sortOrder">>) => ActionResult;
  deleteCategory: (id: string) => ActionResult;

  // Meals
  addMeal: (input: { categoryId: string; name: string; defaultWeightGrams: number; directPrice: number; description?: string; imageUrl?: string }) => ActionResult<Meal>;
  updateMeal: (id: string, updates: Partial<Pick<Meal, "categoryId" | "name" | "defaultWeightGrams" | "directPrice" | "description" | "imageUrl" | "isActive">>) => ActionResult;
  deleteMeal: (id: string) => ActionResult;

  // Customers & Subscriptions Edit (Admin)
  updateCustomerImage: (customerId: string, imageUrl?: string) => ActionResult;
  updateCustomerDetails: (
    customerId: string,
    updates: { fullName: string; nationalId: string; phone: string; notes?: string }
  ) => ActionResult;
  updateSubscriptionDetails: (
    subscriptionId: string,
    updates: {
      packageName: string;
      startDate: string;
      endDate: string;
      durationDays: number;
      status: "active" | "expired" | "paused";
      quotas: { id: string; allowedCount: number; weightGrams: number }[];
    }
  ) => ActionResult;

  // Promotions
  addPromotion: (input: {
    title: string;
    discountPercent: number;
    startDate: string;
    endDate: string;
    description?: string;
  }) => ActionResult<Promotion>;
  togglePromotionActive: (id: string) => ActionResult;
  deletePromotion: (id: string) => ActionResult;

  // Packages
  addPackage: (input: PackageInput) => ActionResult<SubscriptionPackage>;
  updatePackage: (id: string, input: PackageInput) => ActionResult;
  togglePackageActive: (id: string) => ActionResult;
  deletePackage: (id: string) => ActionResult;

  // Subscriptions, Quotas, Renewal & Finance
  createSubscription: (input: CreateSubscriptionInput) => ActionResult<Subscription>;
  requestSubscriptionRenewal: (
    customerId: string,
    packageId: string,
    onlinePayment?: { ref?: string; method?: string; paidAmount?: number }
  ) => ActionResult<RenewalRequest>;
  submitCustomerRegistration: (input: {
    fullName: string;
    nationalId: string;
    phone: string;
    notes?: string;
    packageId: string;
    onlinePaymentRef?: string;
    onlinePaymentMethod?: string;
    onlinePaidAmount?: number;
  }) => ActionResult<RenewalRequest>;
  approveRenewalRequest: (
    requestId: string,
    payment: { paidAmount: number; paymentMethod: PaymentMethod }
  ) => ActionResult<Subscription>;
  rejectRenewalRequest: (requestId: string) => ActionResult;
  submitComplaint: (input: {
    customerId: string;
    type: ComplaintType;
    subject: string;
    message: string;
  }) => ActionResult<CustomerComplaint>;
  replyToComplaint: (
    complaintId: string,
    updates: { status: ComplaintStatus; staffReply: string }
  ) => ActionResult;
  rateComplaintSolution: (
    complaintId: string,
    rating: { rating: number; comment?: string }
  ) => ActionResult;
  updatePaymentGatewaySettings: (settings: PaymentGatewaySettings) => ActionResult;
  updateThemeSettings: (theme: ThemeSettings) => ActionResult;
  createDirectSale: (input: {
    saleKind: "walk_in" | "staff_free";
    customerName?: string;
    customerPhone?: string;
    staffName?: string;
    paymentMethod: PaymentMethod;
    items: { mealId: string; quantity: number }[];
  }) => ActionResult<{ sale: DirectSale; invoice: TaxInvoice }>;
  recordSubscriptionPayment: (
    subscriptionId: string,
    payment: { amount: number; paymentMethod: PaymentMethod; notes?: string }
  ) => ActionResult<ReceiptVoucher>;
  updateBusinessProfile: (profile: BusinessProfile) => ActionResult;
  recordMealSelection: (subscriptionId: string, mealId: string, quantity?: number, recordedBy?: string) => ActionResult;
  refundMealSelection: (subscriptionId: string, mealId: string) => ActionResult;
  swapMealSelection: (subscriptionId: string, fromMealId: string, toMealId: string) => ActionResult;
  giftMealToFriend: (input: {
    senderCustomerId: string;
    senderSubscriptionId: string;
    mealId: string;
    friendIdentifier: string;
  }) => ActionResult;
  requestMealSelection: (subscriptionId: string, customerId: string, mealId: string, quantity?: number) => ActionResult<MealRequest>;
  approveMealRequest: (requestId: string) => ActionResult;
  rejectMealRequest: (requestId: string) => ActionResult;

  // Staff & Settings
  addStaffUser: (input: { fullName: string; email: string; role: StaffRole; pinCode: string }) => ActionResult<StaffUser>;
  updateStaffRole: (id: string, role: StaffRole) => ActionResult;
  updateStaffPin: (id: string, pinCode: string) => ActionResult;
  toggleStaffActive: (id: string) => ActionResult;
  updateRestaurantWhatsapp: (phone: string) => ActionResult;

  // Demo & Backup utilities
  replaceEntireDb: (newDb: AppDatabase) => void;
  resetDemoData: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function calcRemainingDays(endDateStr: string, fromDateStr: string): number {
  const endMs = new Date(`${endDateStr}T00:00:00`).getTime();
  const fromMs = new Date(`${fromDateStr}T00:00:00`).getTime();
  if (Number.isNaN(endMs) || Number.isNaN(fromMs)) return 0;
  return Math.max(0, Math.round((endMs - fromMs) / 86400000));
}

function addDaysToIsoDate(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function mergeCarriedOverQuotas(
  baseQuotas: { mealId: string; allowedCount: number; weightGrams: number }[],
  oldQuotas: SubscriptionQuota[],
  newSubscriptionId: string
): SubscriptionQuota[] {
  const map = new Map<string, SubscriptionQuota>();
  for (const q of baseQuotas) {
    map.set(q.mealId, {
      id: makeId("q"),
      subscriptionId: newSubscriptionId,
      mealId: q.mealId,
      allowedCount: q.allowedCount,
      usedCount: 0,
      weightGrams: q.weightGrams > 0 ? q.weightGrams : 200,
    });
  }
  for (const oldQ of oldQuotas) {
    const rem = Math.max(0, oldQ.allowedCount - oldQ.usedCount);
    if (rem <= 0) continue;
    const existing = map.get(oldQ.mealId);
    if (existing) {
      existing.allowedCount += rem;
    } else {
      map.set(oldQ.mealId, {
        id: makeId("q"),
        subscriptionId: newSubscriptionId,
        mealId: oldQ.mealId,
        allowedCount: rem,
        usedCount: 0,
        weightGrams: oldQ.weightGrams > 0 ? oldQ.weightGrams : 200,
      });
    }
  }
  return Array.from(map.values());
}

function normalizeDb(parsed: Partial<AppDatabase>): AppDatabase {
  const baseStaff = parsed.staff && parsed.staff.length > 0 ? parsed.staff : INITIAL_SEED.staff;
  const normalizedStaff = baseStaff.map((s, idx) => {
    const isPrimaryAdmin = s.id === "staff-1";
    return {
      ...s,
      role: isPrimaryAdmin ? ("admin" as const) : s.role,
      isActive: isPrimaryAdmin ? true : s.isActive,
      pinCode: s.pinCode || (isPrimaryAdmin ? "1111" : idx === 1 ? "2222" : "3333"),
    };
  });
  if (!normalizedStaff.some((s) => s.role === "admin" && s.isActive)) {
    normalizedStaff.unshift(INITIAL_SEED.staff[0]);
  }
  return {
    ...INITIAL_SEED,
    ...parsed,
    staff: normalizedStaff,
    mealRequests: parsed.mealRequests ?? [],
    renewalRequests: parsed.renewalRequests ?? [],
    complaints: parsed.complaints ?? [],
    directSales: parsed.directSales ?? [],
    meals: (parsed.meals ?? INITIAL_SEED.meals).map((m) => {
      const seedMeal = INITIAL_SEED.meals.find((sm) => sm.id === m.id);
      return {
        ...m,
        directPrice: m.directPrice ?? seedMeal?.directPrice ?? 35,
      };
    }),
    promotions: parsed.promotions ?? INITIAL_SEED.promotions,
    taxInvoices: parsed.taxInvoices ?? INITIAL_SEED.taxInvoices,
    receiptVouchers: parsed.receiptVouchers ?? INITIAL_SEED.receiptVouchers,
    businessProfile: parsed.businessProfile ?? INITIAL_SEED.businessProfile,
    paymentGateway: parsed.paymentGateway ?? INITIAL_SEED.paymentGateway,
    themeSettings: parsed.themeSettings ?? INITIAL_SEED.themeSettings,
    subscriptions: (parsed.subscriptions ?? INITIAL_SEED.subscriptions).map((sub) => ({
      ...sub,
      totalAmount: sub.totalAmount ?? 0,
      paidAmount: sub.paidAmount ?? (sub.totalAmount ?? 0),
      paymentStatus: sub.paymentStatus ?? "paid",
    })),
    restaurantWhatsapp: parsed.restaurantWhatsapp ?? INITIAL_SEED.restaurantWhatsapp,
  };
}

function safeLocalStorageSet(data: AppDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // If localStorage quota is exceeded (e.g. large base64 images), store a lightweight copy without imageUrl
    try {
      const compact: AppDatabase = {
        ...data,
        customers: data.customers.map((c) => ({ ...c, imageUrl: undefined })),
        meals: data.meals.map((m) => ({ ...m, imageUrl: undefined })),
        packages: data.packages.map((p) => ({ ...p, imageUrl: undefined })),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // ignore if storage is completely unavailable
    }
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(INITIAL_SEED);
  const [hydrated, setHydrated] = useState(false);
  const [activeStaffId, setActiveStaffIdState] = useState<string>(INITIAL_SEED.staff[0].id);
  const [staffAuthenticated, setStaffAuthenticated] = useState<boolean>(false);
  const dbRef = useRef<AppDatabase>(INITIAL_SEED);
  const lastUpdatedRef = useRef<string>(INITIAL_SEED.lastUpdatedAt);
  const pendingSavesRef = useRef<number>(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const applyExternalDb = useCallback((incoming: AppDatabase) => {
    const norm = normalizeDb(incoming);
    dbRef.current = norm;
    lastUpdatedRef.current = norm.lastUpdatedAt;
    setDb(norm);
    safeLocalStorageSet(norm);
    void idbSaveAppState(norm);
  }, []);

  // Load initial state from IndexedDB + localStorage + shared server database (/api/db)
  useEffect(() => {
    let active = true;

    const loadAll = async () => {
      let bestLocal: AppDatabase | null = null;

      try {
        const savedStaff = localStorage.getItem(STAFF_SESSION_KEY);
        if (savedStaff) setActiveStaffIdState(savedStaff);
        const savedAuth = sessionStorage.getItem(STAFF_AUTH_KEY);
        if (savedAuth === "true") setStaffAuthenticated(true);

        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as AppDatabase;
          if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.meals)) {
            bestLocal = normalizeDb(parsed);
          }
        }
      } catch {
        // ignore localStorage read errors
      }

      const idbData = await idbLoadAppState();
      if (idbData && Array.isArray(idbData.customers) && Array.isArray(idbData.meals)) {
        const normIdb = normalizeDb(idbData);
        if (!bestLocal || normIdb.lastUpdatedAt > bestLocal.lastUpdatedAt) {
          bestLocal = normIdb;
        }
      }

      if (active && bestLocal) {
        dbRef.current = bestLocal;
        lastUpdatedRef.current = bestLocal.lastUpdatedAt;
        setDb(bestLocal);
      }

      try {
        const res = await fetch("/api/db", { cache: "no-store" });
        const serverData = res.ok ? ((await res.json()) as AppDatabase | null) : null;
        if (active && serverData && Array.isArray(serverData.customers)) {
          if (pendingSavesRef.current > 0) return;
          const serverIsSeed = serverData.lastUpdatedAt === SEED_LAST_UPDATED_AT;
          const localIsNewer =
            Boolean(bestLocal) &&
            (serverIsSeed ||
              (serverData.lastUpdatedAt &&
                lastUpdatedRef.current > serverData.lastUpdatedAt));

          if (localIsNewer && bestLocal) {
            // Local cache/IndexedDB has newer user data (e.g. serverless cold start returned seed) — push local up
            fetch("/api/db", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              keepalive: true,
              body: JSON.stringify({
                ...dbRef.current,
                clientBaseUpdatedAt: serverData.lastUpdatedAt,
              }),
            }).catch(() => {});
          } else {
            applyExternalDb(serverData);
          }
        }
      } catch {
        // Offline/fallback already handled by IndexedDB/localStorage
      } finally {
        if (active) setHydrated(true);
      }
    };

    void loadAll();

    return () => {
      active = false;
    };
  }, [applyExternalDb]);

  // Multi-device & multi-tab realtime sync (/api/db polling + Supabase Realtime + BroadcastChannel)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === "DB_SYNC" && event.data?.payload) {
          if (pendingSavesRef.current > 0) return;
          applyExternalDb(event.data.payload as AppDatabase);
        }
      };
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue && pendingSavesRef.current === 0) {
        try {
          applyExternalDb(JSON.parse(e.newValue) as AppDatabase);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", handleStorage);

    const syncFromServer = () => {
      if (document.visibilityState !== "visible" || pendingSavesRef.current > 0) return;
      fetch("/api/db", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((serverData: AppDatabase | null) => {
          if (!serverData || !Array.isArray(serverData.customers)) return;
          if (pendingSavesRef.current > 0) return;
          if (
            serverData.lastUpdatedAt === SEED_LAST_UPDATED_AT &&
            lastUpdatedRef.current > SEED_LAST_UPDATED_AT
          ) {
            // Server cold-started with empty seed while browser has real data — restore server from browser
            fetch("/api/db", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              keepalive: true,
              body: JSON.stringify({
                ...dbRef.current,
                clientBaseUpdatedAt: serverData.lastUpdatedAt,
              }),
            }).catch(() => {});
            return;
          }
          if (serverData.lastUpdatedAt && serverData.lastUpdatedAt > lastUpdatedRef.current) {
            applyExternalDb(serverData);
          }
        })
        .catch(() => {});
    };

    // Poll shared server DB every 3s for cross-device sync and on tab focus
    const pollId = window.setInterval(syncFromServer, 3000);
    window.addEventListener("focus", syncFromServer);

    // Optional Supabase Realtime instant push subscription
    let supaChannel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;
    if (isSupabaseConfigured && supabase) {
      supaChannel = supabase
        .channel("rajeem_app_state_realtime")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "app_state", filter: "id=eq.main" },
          (payload) => {
            const newRow = payload.new as { data?: AppDatabase } | undefined;
            if (
              pendingSavesRef.current === 0 &&
              newRow?.data &&
              newRow.data.lastUpdatedAt !== lastUpdatedRef.current
            ) {
              applyExternalDb(newRow.data);
            }
          }
        )
        .subscribe();
    }

    return () => {
      channel?.close();
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("focus", syncFromServer);
      window.clearInterval(pollId);
      if (supaChannel && supabase) {
        supabase.removeChannel(supaChannel);
      }
    };
  }, [applyExternalDb]);

  // Apply theme settings to document root
  useEffect(() => {
    if (typeof document === "undefined") return;
    const theme = db.themeSettings ?? INITIAL_SEED.themeSettings;
    document.documentElement.style.setProperty("--brand-primary", theme.primaryColor || "#059669");
    document.documentElement.setAttribute("data-theme-bg", theme.backgroundMode || "light");
    document.documentElement.setAttribute("data-theme-preset", theme.preset || "emerald");
  }, [db.themeSettings]);

  const commitDb = useCallback(
    (updater: (prev: AppDatabase) => AppDatabase) => {
      const baseUpdatedAt = dbRef.current.lastUpdatedAt;
      const next: AppDatabase = {
        ...updater(dbRef.current),
        lastUpdatedAt: new Date().toISOString(),
      };

      dbRef.current = next;
      lastUpdatedRef.current = next.lastUpdatedAt;
      setDb(next);

      safeLocalStorageSet(next);
      void idbSaveAppState(next);
      try {
        if (typeof BroadcastChannel !== "undefined") {
          const channel = new BroadcastChannel(CHANNEL_NAME);
          channel.postMessage({ type: "DB_SYNC", payload: next });
          channel.close();
        }
      } catch {
        // ignore BroadcastChannel errors
      }

      pendingSavesRef.current += 1;
      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          const res = await fetch("/api/db", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            keepalive: true,
            body: JSON.stringify({ ...next, clientBaseUpdatedAt: baseUpdatedAt }),
          });
          if (!res.ok) {
            console.error("[StoreProvider] Failed to persist DB:", res.status);
            return;
          }
          const result = (await res.json()) as {
            ok?: boolean;
            lastUpdatedAt?: string;
            db?: AppDatabase;
          };
          if (result?.ok && result.db && pendingSavesRef.current === 1) {
            applyExternalDb(result.db);
          }
        })
        .catch((err) => {
          console.error("[StoreProvider] Network error persisting DB:", err);
        })
        .finally(() => {
          pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
        });
    },
    [applyExternalDb]
  );

  const activeStaff = useMemo(() => {
    return db.staff.find((s) => s.id === activeStaffId && s.isActive) ?? db.staff[0];
  }, [db.staff, activeStaffId]);

  const permissions = useMemo(() => {
    return ROLE_PERMISSIONS[activeStaff.role] ?? ROLE_PERMISSIONS.admin;
  }, [activeStaff.role]);

  const setActiveStaffId = useCallback((staffId: string) => {
    setActiveStaffIdState(staffId);
    try {
      localStorage.setItem(STAFF_SESSION_KEY, staffId);
    } catch {
      // ignore
    }
  }, []);

  const loginStaffByPin = useCallback(
    (pinCode: string): ActionResult<StaffUser> => {
      const trimmed = pinCode.trim();
      if (!trimmed) return { ok: false, error: "يرجى إدخال رمز الدخول." };

      // Ensure admin PIN 1111 always grants full admin access
      let found =
        trimmed === "1111"
          ? db.staff.find((s) => s.isActive && s.role === "admin" && s.pinCode === "1111") ??
            db.staff.find((s) => s.isActive && s.role === "admin") ??
            INITIAL_SEED.staff[0]
          : db.staff.find((s) => s.isActive && s.pinCode === trimmed);

      if (!found) {
        return { ok: false, error: "رمز الدخول غير صحيح أو الحساب معطل." };
      }

      if (trimmed === "1111" && found.role !== "admin") {
        found = { ...found, role: "admin", isActive: true, pinCode: "1111" };
      }

      setActiveStaffIdState(found.id);
      setStaffAuthenticated(true);
      try {
        localStorage.setItem(STAFF_SESSION_KEY, found.id);
        sessionStorage.setItem(STAFF_AUTH_KEY, "true");
      } catch {
        // ignore
      }
      return { ok: true, data: found };
    },
    [db.staff]
  );

  const logoutStaff = useCallback(() => {
    setStaffAuthenticated(false);
    try {
      sessionStorage.removeItem(STAFF_AUTH_KEY);
    } catch {
      // ignore
    }
  }, []);

  // --- Categories ---
  const addCategory = useCallback(
    (name: string): ActionResult<Category> => {
      const trimmed = name.trim();
      if (!trimmed) return { ok: false, error: "يرجى إدخال اسم التصنيف." };
      if (db.categories.some((c) => c.name === trimmed)) {
        return { ok: false, error: "هذا التصنيف موجود بالفعل." };
      }
      const newCat: Category = {
        id: makeId("cat"),
        name: trimmed,
        sortOrder: db.categories.length + 1,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitDb((prev) => ({ ...prev, categories: [...prev.categories, newCat] }));
      return { ok: true, data: newCat };
    },
    [db.categories, commitDb]
  );

  const updateCategory = useCallback(
    (id: string, updates: Partial<Pick<Category, "name" | "isActive" | "sortOrder">>): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        categories: prev.categories.map((c) => (c.id === id ? { ...c, ...updates } : c)),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const deleteCategory = useCallback(
    (id: string): ActionResult => {
      const hasMeals = db.meals.some((m) => m.categoryId === id);
      if (hasMeals) {
        return { ok: false, error: "لا يمكن حذف تصنيف يحتوي على وجبات. احذف الوجبات أو انقلها أولاً." };
      }
      commitDb((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      }));
      return { ok: true };
    },
    [db.meals, commitDb]
  );

  // --- Meals ---
  const addMeal = useCallback(
    (input: { categoryId: string; name: string; defaultWeightGrams: number; directPrice: number; description?: string; imageUrl?: string }): ActionResult<Meal> => {
      const name = input.name.trim();
      if (!name) return { ok: false, error: "يرجى إدخال اسم الوجبة." };
      if (!input.categoryId) return { ok: false, error: "يرجى اختيار التصنيف." };
      if (input.defaultWeightGrams <= 0) return { ok: false, error: "يجب أن يكون الوزن بالجرام أكبر من صفر." };
      if (input.directPrice < 0) return { ok: false, error: "سعر البيع المباشر لا يمكن أن يكون سالباً." };

      const newMeal: Meal = {
        id: makeId("meal"),
        categoryId: input.categoryId,
        name,
        defaultWeightGrams: input.defaultWeightGrams,
        directPrice: input.directPrice,
        description: input.description?.trim(),
        imageUrl: input.imageUrl?.trim() || undefined,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitDb((prev) => ({ ...prev, meals: [...prev.meals, newMeal] }));
      return { ok: true, data: newMeal };
    },
    [commitDb]
  );

  const updateMeal = useCallback(
    (
      id: string,
      updates: Partial<Pick<Meal, "categoryId" | "name" | "defaultWeightGrams" | "directPrice" | "description" | "imageUrl" | "isActive">>
    ): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        meals: prev.meals.map((m) => (m.id === id ? { ...m, ...updates } : m)),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const updateCustomerImage = useCallback(
    (customerId: string, imageUrl?: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId ? { ...c, imageUrl: imageUrl?.trim() || undefined } : c
        ),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const deleteMeal = useCallback(
    (id: string): ActionResult => {
      const usedInQuota = db.quotas.some((q) => q.mealId === id);
      if (usedInQuota) {
        return { ok: false, error: "هذه الوجبة مرتبطة باشتراكات حالية أو سابقة؛ يمكنك إخفاؤها (تعطيلها) بدلاً من حذفها." };
      }
      commitDb((prev) => ({
        ...prev,
        meals: prev.meals.filter((m) => m.id !== id),
      }));
      return { ok: true };
    },
    [db.quotas, commitDb]
  );

  // --- Subscriptions & Quotas ---
  const createSubscription = useCallback(
    (input: CreateSubscriptionInput): ActionResult<Subscription> => {
      const activeQuotas = input.quotas.filter((q) => q.allowedCount > 0);
      if (activeQuotas.length === 0) {
        return { ok: false, error: "يرجى تحديد عدد وجبات مسموح لنوع واحد على الأقل." };
      }
      if (input.durationDays <= 0) {
        return { ok: false, error: "عدد أيام الاشتراك يجب أن يكون أكبر من صفر." };
      }

      let targetCustomerId = input.customerId;
      let customerToAdd: Customer | null = null;

      if (!targetCustomerId) {
        if (!input.newCustomer?.fullName.trim()) {
          return { ok: false, error: "يرجى إدخال اسم العميل." };
        }
        if (!input.newCustomer.nationalId.trim() && !input.newCustomer.phone.trim()) {
          return { ok: false, error: "يرجى إدخال رقم الهوية الوطنية أو رقم الجوال." };
        }
        const nid = input.newCustomer.nationalId.trim();
        const phone = input.newCustomer.phone.trim();
        if (nid && db.customers.some((c) => c.nationalId === nid)) {
          return { ok: false, error: "يوجد عميل مسجل بنفس رقم الهوية الوطنية." };
        }
        if (phone && db.customers.some((c) => c.phone === phone)) {
          return { ok: false, error: "يوجد عميل مسجل بنفس رقم الجوال." };
        }
        customerToAdd = {
          id: makeId("cust"),
          fullName: input.newCustomer.fullName.trim(),
          nationalId: nid,
          phone,
          notes: input.newCustomer.notes?.trim(),
          imageUrl: input.newCustomer.imageUrl?.trim() || undefined,
          createdAt: new Date().toISOString(),
        };
        targetCustomerId = customerToAdd.id;
      }

      const existingActive = db.subscriptions.find(
        (s) => s.customerId === targetCustomerId && s.status === "active"
      );
      const shouldExtend = Boolean(existingActive && input.extendExisting !== false);
      const remainingDays = shouldExtend && existingActive
        ? calcRemainingDays(existingActive.endDate, input.startDate)
        : 0;
      const effectiveDurationDays = remainingDays + input.durationDays;
      const effectiveEndDate =
        shouldExtend && existingActive && remainingDays > 0
          ? addDaysToIsoDate(existingActive.endDate, input.durationDays)
          : input.endDate;

      const rawTotal = Math.max(0, Number(input.totalAmount ?? 0));

      let discountAmount = 0;
      let discountLabel: string | undefined;
      if (input.promotionId) {
        const promo = db.promotions.find((p) => p.id === input.promotionId);
        const todayStr = new Date().toISOString().slice(0, 10);
        if (!promo || !promo.isActive) {
          return { ok: false, error: "العرض الترويجي المختار غير مفعل." };
        }
        if (todayStr < promo.startDate || todayStr > promo.endDate) {
          return {
            ok: false,
            error: `انتهت أو لم تبدأ فترة العرض "${promo.title}" (${promo.startDate} إلى ${promo.endDate}). لا يمكن احتساب الخصم خارج فترة العرض.`,
          };
        }
        discountAmount = Number(((rawTotal * promo.discountPercent) / 100).toFixed(2));
        discountLabel = `${promo.title} (${promo.discountPercent}%)`;
      }

      const totalAmount = Math.max(0, Number((rawTotal - discountAmount).toFixed(2)));
      const paidAmount = Math.min(totalAmount, Math.max(0, Number(input.paidAmount ?? totalAmount)));
      const paymentStatus: PaymentStatus =
        paidAmount >= totalAmount ? "paid" : paidAmount > 0 ? "partial" : "unpaid";
      const nowIso = new Date().toISOString();
      const newSubId = makeId("sub");

      const oldQuotas =
        shouldExtend && existingActive
          ? db.quotas.filter((q) => q.subscriptionId === existingActive.id)
          : [];
      const newQuotas = mergeCarriedOverQuotas(activeQuotas, oldQuotas, newSubId);
      const totalMeals = newQuotas.reduce((acc, q) => acc + q.allowedCount, 0);

      const newSub: Subscription = {
        id: newSubId,
        customerId: targetCustomerId,
        packageName: input.packageName.trim() || "اشتراك مخصص",
        totalMeals,
        durationDays: effectiveDurationDays,
        startDate: input.startDate,
        endDate: effectiveEndDate,
        status: "active",
        totalAmount,
        paidAmount,
        paymentStatus,
        discountAmount: discountAmount > 0 ? discountAmount : undefined,
        discountLabel,
        createdBy: `${activeStaff.fullName} (${activeStaff.role === "admin" ? "مدير" : "موظف"})`,
        createdAt: nowIso,
      };

      const targetCustomerObj =
        customerToAdd ?? db.customers.find((c) => c.id === targetCustomerId);
      const vat = calculateVatBreakdown(totalAmount);
      const invNum = `INV-${1001 + db.taxInvoices.length}`;
      const newInvoice: TaxInvoice | null =
        totalAmount > 0
          ? {
              id: makeId("inv"),
              invoiceNumber: invNum,
              subscriptionId: newSub.id,
              customerId: targetCustomerId,
              customerName: targetCustomerObj?.fullName ?? "عميل",
              customerPhone: targetCustomerObj?.phone ?? "",
              packageName: newSub.packageName,
              subtotal: vat.subtotal,
              vatAmount: vat.vatAmount,
              totalAmount: vat.totalWithVat,
              discountAmount: discountAmount > 0 ? discountAmount : undefined,
              discountLabel,
              paidAmount,
              remainingAmount: Math.max(0, Number((vat.totalWithVat - paidAmount).toFixed(2))),
              paymentStatus,
              sellerName: db.businessProfile.sellerName,
              vatNumber: db.businessProfile.vatNumber,
              zatcaQrBase64: buildZatcaQrTlvBase64({
                sellerName: db.businessProfile.sellerName,
                vatNumber: db.businessProfile.vatNumber,
                timestampIso: nowIso,
                totalWithVat: vat.totalWithVat,
                vatAmount: vat.vatAmount,
              }),
              issuedAt: nowIso,
              issuedBy: activeStaff.fullName,
            }
          : null;

      const newVoucher: ReceiptVoucher | null =
        paidAmount > 0
          ? {
              id: makeId("rv"),
              voucherNumber: `RV-${1001 + db.receiptVouchers.length}`,
              invoiceId: newInvoice?.id,
              subscriptionId: newSub.id,
              customerId: targetCustomerId,
              customerName: targetCustomerObj?.fullName ?? "عميل",
              amount: paidAmount,
              paymentMethod: input.paymentMethod ?? "cash",
              notes:
                paymentStatus === "paid"
                  ? `سداد كامل قيمة اشتراك ${newSub.packageName}`
                  : `سداد جزئي من قيمة اشتراك ${newSub.packageName}`,
              issuedAt: nowIso,
              receivedBy: activeStaff.fullName,
            }
          : null;

      commitDb((prev) => ({
        ...prev,
        customers: customerToAdd ? [customerToAdd, ...prev.customers] : prev.customers,
        subscriptions: [
          newSub,
          ...prev.subscriptions.map((s) =>
            s.customerId === targetCustomerId && s.status === "active"
              ? { ...s, status: "expired" as const }
              : s
          ),
        ],
        quotas: [...prev.quotas, ...newQuotas],
        taxInvoices: newInvoice ? [newInvoice, ...prev.taxInvoices] : prev.taxInvoices,
        receiptVouchers: newVoucher ? [newVoucher, ...prev.receiptVouchers] : prev.receiptVouchers,
      }));

      return { ok: true, data: newSub };
    },
    [db.customers, db.subscriptions, db.quotas, db.promotions, db.taxInvoices.length, db.receiptVouchers.length, db.businessProfile, activeStaff, commitDb]
  );

  const requestSubscriptionRenewal = useCallback(
    (
      customerId: string,
      packageId: string,
      onlinePayment?: { ref?: string; method?: string; paidAmount?: number }
    ): ActionResult<RenewalRequest> => {
      const existingPending = db.renewalRequests.find(
        (r) => r.customerId === customerId && r.status === "pending"
      );
      if (existingPending) {
        return {
          ok: false,
          error: `لديك طلب تجديد قيد المراجعة بالفعل (${existingPending.packageName}). يرجى انتظار تأكيد السداد من الموظف.`,
        };
      }

      const pkg = db.packages.find((p) => p.id === packageId && p.isActive);
      if (!pkg) return { ok: false, error: "الباقة المختارة غير متاحة حالياً." };

      const req: RenewalRequest = {
        id: makeId("ren"),
        customerId,
        packageId: pkg.id,
        packageName: pkg.name,
        price: pkg.price,
        durationDays: pkg.durationDays,
        onlinePaymentRef: onlinePayment?.ref,
        onlinePaymentMethod: onlinePayment?.method,
        onlinePaidAmount: onlinePayment?.paidAmount,
        status: "pending",
        requestedAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        renewalRequests: [req, ...prev.renewalRequests],
      }));

      return { ok: true, data: req };
    },
    [db.subscriptions, db.renewalRequests, db.packages, commitDb]
  );

  const submitCustomerRegistration = useCallback(
    (input: {
      fullName: string;
      nationalId: string;
      phone: string;
      notes?: string;
      packageId: string;
      onlinePaymentRef?: string;
      onlinePaymentMethod?: string;
      onlinePaidAmount?: number;
    }): ActionResult<RenewalRequest> => {
      const fullName = input.fullName.trim();
      const nationalId = input.nationalId.trim();
      const phone = input.phone.trim();

      if (!fullName) return { ok: false, error: "يرجى إدخال الاسم الكامل." };
      if (!phone && !nationalId) {
        return { ok: false, error: "يرجى إدخال رقم الجوال أو رقم الهوية الوطنية." };
      }
      if (phone && db.customers.some((c) => c.phone === phone)) {
        return {
          ok: false,
          error: "رقم الجوال مسجل مسبقاً. يرجى تسجيل الدخول كمشترك حالي.",
        };
      }
      if (nationalId && db.customers.some((c) => c.nationalId === nationalId)) {
        return {
          ok: false,
          error: "رقم الهوية مسجل مسبقاً. يرجى تسجيل الدخول كمشترك حالي.",
        };
      }
      const pendingDup = db.renewalRequests.find(
        (r) =>
          r.status === "pending" &&
          r.isNewCustomer &&
          ((phone && r.newCustomerData?.phone === phone) ||
            (nationalId && r.newCustomerData?.nationalId === nationalId))
      );
      if (pendingDup) {
        return {
          ok: false,
          error: "يوجد طلب تسجيل قيد المراجعة بالفعل بنفس البيانات. يرجى انتظار موافقة المطعم.",
        };
      }

      const pkg = db.packages.find((p) => p.id === input.packageId && p.isActive);
      if (!pkg) return { ok: false, error: "يرجى اختيار باقة اشتراك متاحة." };

      const tempCustomerId = makeId("cust");
      const req: RenewalRequest = {
        id: makeId("ren"),
        customerId: tempCustomerId,
        packageId: pkg.id,
        packageName: pkg.name,
        price: pkg.price,
        durationDays: pkg.durationDays,
        isNewCustomer: true,
        newCustomerData: {
          fullName,
          nationalId,
          phone,
          notes: input.notes?.trim(),
        },
        onlinePaymentRef: input.onlinePaymentRef,
        onlinePaymentMethod: input.onlinePaymentMethod,
        onlinePaidAmount: input.onlinePaidAmount,
        status: "pending",
        requestedAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        renewalRequests: [req, ...prev.renewalRequests],
      }));

      return { ok: true, data: req };
    },
    [db.customers, db.renewalRequests, db.packages, commitDb]
  );

  const approveRenewalRequest = useCallback(
    (
      requestId: string,
      payment: { paidAmount: number; paymentMethod: PaymentMethod }
    ): ActionResult<Subscription> => {
      const req = db.renewalRequests.find((r) => r.id === requestId && r.status === "pending");
      if (!req) return { ok: false, error: "طلب التجديد/التسجيل غير موجود أو تمت معالجته." };

      const pkg = db.packages.find((p) => p.id === req.packageId);
      if (!pkg) return { ok: false, error: "الباقة المرتبطة بالطلب غير موجودة." };

      let customer = db.customers.find((c) => c.id === req.customerId);
      let newCustomerToInsert: Customer | null = null;
      if (!customer && req.isNewCustomer && req.newCustomerData) {
        newCustomerToInsert = {
          id: req.customerId,
          fullName: req.newCustomerData.fullName,
          nationalId: req.newCustomerData.nationalId,
          phone: req.newCustomerData.phone,
          notes: req.newCustomerData.notes,
          createdAt: new Date().toISOString(),
        };
        customer = newCustomerToInsert;
      }

      const totalAmount = Math.max(0, pkg.price);
      const paidAmount = Math.min(totalAmount, Math.max(0, Number(payment.paidAmount)));
      const paymentStatus: PaymentStatus =
        paidAmount >= totalAmount ? "paid" : paidAmount > 0 ? "partial" : "unpaid";

      const today = new Date();
      const startDate = today.toISOString().slice(0, 10);
      const existingActive = db.subscriptions.find(
        (s) => s.customerId === req.customerId && s.status === "active"
      );
      const remainingDays = existingActive ? calcRemainingDays(existingActive.endDate, startDate) : 0;
      const effectiveDurationDays = remainingDays + pkg.durationDays;
      const endDate =
        existingActive && remainingDays > 0
          ? addDaysToIsoDate(existingActive.endDate, pkg.durationDays)
          : addDaysToIsoDate(startDate, pkg.durationDays);
      const nowIso = new Date().toISOString();
      const newSubId = makeId("sub");

      const oldQuotas = existingActive
        ? db.quotas.filter((q) => q.subscriptionId === existingActive.id)
        : [];
      const newQuotas = mergeCarriedOverQuotas(pkg.defaultQuotas, oldQuotas, newSubId);
      const totalMeals = newQuotas.reduce((acc, q) => acc + q.allowedCount, 0);

      const newSub: Subscription = {
        id: newSubId,
        customerId: req.customerId,
        packageName: pkg.name,
        totalMeals,
        durationDays: effectiveDurationDays,
        startDate,
        endDate,
        status: "active",
        totalAmount,
        paidAmount,
        paymentStatus,
        createdBy: req.isNewCustomer
          ? `تسجيل ذاتي بموافقة ${activeStaff.fullName}`
          : remainingDays > 0
          ? `تجديد وتمديد (+${remainingDays} يوم متبقية) بموافقة ${activeStaff.fullName}`
          : `تجديد بموافقة ${activeStaff.fullName}`,
        createdAt: nowIso,
      };

      const vat = calculateVatBreakdown(totalAmount);
      const newInvoice: TaxInvoice = {
        id: makeId("inv"),
        invoiceNumber: `INV-${1001 + db.taxInvoices.length}`,
        subscriptionId: newSub.id,
        customerId: req.customerId,
        customerName: customer?.fullName ?? "عميل",
        customerPhone: customer?.phone ?? "",
        packageName: pkg.name,
        subtotal: vat.subtotal,
        vatAmount: vat.vatAmount,
        totalAmount: vat.totalWithVat,
        paidAmount,
        remainingAmount: Math.max(0, Number((vat.totalWithVat - paidAmount).toFixed(2))),
        paymentStatus,
        sellerName: db.businessProfile.sellerName,
        vatNumber: db.businessProfile.vatNumber,
        zatcaQrBase64: buildZatcaQrTlvBase64({
          sellerName: db.businessProfile.sellerName,
          vatNumber: db.businessProfile.vatNumber,
          timestampIso: nowIso,
          totalWithVat: vat.totalWithVat,
          vatAmount: vat.vatAmount,
        }),
        issuedAt: nowIso,
        issuedBy: activeStaff.fullName,
      };

      const newVoucher: ReceiptVoucher | null =
        paidAmount > 0
          ? {
              id: makeId("rv"),
              voucherNumber: `RV-${1001 + db.receiptVouchers.length}`,
              invoiceId: newInvoice.id,
              subscriptionId: newSub.id,
              customerId: req.customerId,
              customerName: customer?.fullName ?? "عميل",
              amount: paidAmount,
              paymentMethod: payment.paymentMethod,
              notes:
                (req.onlinePaymentRef ? `مرجع الدفع: ${req.onlinePaymentRef} — ` : "") +
                (paymentStatus === "paid"
                  ? `سداد كامل باقة ${pkg.name}`
                  : `سداد جزئي باقة ${pkg.name}`),
              issuedAt: nowIso,
              receivedBy: activeStaff.fullName,
            }
          : null;

      commitDb((prev) => ({
        ...prev,
        customers: newCustomerToInsert
          ? [newCustomerToInsert, ...prev.customers]
          : prev.customers,
        subscriptions: [
          newSub,
          ...prev.subscriptions.map((s) =>
            s.customerId === req.customerId && s.status === "active"
              ? { ...s, status: "expired" as const }
              : s
          ),
        ],
        quotas: [...prev.quotas, ...newQuotas],
        taxInvoices: [newInvoice, ...prev.taxInvoices],
        receiptVouchers: newVoucher ? [newVoucher, ...prev.receiptVouchers] : prev.receiptVouchers,
        renewalRequests: prev.renewalRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "approved",
                resolvedAt: nowIso,
                resolvedBy: activeStaff.fullName,
              }
            : r
        ),
      }));

      return { ok: true, data: newSub };
    },
    [db.renewalRequests, db.packages, db.customers, db.subscriptions, db.quotas, db.taxInvoices.length, db.receiptVouchers.length, db.businessProfile, activeStaff.fullName, commitDb]
  );

  const rejectRenewalRequest = useCallback(
    (requestId: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        renewalRequests: prev.renewalRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "rejected",
                resolvedAt: new Date().toISOString(),
                resolvedBy: activeStaff.fullName,
              }
            : r
        ),
      }));
      return { ok: true };
    },
    [activeStaff.fullName, commitDb]
  );

  const recordSubscriptionPayment = useCallback(
    (
      subscriptionId: string,
      payment: { amount: number; paymentMethod: PaymentMethod; notes?: string }
    ): ActionResult<ReceiptVoucher> => {
      const sub = db.subscriptions.find((s) => s.id === subscriptionId);
      if (!sub) return { ok: false, error: "الاشتراك غير موجود." };
      const remaining = Math.max(0, sub.totalAmount - sub.paidAmount);
      const amount = Number(payment.amount);
      if (amount <= 0) return { ok: false, error: "يجب أن يكون مبلغ السداد أكبر من صفر." };
      if (amount > remaining) {
        return { ok: false, error: `المبلغ المدخل أكبر من المبلغ المتبقي (${remaining} ر.س).` };
      }

      const customer = db.customers.find((c) => c.id === sub.customerId);
      const linkedInvoice = db.taxInvoices.find((inv) => inv.subscriptionId === sub.id);
      const newPaid = Number((sub.paidAmount + amount).toFixed(2));
      const newStatus: PaymentStatus = newPaid >= sub.totalAmount ? "paid" : "partial";
      const nowIso = new Date().toISOString();

      const voucher: ReceiptVoucher = {
        id: makeId("rv"),
        voucherNumber: `RV-${1001 + db.receiptVouchers.length}`,
        invoiceId: linkedInvoice?.id,
        subscriptionId: sub.id,
        customerId: sub.customerId,
        customerName: customer?.fullName ?? "عميل",
        amount,
        paymentMethod: payment.paymentMethod,
        notes: payment.notes?.trim() || `دفعة سداد لاشتراك ${sub.packageName}`,
        issuedAt: nowIso,
        receivedBy: activeStaff.fullName,
      };

      commitDb((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.id === sub.id ? { ...s, paidAmount: newPaid, paymentStatus: newStatus } : s
        ),
        taxInvoices: prev.taxInvoices.map((inv) =>
          inv.subscriptionId === sub.id
            ? {
                ...inv,
                paidAmount: newPaid,
                remainingAmount: Math.max(0, Number((inv.totalAmount - newPaid).toFixed(2))),
                paymentStatus: newStatus,
              }
            : inv
        ),
        receiptVouchers: [voucher, ...prev.receiptVouchers],
      }));

      return { ok: true, data: voucher };
    },
    [db.subscriptions, db.customers, db.taxInvoices, db.receiptVouchers.length, activeStaff.fullName, commitDb]
  );

  const updateBusinessProfile = useCallback(
    (profile: BusinessProfile): ActionResult => {
      if (!profile.sellerName.trim() || !profile.vatNumber.trim()) {
        return { ok: false, error: "يرجى إدخال اسم المنشأة والرقم الضريبي." };
      }
      commitDb((prev) => ({
        ...prev,
        businessProfile: {
          sellerName: profile.sellerName.trim(),
          vatNumber: profile.vatNumber.trim(),
          address: profile.address.trim(),
        },
      }));
      return { ok: true };
    },
    [commitDb]
  );

  // --- Admin Edit Customer & Subscription ---
  const updateCustomerDetails = useCallback(
    (
      customerId: string,
      updates: { fullName: string; nationalId: string; phone: string; notes?: string }
    ): ActionResult => {
      if (!updates.fullName.trim()) return { ok: false, error: "يرجى إدخال اسم العميل." };
      if (!updates.nationalId.trim() && !updates.phone.trim()) {
        return { ok: false, error: "يرجى إدخال رقم الهوية أو رقم الجوال." };
      }
      commitDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) =>
          c.id === customerId
            ? {
                ...c,
                fullName: updates.fullName.trim(),
                nationalId: updates.nationalId.trim(),
                phone: updates.phone.trim(),
                notes: updates.notes?.trim() ?? "",
              }
            : c
        ),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const updateSubscriptionDetails = useCallback(
    (
      subscriptionId: string,
      updates: {
        packageName: string;
        startDate: string;
        endDate: string;
        durationDays: number;
        status: "active" | "expired" | "paused";
        quotas: { id: string; allowedCount: number; weightGrams: number }[];
      }
    ): ActionResult => {
      const totalMeals = updates.quotas.reduce((acc, q) => acc + Math.max(0, q.allowedCount), 0);
      commitDb((prev) => ({
        ...prev,
        subscriptions: prev.subscriptions.map((s) =>
          s.id === subscriptionId
            ? {
                ...s,
                packageName: updates.packageName.trim() || s.packageName,
                startDate: updates.startDate,
                endDate: updates.endDate,
                durationDays: Math.max(1, updates.durationDays),
                status: updates.status,
                totalMeals,
              }
            : s
        ),
        quotas: prev.quotas.map((q) => {
          const match = updates.quotas.find((uq) => uq.id === q.id);
          if (!match) return q;
          return {
            ...q,
            allowedCount: Math.max(q.usedCount, match.allowedCount),
            weightGrams: Math.max(50, match.weightGrams),
          };
        }),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  // --- Promotions ---
  const addPromotion = useCallback(
    (input: {
      title: string;
      discountPercent: number;
      startDate: string;
      endDate: string;
      description?: string;
    }): ActionResult<Promotion> => {
      if (!input.title.trim()) return { ok: false, error: "يرجى إدخال اسم العرض." };
      if (input.discountPercent <= 0 || input.discountPercent > 100) {
        return { ok: false, error: "نسبة الخصم يجب أن تكون بين 1 و 100." };
      }
      if (!input.startDate || !input.endDate || input.endDate < input.startDate) {
        return { ok: false, error: "تاريخ نهاية العرض يجب أن يكون مساوياً أو بعد تاريخ البداية." };
      }
      const promo: Promotion = {
        id: makeId("promo"),
        title: input.title.trim(),
        discountPercent: input.discountPercent,
        startDate: input.startDate,
        endDate: input.endDate,
        description: input.description?.trim(),
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitDb((prev) => ({ ...prev, promotions: [promo, ...prev.promotions] }));
      return { ok: true, data: promo };
    },
    [commitDb]
  );

  const togglePromotionActive = useCallback(
    (id: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        promotions: prev.promotions.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p)),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const deletePromotion = useCallback(
    (id: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        promotions: prev.promotions.filter((p) => p.id !== id),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  // --- Meal Refund, Swap & Gift to Friend ---
  const refundMealSelection = useCallback(
    (subscriptionId: string, mealId: string): ActionResult => {
      const quota = db.quotas.find((q) => q.subscriptionId === subscriptionId && q.mealId === mealId);
      const meal = db.meals.find((m) => m.id === mealId);
      if (!quota || quota.usedCount <= 0) {
        return { ok: false, error: "لا توجد وجبات مستهلكة من هذا النوع لاسترجاعها." };
      }
      const selectionLog: MealSelection = {
        id: makeId("sel"),
        subscriptionId,
        mealId,
        quantity: 1,
        selectedAt: new Date().toISOString(),
        recordedBy: `استرجاع (${activeStaff.fullName})`,
        notes: `استرجاع وجبة ${meal?.name ?? ""} (لم يستلمها العميل)`,
      };
      commitDb((prev) => ({
        ...prev,
        quotas: prev.quotas.map((q) =>
          q.id === quota.id ? { ...q, usedCount: Math.max(0, q.usedCount - 1) } : q
        ),
        selections: [selectionLog, ...prev.selections],
      }));
      return { ok: true };
    },
    [db.quotas, db.meals, activeStaff.fullName, commitDb]
  );

  const swapMealSelection = useCallback(
    (subscriptionId: string, fromMealId: string, toMealId: string): ActionResult => {
      if (fromMealId === toMealId) {
        return { ok: false, error: "يرجى اختيار وجبة بديلة مختلفة." };
      }
      const fromQuota = db.quotas.find(
        (q) => q.subscriptionId === subscriptionId && q.mealId === fromMealId
      );
      const toQuota = db.quotas.find(
        (q) => q.subscriptionId === subscriptionId && q.mealId === toMealId
      );
      const fromMeal = db.meals.find((m) => m.id === fromMealId);
      const toMeal = db.meals.find((m) => m.id === toMealId);

      if (!fromQuota || fromQuota.usedCount <= 0) {
        return { ok: false, error: "لا توجد وجبة مصروفة من النوع المراد استبداله." };
      }
      if (!toQuota || toQuota.usedCount + 1 > toQuota.allowedCount) {
        return {
          ok: false,
          error: `الوجبة البديلة "${toMeal?.name ?? ""}" مكتملة الحد أو غير متاحة في الاشتراك.`,
        };
      }

      const swapLog: MealSelection = {
        id: makeId("sel"),
        subscriptionId,
        mealId: toMealId,
        quantity: 1,
        selectedAt: new Date().toISOString(),
        recordedBy: `استبدال (${activeStaff.fullName})`,
        notes: `استبدال "${fromMeal?.name ?? ""}" بـ "${toMeal?.name ?? ""}"`,
      };

      commitDb((prev) => ({
        ...prev,
        quotas: prev.quotas.map((q) => {
          if (q.id === fromQuota.id) return { ...q, usedCount: Math.max(0, q.usedCount - 1) };
          if (q.id === toQuota.id) return { ...q, usedCount: q.usedCount + 1 };
          return q;
        }),
        selections: [swapLog, ...prev.selections],
      }));
      return { ok: true };
    },
    [db.quotas, db.meals, activeStaff.fullName, commitDb]
  );

  const giftMealToFriend = useCallback(
    (input: {
      senderCustomerId: string;
      senderSubscriptionId: string;
      mealId: string;
      friendIdentifier: string;
    }): ActionResult => {
      const friendVal = input.friendIdentifier.trim();
      if (!friendVal) return { ok: false, error: "يرجى إدخال رقم جوال أو هوية الصديق المشترك." };

      const sender = db.customers.find((c) => c.id === input.senderCustomerId);
      const friend = db.customers.find(
        (c) =>
          c.id !== input.senderCustomerId &&
          (c.phone === friendVal || c.nationalId === friendVal)
      );
      if (!friend) {
        return { ok: false, error: "لم يتم العثور على صديق مشترك بهذا الرقم في النظام." };
      }

      const friendActiveSub = db.subscriptions.find(
        (s) => s.customerId === friend.id && s.status === "active"
      );
      if (!friendActiveSub) {
        return { ok: false, error: `الصديق (${friend.fullName}) ليس لديه اشتراك نشط حالياً.` };
      }

      const senderQuota = db.quotas.find(
        (q) => q.subscriptionId === input.senderSubscriptionId && q.mealId === input.mealId
      );
      const meal = db.meals.find((m) => m.id === input.mealId);
      const pendingCount = db.mealRequests
        .filter(
          (r) =>
            r.subscriptionId === input.senderSubscriptionId &&
            r.mealId === input.mealId &&
            r.status === "pending"
        )
        .reduce((acc, r) => acc + r.quantity, 0);

      if (!senderQuota || senderQuota.usedCount + pendingCount + 1 > senderQuota.allowedCount) {
        return { ok: false, error: "رصيدك المتاح من هذه الوجبة غير كافٍ للإهداء." };
      }

      const existingFriendQuota = db.quotas.find(
        (q) => q.subscriptionId === friendActiveSub.id && q.mealId === input.mealId
      );

      const senderLog: MealSelection = {
        id: makeId("sel"),
        subscriptionId: input.senderSubscriptionId,
        mealId: input.mealId,
        quantity: 1,
        selectedAt: new Date().toISOString(),
        recordedBy: `إهداء لصديق (${friend.fullName})`,
        notes: `تم إهداء وجبة ${meal?.name ?? ""} إلى ${friend.fullName}`,
      };

      const recipientLog: MealSelection = {
        id: makeId("sel"),
        subscriptionId: friendActiveSub.id,
        mealId: input.mealId,
        quantity: 1,
        selectedAt: new Date().toISOString(),
        recordedBy: `هدية من (${sender?.fullName ?? "مشترك"})`,
        notes: `هدية وجبة ${meal?.name ?? ""} من ${sender?.fullName ?? "صديق مشترك"}`,
      };

      commitDb((prev) => ({
        ...prev,
        quotas: existingFriendQuota
          ? prev.quotas.map((q) => {
              if (q.id === senderQuota.id) return { ...q, usedCount: q.usedCount + 1 };
              if (q.id === existingFriendQuota.id)
                return { ...q, allowedCount: q.allowedCount + 1 };
              return q;
            })
          : [
              ...prev.quotas.map((q) =>
                q.id === senderQuota.id ? { ...q, usedCount: q.usedCount + 1 } : q
              ),
              {
                id: makeId("q"),
                subscriptionId: friendActiveSub.id,
                mealId: input.mealId,
                allowedCount: 1,
                usedCount: 0,
                weightGrams: senderQuota.weightGrams,
              },
            ],
        subscriptions: prev.subscriptions.map((s) =>
          s.id === friendActiveSub.id ? { ...s, totalMeals: s.totalMeals + 1 } : s
        ),
        selections: [senderLog, recipientLog, ...prev.selections],
      }));

      return { ok: true };
    },
    [db.customers, db.subscriptions, db.quotas, db.meals, db.mealRequests, commitDb]
  );

  const recordMealSelection = useCallback(
    (subscriptionId: string, mealId: string, quantity = 1, recordedBy?: string): ActionResult => {
      const sub = db.subscriptions.find((s) => s.id === subscriptionId);
      if (!sub || sub.status !== "active") {
        return { ok: false, error: "الاشتراك غير نشط حالياً." };
      }

      const quota = db.quotas.find((q) => q.subscriptionId === subscriptionId && q.mealId === mealId);
      const meal = db.meals.find((m) => m.id === mealId);
      const mealName = meal?.name ?? "هذه الوجبة";

      if (!quota) {
        return { ok: false, error: `وجبة "${mealName}" غير مشمولة في هذا الاشتراك.` };
      }

      if (quota.usedCount + quantity > quota.allowedCount) {
        return {
          ok: false,
          error: `تم الوصول للحد المسموح لوجبة "${mealName}" (${quota.usedCount} من ${quota.allowedCount}). لا يمكن إضافة وجبة إضافية من هذا النوع.`,
        };
      }

      const selection: MealSelection = {
        id: makeId("sel"),
        subscriptionId,
        mealId,
        quantity,
        selectedAt: new Date().toISOString(),
        recordedBy: recordedBy ?? activeStaff.fullName,
      };

      commitDb((prev) => ({
        ...prev,
        quotas: prev.quotas.map((q) =>
          q.id === quota.id ? { ...q, usedCount: q.usedCount + quantity } : q
        ),
        selections: [selection, ...prev.selections],
      }));

      return { ok: true };
    },
    [db.subscriptions, db.quotas, db.meals, activeStaff.fullName, commitDb]
  );

  // --- Meal Requests (Customer requests -> Staff approves before deducting) ---
  const requestMealSelection = useCallback(
    (subscriptionId: string, customerId: string, mealId: string, quantity = 1): ActionResult<MealRequest> => {
      const sub = db.subscriptions.find((s) => s.id === subscriptionId && s.customerId === customerId);
      if (!sub || sub.status !== "active") {
        return { ok: false, error: "الاشتراك غير نشط حالياً." };
      }

      const quota = db.quotas.find((q) => q.subscriptionId === subscriptionId && q.mealId === mealId);
      const meal = db.meals.find((m) => m.id === mealId);
      const mealName = meal?.name ?? "هذه الوجبة";

      if (!quota) {
        return { ok: false, error: `وجبة "${mealName}" غير مشمولة في هذا الاشتراك.` };
      }

      const pendingCount = db.mealRequests
        .filter((r) => r.subscriptionId === subscriptionId && r.mealId === mealId && r.status === "pending")
        .reduce((acc, r) => acc + r.quantity, 0);

      if (quota.usedCount + pendingCount + quantity > quota.allowedCount) {
        return {
          ok: false,
          error: `تم الوصول للحد المسموح لوجبة "${mealName}" (المستهلك: ${quota.usedCount}، قيد الانتظار: ${pendingCount}، المسموح: ${quota.allowedCount}).`,
        };
      }

      const req: MealRequest = {
        id: makeId("req"),
        subscriptionId,
        customerId,
        mealId,
        quantity,
        status: "pending",
        requestedAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        mealRequests: [req, ...prev.mealRequests],
      }));

      return { ok: true, data: req };
    },
    [db.subscriptions, db.quotas, db.meals, db.mealRequests, commitDb]
  );

  const approveMealRequest = useCallback(
    (requestId: string): ActionResult => {
      const req = db.mealRequests.find((r) => r.id === requestId && r.status === "pending");
      if (!req) return { ok: false, error: "الطلب غير موجود أو تمت معالجته بالفعل." };

      const quota = db.quotas.find(
        (q) => q.subscriptionId === req.subscriptionId && q.mealId === req.mealId
      );
      const meal = db.meals.find((m) => m.id === req.mealId);
      const mealName = meal?.name ?? "الوجبة";

      if (!quota || quota.usedCount + req.quantity > quota.allowedCount) {
        return {
          ok: false,
          error: `تعذرت الموافقة: تم استهلاك الحد المسموح لوجبة "${mealName}".`,
        };
      }

      const selection: MealSelection = {
        id: makeId("sel"),
        subscriptionId: req.subscriptionId,
        mealId: req.mealId,
        quantity: req.quantity,
        selectedAt: new Date().toISOString(),
        recordedBy: `موافقة ${activeStaff.fullName}`,
      };

      commitDb((prev) => ({
        ...prev,
        quotas: prev.quotas.map((q) =>
          q.id === quota.id ? { ...q, usedCount: q.usedCount + req.quantity } : q
        ),
        selections: [selection, ...prev.selections],
        mealRequests: prev.mealRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "approved",
                resolvedAt: new Date().toISOString(),
                resolvedBy: activeStaff.fullName,
              }
            : r
        ),
      }));

      return { ok: true };
    },
    [db.mealRequests, db.quotas, db.meals, activeStaff.fullName, commitDb]
  );

  const rejectMealRequest = useCallback(
    (requestId: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        mealRequests: prev.mealRequests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "rejected",
                resolvedAt: new Date().toISOString(),
                resolvedBy: activeStaff.fullName,
              }
            : r
        ),
      }));
      return { ok: true };
    },
    [activeStaff.fullName, commitDb]
  );

  // --- Staff ---
  const addStaffUser = useCallback(
    (input: { fullName: string; email: string; role: StaffRole; pinCode: string }): ActionResult<StaffUser> => {
      if (!input.fullName.trim() || !input.email.trim()) {
        return { ok: false, error: "يرجى إدخال الاسم والبريد الإلكتروني." };
      }
      if (!input.pinCode.trim() || input.pinCode.trim().length < 4) {
        return { ok: false, error: "يرجى إدخال رمز دخول من 4 أرقام أو أكثر." };
      }
      if (db.staff.some((s) => s.email.toLowerCase() === input.email.trim().toLowerCase())) {
        return { ok: false, error: "البريد الإلكتروني مسجل لموظف آخر." };
      }
      if (db.staff.some((s) => s.pinCode === input.pinCode.trim())) {
        return { ok: false, error: "رمز الدخول مستخدم لموظف آخر؛ اختر رمزاً مختلفاً." };
      }
      const newStaff: StaffUser = {
        id: makeId("staff"),
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        role: input.role,
        pinCode: input.pinCode.trim(),
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitDb((prev) => ({ ...prev, staff: [...prev.staff, newStaff] }));
      return { ok: true, data: newStaff };
    },
    [db.staff, commitDb]
  );

  const updateStaffPin = useCallback(
    (id: string, pinCode: string): ActionResult => {
      const trimmed = pinCode.trim();
      if (trimmed.length < 4) {
        return { ok: false, error: "يجب أن يتكون رمز الدخول من 4 خانات على الأقل." };
      }
      if (db.staff.some((s) => s.id !== id && s.pinCode === trimmed)) {
        return { ok: false, error: "رمز الدخول مستخدم لموظف آخر." };
      }
      commitDb((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === id ? { ...s, pinCode: trimmed } : s)),
      }));
      return { ok: true };
    },
    [db.staff, commitDb]
  );

  const updateRestaurantWhatsapp = useCallback(
    (phone: string): ActionResult => {
      const cleaned = phone.replace(/[^\d]/g, "");
      if (!cleaned) return { ok: false, error: "يرجى إدخال رقم واتساب صحيح." };
      commitDb((prev) => ({ ...prev, restaurantWhatsapp: cleaned }));
      return { ok: true };
    },
    [commitDb]
  );

  const updateStaffRole = useCallback(
    (id: string, role: StaffRole): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === id ? { ...s, role } : s)),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const toggleStaffActive = useCallback(
    (id: string): ActionResult => {
      if (id === activeStaff.id) {
        return { ok: false, error: "لا يمكنك تعطيل حسابك النشط حالياً." };
      }
      commitDb((prev) => ({
        ...prev,
        staff: prev.staff.map((s) => (s.id === id ? { ...s, isActive: !s.isActive } : s)),
      }));
      return { ok: true };
    },
    [activeStaff.id, commitDb]
  );

  // --- Packages ---
  const addPackage = useCallback(
    (input: PackageInput): ActionResult<SubscriptionPackage> => {
      const name = input.name.trim();
      const activeQuotas = input.defaultQuotas.filter((q) => q.allowedCount > 0);
      if (!name) return { ok: false, error: "يرجى إدخال اسم الباقة." };
      if (input.durationDays <= 0) return { ok: false, error: "مدة الباقة يجب أن تكون أكبر من صفر." };
      if (input.price < 0) return { ok: false, error: "السعر لا يمكن أن يكون سالباً." };
      if (activeQuotas.length === 0) {
        return { ok: false, error: "يرجى تحديد وجبة واحدة على الأقل ضمن الباقة." };
      }
      const totalMeals = activeQuotas.reduce((acc, q) => acc + q.allowedCount, 0);
      const newPkg: SubscriptionPackage = {
        id: makeId("pkg"),
        name,
        durationDays: input.durationDays,
        totalMeals,
        price: input.price,
        description: input.description?.trim() ?? "",
        imageUrl: input.imageUrl?.trim() || undefined,
        defaultQuotas: activeQuotas,
        isActive: true,
      };
      commitDb((prev) => ({ ...prev, packages: [...prev.packages, newPkg] }));
      return { ok: true, data: newPkg };
    },
    [commitDb]
  );

  const updatePackage = useCallback(
    (id: string, input: PackageInput): ActionResult => {
      const name = input.name.trim();
      const activeQuotas = input.defaultQuotas.filter((q) => q.allowedCount > 0);
      if (!name) return { ok: false, error: "يرجى إدخال اسم الباقة." };
      if (input.durationDays <= 0) return { ok: false, error: "مدة الباقة يجب أن تكون أكبر من صفر." };
      if (input.price < 0) return { ok: false, error: "السعر لا يمكن أن يكون سالباً." };
      if (activeQuotas.length === 0) {
        return { ok: false, error: "يرجى تحديد وجبة واحدة على الأقل ضمن الباقة." };
      }
      const totalMeals = activeQuotas.reduce((acc, q) => acc + q.allowedCount, 0);
      commitDb((prev) => ({
        ...prev,
        packages: prev.packages.map((p) =>
          p.id === id
            ? {
                ...p,
                name,
                durationDays: input.durationDays,
                totalMeals,
                price: input.price,
                description: input.description?.trim() ?? "",
                imageUrl: input.imageUrl?.trim() || undefined,
                defaultQuotas: activeQuotas,
              }
            : p
        ),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const togglePackageActive = useCallback(
    (id: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        packages: prev.packages.map((p) => (p.id === id ? { ...p, isActive: !p.isActive } : p)),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const deletePackage = useCallback(
    (id: string): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        packages: prev.packages.filter((p) => p.id !== id),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  // --- Complaints & Suggestions ---
  const submitComplaint = useCallback(
    (input: {
      customerId: string;
      type: ComplaintType;
      subject: string;
      message: string;
    }): ActionResult<CustomerComplaint> => {
      if (!input.subject.trim() || !input.message.trim()) {
        return { ok: false, error: "يرجى إدخال عنوان الموضوع وتفاصيل الرسالة." };
      }
      const customer = db.customers.find((c) => c.id === input.customerId);
      if (!customer) return { ok: false, error: "لم يتم العثور على حساب العميل." };

      const newComplaint: CustomerComplaint = {
        id: makeId("cmp"),
        customerId: customer.id,
        customerName: customer.fullName,
        customerPhone: customer.phone,
        type: input.type,
        subject: input.subject.trim(),
        message: input.message.trim(),
        status: "new",
        createdAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        complaints: [newComplaint, ...prev.complaints],
      }));
      return { ok: true, data: newComplaint };
    },
    [db.customers, commitDb]
  );

  const replyToComplaint = useCallback(
    (
      complaintId: string,
      updates: { status: ComplaintStatus; staffReply: string }
    ): ActionResult => {
      if (!updates.staffReply.trim()) {
        return { ok: false, error: "يرجى كتابة الرد على العميل." };
      }
      commitDb((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                status: updates.status,
                staffReply: updates.staffReply.trim(),
                repliedBy: activeStaff.fullName,
                repliedAt: new Date().toISOString(),
              }
            : c
        ),
      }));
      return { ok: true };
    },
    [activeStaff.fullName, commitDb]
  );

  const rateComplaintSolution = useCallback(
    (
      complaintId: string,
      rating: { rating: number; comment?: string }
    ): ActionResult => {
      if (rating.rating < 1 || rating.rating > 5) {
        return { ok: false, error: "يرجى اختيار تقييم من 1 إلى 5 نجوم." };
      }
      commitDb((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) =>
          c.id === complaintId
            ? {
                ...c,
                satisfactionRating: rating.rating,
                satisfactionComment: rating.comment?.trim(),
                ratedAt: new Date().toISOString(),
              }
            : c
        ),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const updatePaymentGatewaySettings = useCallback(
    (settings: PaymentGatewaySettings): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        paymentGateway: settings,
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const updateThemeSettings = useCallback(
    (theme: ThemeSettings): ActionResult => {
      commitDb((prev) => ({
        ...prev,
        themeSettings: theme,
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const createDirectSale = useCallback(
    (input: {
      saleKind: "walk_in" | "staff_free";
      customerName?: string;
      customerPhone?: string;
      staffName?: string;
      paymentMethod: PaymentMethod;
      items: { mealId: string; quantity: number }[];
    }): ActionResult<{ sale: DirectSale; invoice: TaxInvoice }> => {
      const validItems = input.items.filter((i) => i.quantity > 0);
      if (validItems.length === 0) {
        return { ok: false, error: "يرجى اختيار وجبة واحدة على الأقل." };
      }

      const detailedItems = validItems.map((it) => {
        const meal = db.meals.find((m) => m.id === it.mealId);
        const unitPrice = input.saleKind === "staff_free" ? 0 : meal?.directPrice ?? 0;
        return {
          mealId: it.mealId,
          mealName: meal?.name ?? "وجبة",
          quantity: it.quantity,
          unitPrice,
        };
      });

      const totalAmount =
        input.saleKind === "staff_free"
          ? 0
          : Number(
              detailedItems
                .reduce((acc, it) => acc + it.unitPrice * it.quantity, 0)
                .toFixed(2)
            );

      const nowIso = new Date().toISOString();
      const vat = calculateVatBreakdown(totalAmount);
      const saleId = makeId("sale");
      const displayCustomer =
        input.saleKind === "staff_free"
          ? `وجبة موظف مجانية (${input.staffName?.trim() || activeStaff.fullName})`
          : input.customerName?.trim() || "زبون مباشر";

      const invoice: TaxInvoice = {
        id: makeId("inv"),
        invoiceNumber: `INV-${1001 + db.taxInvoices.length}`,
        saleType: input.saleKind === "staff_free" ? "staff_free" : "direct",
        subscriptionId: saleId,
        customerId: saleId,
        customerName: displayCustomer,
        customerPhone: input.customerPhone?.trim() || "",
        packageName:
          input.saleKind === "staff_free"
            ? "صرف وجبة مجانية للموظفين"
            : `مبيعات مباشرة (${detailedItems.map((i) => `${i.mealName} ×${i.quantity}`).join("، ")})`,
        items: detailedItems,
        subtotal: vat.subtotal,
        vatAmount: vat.vatAmount,
        totalAmount: vat.totalWithVat,
        paidAmount: vat.totalWithVat,
        remainingAmount: 0,
        paymentStatus: "paid",
        sellerName: db.businessProfile.sellerName,
        vatNumber: db.businessProfile.vatNumber,
        zatcaQrBase64: buildZatcaQrTlvBase64({
          sellerName: db.businessProfile.sellerName,
          vatNumber: db.businessProfile.vatNumber,
          timestampIso: nowIso,
          totalWithVat: vat.totalWithVat,
          vatAmount: vat.vatAmount,
        }),
        issuedAt: nowIso,
        issuedBy: activeStaff.fullName,
      };

      const sale: DirectSale = {
        id: saleId,
        invoiceId: invoice.id,
        saleKind: input.saleKind,
        customerName: displayCustomer,
        customerPhone: input.customerPhone?.trim() || undefined,
        staffName:
          input.saleKind === "staff_free"
            ? input.staffName?.trim() || activeStaff.fullName
            : undefined,
        items: detailedItems,
        totalAmount,
        paymentMethod: input.paymentMethod,
        createdBy: activeStaff.fullName,
        createdAt: nowIso,
      };

      const voucher: ReceiptVoucher | null =
        totalAmount > 0
          ? {
              id: makeId("rv"),
              voucherNumber: `RV-${1001 + db.receiptVouchers.length}`,
              invoiceId: invoice.id,
              subscriptionId: saleId,
              customerId: saleId,
              customerName: displayCustomer,
              amount: totalAmount,
              paymentMethod: input.paymentMethod,
              notes: `مبيعات مباشرة — فاتورة #${invoice.invoiceNumber}`,
              issuedAt: nowIso,
              receivedBy: activeStaff.fullName,
            }
          : null;

      commitDb((prev) => ({
        ...prev,
        directSales: [sale, ...prev.directSales],
        taxInvoices: [invoice, ...prev.taxInvoices],
        receiptVouchers: voucher ? [voucher, ...prev.receiptVouchers] : prev.receiptVouchers,
      }));

      return { ok: true, data: { sale, invoice } };
    },
    [db.meals, db.taxInvoices.length, db.receiptVouchers.length, db.businessProfile, activeStaff.fullName, commitDb]
  );

  // Periodic automatic browser + server backup
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    let mins = 30;
    try {
      const savedMins = Number(localStorage.getItem(AUTO_BACKUP_INTERVAL_KEY));
      if (Number.isFinite(savedMins) && savedMins >= 0) mins = savedMins;
    } catch {
      // default 30 mins
    }
    if (mins <= 0) return;

    const runBackup = () => {
      if (dbRef.current.lastUpdatedAt === SEED_LAST_UPDATED_AT) return;
      void idbCreateBackupSnapshot(dbRef.current, "دوري تلقائي");
      fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", label: "auto" }),
      }).catch(() => {});
    };

    const timer = window.setInterval(runBackup, mins * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [hydrated]);

  const replaceEntireDb = useCallback(
    (newDb: AppDatabase) => {
      commitDb(() => normalizeDb(newDb));
    },
    [commitDb]
  );

  const resetDemoData = useCallback(() => {
    commitDb(() => INITIAL_SEED);
  }, [commitDb]);

  const value: StoreContextValue = {
    db,
    hydrated,
    syncMode: isSupabaseConfigured ? "supabase" : "local-realtime",
    activeStaff,
    staffAuthenticated,
    permissions,
    setActiveStaffId,
    loginStaffByPin,
    logoutStaff,
    addCategory,
    updateCategory,
    deleteCategory,
    addMeal,
    updateMeal,
    deleteMeal,
    updateCustomerImage,
    updateCustomerDetails,
    updateSubscriptionDetails,
    addPromotion,
    togglePromotionActive,
    deletePromotion,
    addPackage,
    updatePackage,
    togglePackageActive,
    deletePackage,
    createSubscription,
    requestSubscriptionRenewal,
    submitCustomerRegistration,
    approveRenewalRequest,
    rejectRenewalRequest,
    submitComplaint,
    replyToComplaint,
    rateComplaintSolution,
    updatePaymentGatewaySettings,
    updateThemeSettings,
    createDirectSale,
    recordSubscriptionPayment,
    updateBusinessProfile,
    recordMealSelection,
    refundMealSelection,
    swapMealSelection,
    giftMealToFriend,
    requestMealSelection,
    approveMealRequest,
    rejectMealRequest,
    addStaffUser,
    updateStaffRole,
    updateStaffPin,
    toggleStaffActive,
    updateRestaurantWhatsapp,
    replaceEntireDb,
    resetDemoData,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
