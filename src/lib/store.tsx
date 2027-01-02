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
  DEFAULT_PREPARATION_TYPES,
  DeliveryOrder,
  DeliveryStatus,
  DeliveryType,
  DirectSale,
  DriverSettlement,
  ExternalDriver,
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
import { buildZatcaQrTlvBase64, calculateVatBreakdown } from "./zatca";
import {
  validateDateRange,
  validateNationalId,
  validateSaudiPhone,
} from "./validation";
import { PublicCatalogPayload } from "@/types/database";

const LEGACY_STORAGE_KEYS = [
  "rajeem_wa_akthar_db_v1",
  "rajeem_active_staff_id_v1",
  "rajeem_staff_auth_v1",
];
const CHANNEL_NAME = "rajeem_realtime_sync";

function purgeLegacyBrowserCaches(): void {
  if (typeof window === "undefined") return;
  try {
    for (const k of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(k);
    }
    sessionStorage.removeItem("rajeem_staff_auth_v1");
  } catch {
    // ignore
  }
  try {
    if ("indexedDB" in window) {
      window.indexedDB.deleteDatabase("rajeem_wa_akthar_idb");
    }
  } catch {
    // ignore
  }
}

function nextSequentialNumber(prefix: "INV" | "RV", existing: string[]): string {
  let max = 1000;
  for (const num of existing) {
    const m = num.match(/(\d+)$/);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > max) max = n;
    }
  }
  return `${prefix}-${max + 1}`;
}

function buildEmptyPublicDb(catalog?: PublicCatalogPayload | null): AppDatabase {
  return {
    categories: catalog?.categories ?? INITIAL_SEED.categories,
    meals: catalog?.meals ?? INITIAL_SEED.meals,
    packages: catalog?.packages ?? INITIAL_SEED.packages,
    promotions: catalog?.promotions ?? [],
    customers: [],
    subscriptions: [],
    quotas: [],
    selections: [],
    mealRequests: [],
    renewalRequests: [],
    complaints: [],
    taxInvoices: [],
    receiptVouchers: [],
    directSales: [],
    staff: [],
    businessProfile: {
      sellerName: catalog?.businessProfile?.sellerName ?? INITIAL_SEED.businessProfile.sellerName,
      vatNumber: "",
      address: catalog?.businessProfile?.address ?? INITIAL_SEED.businessProfile.address,
    },
    paymentGateway: {
      provider: catalog?.paymentGateway?.provider ?? "moyasar",
      mode: catalog?.paymentGateway?.mode ?? "sandbox",
      publishableKey: "",
      merchantId: "",
      isEnabled: Boolean(catalog?.paymentGateway?.isEnabled ?? true),
    },
    themeSettings: catalog?.themeSettings ?? INITIAL_SEED.themeSettings,
    restaurantWhatsapp: catalog?.restaurantWhatsapp ?? INITIAL_SEED.restaurantWhatsapp,
    lastUpdatedAt: catalog?.lastUpdatedAt ?? SEED_LAST_UPDATED_AT,
    auditLogs: [],
    otpPreviews: [],
  };
}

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
  isOnline: boolean;
  syncError: string | null;
  clearSyncError: () => void;
  refreshSessionData: () => Promise<void>;
  syncMode: "supabase" | "local-realtime";
  activeStaff: StaffUser;
  staffAuthenticated: boolean;
  loggedCustomerId: string | null;
  permissions: (typeof ROLE_PERMISSIONS)[StaffRole];
  setActiveStaffId: (staffId: string) => void;
  loginStaffByPin: (pinCode: string) => Promise<ActionResult<StaffUser>>;
  logoutStaff: () => Promise<void>;
  loginCustomerWithPassword: (identifier: string, password: string) => Promise<ActionResult<{ customerId: string }>>;
  setCustomerCredentials: (input: {
    customerId?: string;
    username?: string;
    email?: string;
    currentPassword?: string;
    password?: string;
    confirmPassword?: string;
  }) => Promise<ActionResult>;
  requestCustomerOtp: (mode: "phone" | "nationalId", identifier: string) => Promise<ActionResult<string>>;
  verifyCustomerOtp: (mode: "phone" | "nationalId", identifier: string, code: string) => Promise<ActionResult<{ customerId: string }>>;
  logoutCustomer: () => Promise<void>;

  // Categories
  addCategory: (name: string) => ActionResult<Category>;
  updateCategory: (id: string, updates: Partial<Pick<Category, "name" | "isActive" | "sortOrder">>) => ActionResult;
  deleteCategory: (id: string) => ActionResult;

  // Meals
  addMeal: (input: {
    categoryId: string;
    name: string;
    defaultWeightGrams: number;
    directPrice: number;
    calories?: number;
    proteinGrams?: number;
    carbsGrams?: number;
    fatGrams?: number;
    allergens?: string[];
    preparationOptions?: string[];
    preparationOptionImages?: Record<string, string[]>;
    description?: string;
    imageUrl?: string;
  }) => ActionResult<Meal>;
  updateMeal: (
    id: string,
    updates: Partial<
      Pick<
        Meal,
        | "categoryId"
        | "name"
        | "defaultWeightGrams"
        | "directPrice"
        | "calories"
        | "proteinGrams"
        | "carbsGrams"
        | "fatGrams"
        | "allergens"
        | "preparationOptions"
        | "preparationOptionImages"
        | "description"
        | "imageUrl"
        | "isActive"
      >
    >
  ) => ActionResult;
  deleteMeal: (id: string) => ActionResult;

  // Preparation Types (أنواع / طرق التحضير)
  addPreparationType: (name: string, categoryId?: string) => ActionResult;
  updatePreparationType: (oldName: string, newName: string) => ActionResult;
  deletePreparationType: (name: string) => ActionResult;
  togglePreparationTypeActive: (name: string) => void;
  setPreparationTypeCategory: (prepName: string, categoryId: string) => void;
  addPreparationImage: (prepName: string, imageUrl: string) => void;
  replacePreparationImage: (prepName: string, index: number, imageUrl: string) => void;
  removePreparationImage: (prepName: string, index: number) => void;

  // Customers & Subscriptions Edit (Admin)
  updateCustomerImage: (customerId: string, imageUrl?: string) => ActionResult;
  updateCustomerDetails: (
    customerId: string,
    updates: { fullName: string; nationalId: string; phone: string; notes?: string }
  ) => ActionResult;
  deleteCustomer: (customerId: string) => ActionResult;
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
    couponCode?: string;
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
    onlinePayment?: { ref?: string; method?: string; paidAmount?: number },
    couponCode?: string
  ) => Promise<ActionResult<RenewalRequest>>;
  submitCustomerRegistration: (input: {
    fullName: string;
    nationalId: string;
    phone: string;
    email?: string;
    username?: string;
    password?: string;
    notes?: string;
    packageId: string;
    couponCode?: string;
    onlinePaymentRef?: string;
    onlinePaymentMethod?: string;
    onlinePaidAmount?: number;
    privacyAccepted?: boolean;
    healthAccepted?: boolean;
    marketingOptIn?: boolean;
  }) => Promise<ActionResult<RenewalRequest>>;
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
  }) => Promise<ActionResult<CustomerComplaint>>;
  replyToComplaint: (
    complaintId: string,
    updates: { status: ComplaintStatus; staffReply: string }
  ) => ActionResult;
  rateComplaintSolution: (
    complaintId: string,
    rating: { rating: number; comment?: string }
  ) => Promise<ActionResult>;
  updatePaymentGatewaySettings: (settings: PaymentGatewaySettings) => ActionResult;
  updateThemeSettings: (theme: ThemeSettings) => ActionResult;
  createDirectSale: (input: {
    saleKind: "walk_in" | "staff_free";
    customerName?: string;
    customerPhone?: string;
    staffName?: string;
    paymentMethod: PaymentMethod;
    items: { mealId: string; quantity: number; option?: string }[];
    delivery?: {
      deliveryType: DeliveryType;
      deliveryAddress: string;
      internalDriverId?: string;
      vehiclePlate?: string;
      externalDriverId?: string;
      externalDriverFee?: number;
      customerDeliveryFee?: number;
      deliveryNotes?: string;
    };
  }) => ActionResult<{ sale: DirectSale; invoice: TaxInvoice; deliveryOrder?: DeliveryOrder }>;
  addExternalDriver: (input: {
    name: string;
    phone: string;
    vehicleInfo?: string;
    defaultFeePerOrder: number;
  }) => ActionResult<ExternalDriver>;
  toggleExternalDriver: (id: string) => void;
  createDeliveryOrder: (input: {
    sourceType: "direct_sale" | "subscription_meal" | "manual";
    sourceId?: string;
    customerId?: string;
    customerName: string;
    customerPhone: string;
    deliveryAddress: string;
    itemsSummary: string;
    deliveryType: DeliveryType;
    internalDriverId?: string;
    vehiclePlate?: string;
    externalDriverId?: string;
    externalDriverFee?: number;
    customerDeliveryFee?: number;
    deliveryNotes?: string;
  }) => ActionResult<DeliveryOrder>;
  updateDeliveryStatus: (
    orderId: string,
    input: { status: DeliveryStatus; deliveryNotes?: string; deliveryPhotoUrl?: string }
  ) => ActionResult<DeliveryOrder>;
  approveDeliveryReturn: (orderId: string) => ActionResult;
  rejectDeliveryReturn: (orderId: string, reason?: string) => ActionResult;
  settleExternalDriver: (input: {
    externalDriverId: string;
    orderIds: string[];
    paymentMethod: PaymentMethod;
    notes?: string;
  }) => ActionResult<DriverSettlement>;
  recordSubscriptionPayment: (
    subscriptionId: string,
    payment: { amount: number; paymentMethod: PaymentMethod; notes?: string }
  ) => ActionResult<ReceiptVoucher>;
  updateBusinessProfile: (profile: BusinessProfile) => ActionResult;
  recordMealSelection: (
    subscriptionId: string,
    mealId: string,
    quantity?: number,
    recordedBy?: string,
    delivery?: {
      deliveryType: DeliveryType;
      deliveryAddress: string;
      internalDriverId?: string;
      vehiclePlate?: string;
      externalDriverId?: string;
      externalDriverFee?: number;
      deliveryNotes?: string;
    },
    selectedOption?: string
  ) => ActionResult<{ deliveryOrder?: DeliveryOrder }>;
  refundMealSelection: (subscriptionId: string, mealId: string) => ActionResult;
  swapMealSelection: (subscriptionId: string, fromMealId: string, toMealId: string) => ActionResult;
  giftMealToFriend: (input: {
    senderCustomerId: string;
    senderSubscriptionId: string;
    mealId: string;
    friendIdentifier: string;
    delivery?: {
      deliveryType: DeliveryType;
      deliveryAddress: string;
      deliveryNotes?: string;
    };
  }) => Promise<ActionResult>;
  requestMealSelection: (subscriptionId: string, customerId: string, mealId: string, quantity?: number, selectedOption?: string) => Promise<ActionResult<MealRequest>>;
  approveMealRequest: (requestId: string) => ActionResult<TaxInvoice>;
  rejectMealRequest: (requestId: string) => ActionResult;

  // Staff & Settings
  addStaffUser: (input: { fullName: string; email: string; role: StaffRole; pinCode: string }) => ActionResult<StaffUser>;
  updateStaffUser: (id: string, updates: { fullName: string; email: string; role: StaffRole }) => ActionResult;
  deleteStaffUser: (id: string) => ActionResult;
  updateStaffRole: (id: string, role: StaffRole) => ActionResult;
  updateStaffPin: (id: string, pinCode: string) => Promise<ActionResult>;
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
  const baseStaff = parsed.staff && parsed.staff.length > 0 ? parsed.staff : [];
  return {
    ...buildEmptyPublicDb(),
    ...parsed,
    staff: baseStaff,
    mealRequests: parsed.mealRequests ?? [],
    renewalRequests: parsed.renewalRequests ?? [],
    complaints: parsed.complaints ?? [],
    directSales: parsed.directSales ?? [],
    meals: (parsed.meals ?? INITIAL_SEED.meals).map((m) => {
      const seedMeal = INITIAL_SEED.meals.find((sm) => sm.id === m.id);
      return {
        ...m,
        directPrice: m.directPrice ?? seedMeal?.directPrice ?? 35,
        calories: m.calories ?? seedMeal?.calories,
        proteinGrams: m.proteinGrams ?? seedMeal?.proteinGrams,
        carbsGrams: m.carbsGrams ?? seedMeal?.carbsGrams,
        fatGrams: m.fatGrams ?? seedMeal?.fatGrams,
        allergens: m.allergens ?? seedMeal?.allergens,
      };
    }),
    promotions: parsed.promotions ?? INITIAL_SEED.promotions,
    taxInvoices: parsed.taxInvoices ?? [],
    receiptVouchers: parsed.receiptVouchers ?? [],
    businessProfile: parsed.businessProfile ?? INITIAL_SEED.businessProfile,
    paymentGateway: parsed.paymentGateway ?? INITIAL_SEED.paymentGateway,
    themeSettings: parsed.themeSettings ?? INITIAL_SEED.themeSettings,
    subscriptions: (parsed.subscriptions ?? []).map((sub) => ({
      ...sub,
      totalAmount: sub.totalAmount ?? 0,
      paidAmount: sub.paidAmount ?? (sub.totalAmount ?? 0),
      paymentStatus: sub.paymentStatus ?? "paid",
    })),
    restaurantWhatsapp: parsed.restaurantWhatsapp ?? INITIAL_SEED.restaurantWhatsapp,
    auditLogs: parsed.auditLogs ?? [],
    otpPreviews: parsed.otpPreviews ?? [],
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<AppDatabase>(() => buildEmptyPublicDb());
  const [hydrated, setHydrated] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeStaffId, setActiveStaffIdState] = useState<string>("");
  const [staffAuthenticated, setStaffAuthenticated] = useState<boolean>(false);
  const [loggedCustomerId, setLoggedCustomerId] = useState<string | null>(null);
  const [sessionStaffMeta, setSessionStaffMeta] = useState<{
    id: string;
    role: StaffRole;
    fullName: string;
  } | null>(null);

  const dbRef = useRef<AppDatabase>(buildEmptyPublicDb());
  const lastUpdatedRef = useRef<string>(SEED_LAST_UPDATED_AT);
  const pendingSavesRef = useRef<number>(0);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const applyExternalDb = useCallback((incoming: AppDatabase) => {
    const norm = normalizeDb(incoming);
    dbRef.current = norm;
    lastUpdatedRef.current = norm.lastUpdatedAt;
    setDb(norm);
  }, []);

  const refreshSessionData = useCallback(async () => {
    try {
      const sessionRes = await fetch("/api/auth/session", { cache: "no-store" });
      const sessionData = sessionRes.ok
        ? ((await sessionRes.json()) as {
            staff?: { id: string; role: StaffRole; fullName: string } | null;
            customer?: { id: string } | null;
          })
        : { staff: null, customer: null };

      if (sessionData.staff) {
        setStaffAuthenticated(true);
        setSessionStaffMeta(sessionData.staff);
        setActiveStaffIdState(sessionData.staff.id);
      } else {
        setStaffAuthenticated(false);
        setSessionStaffMeta(null);
      }

      setLoggedCustomerId(sessionData.customer?.id ?? null);

      if (sessionData.staff || sessionData.customer) {
        const dbRes = await fetch("/api/db", { cache: "no-store" });
        if (dbRes.ok) {
          const serverData = (await dbRes.json()) as AppDatabase;
          if (serverData && Array.isArray(serverData.meals)) {
            applyExternalDb(serverData);
            return;
          }
        }
      }

      const pubRes = await fetch("/api/public/catalog", { cache: "no-store" });
      if (pubRes.ok) {
        const pubData = (await pubRes.json()) as PublicCatalogPayload;
        applyExternalDb(buildEmptyPublicDb(pubData));
      }
    } catch {
      setSyncError("تعذر الاتصال بالخادم حالياً. يرجى التحقق من اتصال الإنترنت.");
    }
  }, [applyExternalDb]);

  // Purge legacy insecure browser storage and load session-scoped state
  useEffect(() => {
    purgeLegacyBrowserCaches();
    let active = true;

    const init = async () => {
      await refreshSessionData();
      if (active) setHydrated(true);
    };
    void init();

    return () => {
      active = false;
    };
  }, [refreshSessionData]);

  // Network online/offline listeners
  useEffect(() => {
    if (typeof window === "undefined") return;
    queueMicrotask(() => setIsOnline(navigator.onLine));
    const onOnline = () => {
      setIsOnline(true);
      setSyncError(null);
      void refreshSessionData();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshSessionData]);

  // Authenticated-only sync (no 3s anonymous polling, no client-side Supabase Realtime leak)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.type === "DB_SYNC" && event.data?.payload && (staffAuthenticated || loggedCustomerId)) {
          if (pendingSavesRef.current > 0) return;
          applyExternalDb(event.data.payload as AppDatabase);
        }
      };
    }

    const syncIfAuthenticated = () => {
      if (!staffAuthenticated && !loggedCustomerId) return;
      if (document.visibilityState !== "visible" || pendingSavesRef.current > 0) return;
      fetch("/api/db", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((serverData: AppDatabase | null) => {
          if (!serverData || !Array.isArray(serverData.meals)) return;
          if (pendingSavesRef.current > 0) return;
          if (serverData.lastUpdatedAt && serverData.lastUpdatedAt > lastUpdatedRef.current) {
            applyExternalDb(serverData);
          }
        })
        .catch(() => {});
    };

    const pollId =
      staffAuthenticated || loggedCustomerId
        ? window.setInterval(syncIfAuthenticated, 20000)
        : null;
    window.addEventListener("focus", syncIfAuthenticated);

    return () => {
      channel?.close();
      window.removeEventListener("focus", syncIfAuthenticated);
      if (pollId !== null) window.clearInterval(pollId);
    };
  }, [applyExternalDb, staffAuthenticated, loggedCustomerId]);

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
            body: JSON.stringify({ ...next, clientBaseUpdatedAt: baseUpdatedAt }),
          });
          if (!res.ok) {
            const errJson = (await res.json().catch(() => ({}))) as { error?: string };
            setSyncError(errJson.error || "تعذر حفظ التغييرات على الخادم. يرجى المحاولة مرة أخرى.");
            return;
          }
          setSyncError(null);
          const result = (await res.json()) as {
            ok?: boolean;
            lastUpdatedAt?: string;
            db?: AppDatabase;
          };
          if (result?.ok && result.db && pendingSavesRef.current === 1) {
            applyExternalDb(result.db);
          }
        })
        .catch(() => {
          setSyncError("فشل الاتصال بالخادم أثناء حفظ البيانات. تأكد من الاتصال بالإنترنت.");
        })
        .finally(() => {
          pendingSavesRef.current = Math.max(0, pendingSavesRef.current - 1);
        });
    },
    [applyExternalDb]
  );

  const activeStaff = useMemo((): StaffUser => {
    const matched = db.staff.find((s) => s.id === activeStaffId && s.isActive);
    if (matched) return matched;
    if (sessionStaffMeta) {
      return {
        id: sessionStaffMeta.id,
        fullName: sessionStaffMeta.fullName,
        email: "",
        role: sessionStaffMeta.role,
        pinCode: "",
        isActive: true,
        createdAt: "",
      };
    }
    return (
      db.staff[0] ?? {
        id: "guest",
        fullName: "مستخدم",
        email: "",
        role: "kitchen",
        pinCode: "",
        isActive: false,
        createdAt: "",
      }
    );
  }, [db.staff, activeStaffId, sessionStaffMeta]);

  const permissions = useMemo(() => {
    if (!staffAuthenticated) {
      return {
        manageCatalog: false,
        managePackages: false,
        manageFinance: false,
        managePromotions: false,
        manageComplaints: false,
        editCustomerAndSub: false,
        createSubscription: false,
        recordMeal: false,
        manageDelivery: false,
        manageStaff: false,
      };
    }
    return ROLE_PERMISSIONS[activeStaff.role] ?? ROLE_PERMISSIONS.kitchen;
  }, [staffAuthenticated, activeStaff.role]);

  const setActiveStaffId = useCallback((staffId: string) => {
    setActiveStaffIdState(staffId);
  }, []);

  const loginStaffByPin = useCallback(
    async (pinCode: string): Promise<ActionResult<StaffUser>> => {
      const trimmed = pinCode.trim();
      if (!trimmed) return { ok: false, error: "يرجى إدخال رمز الدخول." };

      try {
        const res = await fetch("/api/auth/staff", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pinCode: trimmed }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          staff?: StaffUser;
        };
        if (!res.ok || !data.ok || !data.staff) {
          return { ok: false, error: data.error ?? "رمز الدخول غير صحيح أو الحساب معطل." };
        }
        setSessionStaffMeta({
          id: data.staff.id,
          role: data.staff.role,
          fullName: data.staff.fullName,
        });
        setActiveStaffIdState(data.staff.id);
        setStaffAuthenticated(true);
        await refreshSessionData();
        return { ok: true, data: data.staff };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم للتحقق من رمز الدخول." };
      }
    },
    [refreshSessionData]
  );

  const logoutStaff = useCallback(async () => {
    setStaffAuthenticated(false);
    setSessionStaffMeta(null);
    purgeLegacyBrowserCaches();
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "staff" }),
      });
    } catch {
      // ignore
    }
    await refreshSessionData();
  }, [refreshSessionData]);

  const loginCustomerWithPassword = useCallback(
    async (
      identifier: string,
      password: string
    ): Promise<ActionResult<{ customerId: string }>> => {
      try {
        const res = await fetch("/api/auth/customer/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ identifier, password }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          customerId?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.customerId) {
          return { ok: false, error: data.error ?? "بيانات الدخول غير صحيحة." };
        }
        setLoggedCustomerId(data.customerId);
        await refreshSessionData();
        return { ok: true, data: { customerId: data.customerId } };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لتسجيل الدخول." };
      }
    },
    [refreshSessionData]
  );

  const setCustomerCredentials = useCallback(
    async (input: {
      customerId?: string;
      username?: string;
      email?: string;
      currentPassword?: string;
      password?: string;
      confirmPassword?: string;
    }): Promise<ActionResult> => {
      try {
        const res = await fetch("/api/auth/customer/password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string; db?: AppDatabase };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error ?? "تعذر تحديث بيانات الدخول." };
        }
        if (data.db) applyExternalDb(data.db);
        return { ok: true };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم." };
      }
    },
    [applyExternalDb]
  );

  const requestCustomerOtp = useCallback(
    async (mode: "phone" | "nationalId", identifier: string): Promise<ActionResult<string>> => {
      try {
        const res = await fetch("/api/auth/customer/request-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, identifier }),
        });
        const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error ?? "تعذر إرسال رمز التحقق." };
        }
        return { ok: true, data: data.message ?? "" };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم." };
      }
    },
    []
  );

  const verifyCustomerOtp = useCallback(
    async (
      mode: "phone" | "nationalId",
      identifier: string,
      code: string
    ): Promise<ActionResult<{ customerId: string }>> => {
      try {
        const res = await fetch("/api/auth/customer/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode, identifier, code }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          customerId?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.customerId) {
          return { ok: false, error: data.error ?? "رمز التحقق غير صحيح." };
        }
        setLoggedCustomerId(data.customerId);
        await refreshSessionData();
        return { ok: true, data: { customerId: data.customerId } };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم." };
      }
    },
    [refreshSessionData]
  );

  const logoutCustomer = useCallback(async () => {
    setLoggedCustomerId(null);
    purgeLegacyBrowserCaches();
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "customer" }),
      });
    } catch {
      // ignore
    }
    await refreshSessionData();
  }, [refreshSessionData]);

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
    (input: {
      categoryId: string;
      name: string;
      defaultWeightGrams: number;
      directPrice: number;
      calories?: number;
      proteinGrams?: number;
      carbsGrams?: number;
      fatGrams?: number;
      allergens?: string[];
      preparationOptions?: string[];
      preparationOptionImages?: Record<string, string[]>;
      description?: string;
      imageUrl?: string;
    }): ActionResult<Meal> => {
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
        calories: input.calories,
        proteinGrams: input.proteinGrams,
        carbsGrams: input.carbsGrams,
        fatGrams: input.fatGrams,
        allergens: input.allergens,
        preparationOptions: input.preparationOptions?.filter((o) => o.trim().length > 0),
        preparationOptionImages: input.preparationOptionImages,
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
      updates: Partial<
        Pick<
          Meal,
          | "categoryId"
          | "name"
          | "defaultWeightGrams"
          | "directPrice"
          | "calories"
          | "proteinGrams"
          | "carbsGrams"
          | "fatGrams"
          | "allergens"
          | "preparationOptions"
          | "preparationOptionImages"
          | "description"
          | "imageUrl"
          | "isActive"
        >
      >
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
      commitDb((prev) => ({
        ...prev,
        meals: prev.meals.filter((m) => m.id !== id),
        packages: prev.packages.map((p) => ({
          ...p,
          defaultQuotas: p.defaultQuotas.filter((pm) => pm.mealId !== id),
        })),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const addPreparationType = useCallback(
    (rawName: string, categoryId?: string): ActionResult => {
      const name = rawName.trim();
      if (!name) return { ok: false, error: "يرجى إدخال اسم نوع التحضير." };
      const current = db.preparationTypes ?? DEFAULT_PREPARATION_TYPES;
      if (current.includes(name)) {
        return { ok: false, error: "هذا النوع موجود بالفعل." };
      }
      commitDb((prev) => {
        const nextCatMap = { ...(prev.categoryPreparationTypes ?? {}) };
        if (categoryId) {
          const existingList = nextCatMap[categoryId] ?? [];
          if (!existingList.includes(name)) {
            nextCatMap[categoryId] = [...existingList, name];
          }
        }
        return {
          ...prev,
          preparationTypes: [...(prev.preparationTypes ?? DEFAULT_PREPARATION_TYPES), name],
          categoryPreparationTypes: nextCatMap,
        };
      });
      return { ok: true };
    },
    [db.preparationTypes, commitDb]
  );

  const updatePreparationType = useCallback(
    (oldName: string, rawNewName: string): ActionResult => {
      const newName = rawNewName.trim();
      if (!newName) return { ok: false, error: "يرجى إدخال الاسم الجديد." };
      const current = db.preparationTypes ?? DEFAULT_PREPARATION_TYPES;
      if (oldName !== newName && current.includes(newName)) {
        return { ok: false, error: "يوجد نوع آخر بنفس الاسم." };
      }
      commitDb((prev) => {
        const nextImages = { ...(prev.preparationImages ?? {}) };
        if (oldName !== newName && nextImages[oldName]) {
          nextImages[newName] = nextImages[oldName];
          delete nextImages[oldName];
        }
        const nextHidden = (prev.hiddenPreparationTypes ?? []).map((h) =>
          h === oldName ? newName : h
        );
        const nextCatMap: Record<string, string[]> = {};
        for (const [cid, list] of Object.entries(prev.categoryPreparationTypes ?? {})) {
          nextCatMap[cid] = list.map((item) => (item === oldName ? newName : item));
        }
        return {
          ...prev,
          preparationTypes: (prev.preparationTypes ?? DEFAULT_PREPARATION_TYPES).map((t) =>
            t === oldName ? newName : t
          ),
          hiddenPreparationTypes: nextHidden,
          categoryPreparationTypes: nextCatMap,
          preparationImages: nextImages,
          meals: prev.meals.map((m) =>
            m.preparationOptions?.includes(oldName)
              ? {
                  ...m,
                  preparationOptions: m.preparationOptions.map((o) =>
                    o === oldName ? newName : o
                  ),
                }
              : m
          ),
        };
      });
      return { ok: true };
    },
    [db.preparationTypes, commitDb]
  );

  const deletePreparationType = useCallback(
    (name: string): ActionResult => {
      commitDb((prev) => {
        const nextImages = { ...(prev.preparationImages ?? {}) };
        delete nextImages[name];
        const nextCatMap: Record<string, string[]> = {};
        for (const [cid, list] of Object.entries(prev.categoryPreparationTypes ?? {})) {
          nextCatMap[cid] = list.filter((item) => item !== name);
        }
        return {
          ...prev,
          preparationTypes: (prev.preparationTypes ?? DEFAULT_PREPARATION_TYPES).filter(
            (t) => t !== name
          ),
          hiddenPreparationTypes: (prev.hiddenPreparationTypes ?? []).filter(
            (h) => h !== name
          ),
          categoryPreparationTypes: nextCatMap,
          preparationImages: nextImages,
          meals: prev.meals.map((m) =>
            m.preparationOptions?.includes(name)
              ? {
                  ...m,
                  preparationOptions: m.preparationOptions.filter((o) => o !== name),
                }
              : m
          ),
        };
      });
      return { ok: true };
    },
    [commitDb]
  );

  const togglePreparationTypeActive = useCallback(
    (name: string) => {
      commitDb((prev) => {
        const hidden = prev.hiddenPreparationTypes ?? [];
        const isHidden = hidden.includes(name);
        return {
          ...prev,
          hiddenPreparationTypes: isHidden
            ? hidden.filter((h) => h !== name)
            : [...hidden, name],
        };
      });
    },
    [commitDb]
  );

  const setPreparationTypeCategory = useCallback(
    (prepName: string, categoryId: string) => {
      commitDb((prev) => {
        const nextCatMap: Record<string, string[]> = {};
        for (const [cid, list] of Object.entries(prev.categoryPreparationTypes ?? {})) {
          nextCatMap[cid] = list.filter((item) => item !== prepName);
        }
        if (categoryId) {
          nextCatMap[categoryId] = [...(nextCatMap[categoryId] ?? []), prepName];
        }
        return {
          ...prev,
          categoryPreparationTypes: nextCatMap,
        };
      });
    },
    [commitDb]
  );

  const addPreparationImage = useCallback(
    (prepName: string, imageUrl: string) => {
      const key = prepName.trim();
      if (!key || !imageUrl) return;
      commitDb((prev) => {
        const currentMap = prev.preparationImages ?? {};
        const existing = currentMap[key] ?? [];
        return {
          ...prev,
          preparationImages: {
            ...currentMap,
            [key]: [...existing, imageUrl],
          },
        };
      });
    },
    [commitDb]
  );

  const replacePreparationImage = useCallback(
    (prepName: string, index: number, imageUrl: string) => {
      const key = prepName.trim();
      if (!key || !imageUrl) return;
      commitDb((prev) => {
        const currentMap = prev.preparationImages ?? {};
        const existing = [...(currentMap[key] ?? [])];
        if (index < 0 || index >= existing.length) return prev;
        existing[index] = imageUrl;
        return {
          ...prev,
          preparationImages: {
            ...currentMap,
            [key]: existing,
          },
        };
      });
    },
    [commitDb]
  );

  const removePreparationImage = useCallback(
    (prepName: string, index: number) => {
      const key = prepName.trim();
      if (!key) return;
      commitDb((prev) => {
        const currentMap = prev.preparationImages ?? {};
        const existing = (currentMap[key] ?? []).filter((_, idx) => idx !== index);
        const nextMap = { ...currentMap };
        if (existing.length === 0) delete nextMap[key];
        else nextMap[key] = existing;
        return {
          ...prev,
          preparationImages: nextMap,
        };
      });
    },
    [commitDb]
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
      const dateCheck = validateDateRange(input.startDate, input.endDate);
      if (!dateCheck.ok) {
        return { ok: false, error: dateCheck.error };
      }

      let targetCustomerId = input.customerId;
      let customerToAdd: Customer | null = null;

      if (!targetCustomerId) {
        if (!input.newCustomer?.fullName.trim()) {
          return { ok: false, error: "يرجى إدخال اسم العميل." };
        }
        const phoneCheck = validateSaudiPhone(input.newCustomer.phone);
        if (!phoneCheck.ok) {
          return { ok: false, error: phoneCheck.error };
        }
        const nidCheck = validateNationalId(input.newCustomer.nationalId, false);
        if (!nidCheck.ok) {
          return { ok: false, error: nidCheck.error };
        }
        const nid = nidCheck.normalized;
        const phone = phoneCheck.normalized;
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
      const invNum = nextSequentialNumber(
        "INV",
        db.taxInvoices.map((i) => i.invoiceNumber)
      );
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
              voucherNumber: nextSequentialNumber(
                "RV",
                db.receiptVouchers.map((v) => v.voucherNumber)
              ),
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
    [db.customers, db.subscriptions, db.quotas, db.promotions, db.taxInvoices, db.receiptVouchers, db.businessProfile, activeStaff, commitDb]
  );

  const requestSubscriptionRenewal = useCallback(
    async (
      _customerId: string,
      packageId: string,
      onlinePayment?: { ref?: string; method?: string; paidAmount?: number },
      couponCode?: string
    ): Promise<ActionResult<RenewalRequest>> => {
      try {
        const res = await fetch("/api/portal/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "request_renewal",
            packageId,
            onlinePayment,
            couponCode,
          }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          error?: string;
          data?: RenewalRequest;
          db?: AppDatabase;
        };
        if (!res.ok || !result.ok) {
          return { ok: false, error: result.error ?? "تعذر إرسال طلب التجديد." };
        }
        if (result.db) applyExternalDb(result.db);
        return { ok: true, data: result.data };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لإرسال طلب التجديد." };
      }
    },
    [applyExternalDb]
  );

  const submitCustomerRegistration = useCallback(
    async (input: {
      fullName: string;
      nationalId: string;
      phone: string;
      email?: string;
      username?: string;
      password?: string;
      notes?: string;
      packageId: string;
      couponCode?: string;
      onlinePaymentRef?: string;
      onlinePaymentMethod?: string;
      onlinePaidAmount?: number;
      privacyAccepted?: boolean;
      healthAccepted?: boolean;
      marketingOptIn?: boolean;
    }): Promise<ActionResult<RenewalRequest>> => {
      try {
        const res = await fetch("/api/public/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          error?: string;
          request?: RenewalRequest;
        };
        if (!res.ok || !result.ok) {
          return { ok: false, error: result.error ?? "تعذر إرسال طلب التسجيل." };
        }
        return { ok: true, data: result.request };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لإرسال طلب التسجيل." };
      }
    },
    []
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
          email: req.newCustomerData.email,
          username: req.newCustomerData.username,
          passwordHash: req.newCustomerData.passwordHash,
          notes: req.newCustomerData.notes,
          createdAt: new Date().toISOString(),
        };
        customer = newCustomerToInsert;
      }

      const totalAmount = Math.max(0, req.discountedPrice ?? pkg.price);
      const discountAmount = req.discountAmount && req.discountAmount > 0 ? req.discountAmount : undefined;
      const discountLabel = req.discountLabel;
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
        discountAmount,
        discountLabel,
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
        invoiceNumber: nextSequentialNumber(
          "INV",
          db.taxInvoices.map((i) => i.invoiceNumber)
        ),
        subscriptionId: newSub.id,
        customerId: req.customerId,
        customerName: customer?.fullName ?? "عميل",
        customerPhone: customer?.phone ?? "",
        packageName: pkg.name,
        subtotal: vat.subtotal,
        vatAmount: vat.vatAmount,
        totalAmount: vat.totalWithVat,
        discountAmount,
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
      };

      const newVoucher: ReceiptVoucher | null =
        paidAmount > 0
          ? {
              id: makeId("rv"),
              voucherNumber: nextSequentialNumber(
                "RV",
                db.receiptVouchers.map((v) => v.voucherNumber)
              ),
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
    [db.renewalRequests, db.packages, db.customers, db.subscriptions, db.quotas, db.taxInvoices, db.receiptVouchers, db.businessProfile, activeStaff.fullName, commitDb]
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
        voucherNumber: nextSequentialNumber(
          "RV",
          db.receiptVouchers.map((v) => v.voucherNumber)
        ),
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
    [db.subscriptions, db.customers, db.taxInvoices, db.receiptVouchers, activeStaff.fullName, commitDb]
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

  const deleteCustomer = useCallback(
    (customerId: string): ActionResult => {
      if (activeStaff.role !== "admin") {
        return { ok: false, error: "حذف المشتركين متاح لمدير النظام فقط." };
      }
      commitDb((prev) => {
        const subIds = new Set(
          prev.subscriptions
            .filter((s) => s.customerId === customerId)
            .map((s) => s.id)
        );
        return {
          ...prev,
          customers: prev.customers.filter((c) => c.id !== customerId),
          subscriptions: prev.subscriptions.filter((s) => s.customerId !== customerId),
          quotas: prev.quotas.filter((q) => !subIds.has(q.subscriptionId)),
          selections: prev.selections.filter((sel) => !subIds.has(sel.subscriptionId)),
          mealRequests: prev.mealRequests.filter((mr) => mr.customerId !== customerId),
          renewalRequests: prev.renewalRequests.filter((rr) => rr.customerId !== customerId),
          complaints: prev.complaints.filter((cp) => cp.customerId !== customerId),
        };
      });
      return { ok: true };
    },
    [activeStaff.role, commitDb]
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
      couponCode?: string;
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
      const cleanCoupon = input.couponCode
        ? input.couponCode.trim().toUpperCase().replace(/\s+/g, "")
        : undefined;
      if (
        cleanCoupon &&
        db.promotions.some(
          (p) => p.couponCode && p.couponCode.toUpperCase() === cleanCoupon
        )
      ) {
        return { ok: false, error: "رمز الكوبون مستخدم في عرض آخر؛ اختر رمزاً مختلفاً." };
      }
      const promo: Promotion = {
        id: makeId("promo"),
        title: input.title.trim(),
        couponCode: cleanCoupon || undefined,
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
    [db.promotions, commitDb]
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
        actionType: "return",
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
        actionType: "swap",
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
    async (input: {
      senderCustomerId: string;
      senderSubscriptionId: string;
      mealId: string;
      friendIdentifier: string;
      delivery?: {
        deliveryType: DeliveryType;
        deliveryAddress: string;
        deliveryNotes?: string;
      };
    }): Promise<ActionResult> => {
      try {
        const res = await fetch("/api/portal/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "gift_meal",
            senderSubscriptionId: input.senderSubscriptionId,
            mealId: input.mealId,
            friendIdentifier: input.friendIdentifier,
            delivery: input.delivery,
          }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          error?: string;
          db?: AppDatabase;
        };
        if (!res.ok || !result.ok) {
          return { ok: false, error: result.error ?? "تعذر إهداء الوجبة." };
        }
        if (result.db) applyExternalDb(result.db);
        return { ok: true };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لإتمام الإهداء." };
      }
    },
    [applyExternalDb]
  );

  const recordMealSelection = useCallback(
    (
      subscriptionId: string,
      mealId: string,
      quantity = 1,
      recordedBy?: string,
      delivery?: {
        deliveryType: DeliveryType;
        deliveryAddress: string;
        internalDriverId?: string;
        vehiclePlate?: string;
        externalDriverId?: string;
        externalDriverFee?: number;
        deliveryNotes?: string;
      },
      selectedOption?: string
    ): ActionResult<{ deliveryOrder?: DeliveryOrder }> => {
      const sub = db.subscriptions.find((s) => s.id === subscriptionId);
      if (!sub || sub.status !== "active") {
        return { ok: false, error: "الاشتراك غير نشط حالياً." };
      }

      if (delivery) {
        if (!delivery.deliveryAddress.trim()) {
          return { ok: false, error: "يرجى إدخال عنوان التوصيل." };
        }
        if (delivery.deliveryType === "internal" && !delivery.internalDriverId) {
          return { ok: false, error: "يرجى اختيار الموظف الموصل (سيارة المحل)." };
        }
        if (delivery.deliveryType === "external" && !delivery.externalDriverId) {
          return { ok: false, error: "يرجى اختيار الموصل الخارجي." };
        }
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

      const nowIso = new Date().toISOString();
      const optionNote = selectedOption?.trim() ? `النوع: ${selectedOption.trim()}` : "";
      const deliveryNote = delivery
        ? `توصيل (${delivery.deliveryType === "internal" ? "سيارة المحل" : "توصيل خارجي"})`
        : "";
      const combinedNotes = [optionNote, deliveryNote].filter(Boolean).join(" • ") || undefined;
      const selection: MealSelection = {
        id: makeId("sel"),
        subscriptionId,
        mealId,
        quantity,
        actionType: "issue",
        selectedOption: selectedOption?.trim() || undefined,
        selectedAt: nowIso,
        recordedBy: recordedBy ?? activeStaff.fullName,
        notes: combinedNotes,
      };

      let createdDelivery: DeliveryOrder | undefined;
      if (delivery) {
        const cust = db.customers.find((c) => c.id === sub.customerId);
        const internalDrv =
          delivery.deliveryType === "internal"
            ? db.staff.find((s) => s.id === delivery.internalDriverId)
            : undefined;
        const externalDrv =
          delivery.deliveryType === "external"
            ? (db.externalDrivers ?? []).find((d) => d.id === delivery.externalDriverId)
            : undefined;
        const existingNums = (db.deliveryOrders ?? []).map((o) => o.orderNumber);
        let maxN = 1000;
        for (const num of existingNums) {
          const m = num.match(/(\d+)$/);
          if (m && Number(m[1]) > maxN) maxN = Number(m[1]);
        }
        createdDelivery = {
          id: makeId("dlv"),
          orderNumber: `DLV-${maxN + 1}`,
          sourceType: "subscription_meal",
          sourceId: selection.id,
          customerId: cust?.id,
          customerName: cust?.fullName ?? "مشترك",
          customerPhone: cust?.phone ?? "غير محدد",
          deliveryAddress: delivery.deliveryAddress.trim(),
          itemsSummary: `${mealName}${selectedOption?.trim() ? ` (${selectedOption.trim()})` : ""} ×${quantity}`,
          deliveryType: delivery.deliveryType,
          internalDriverId: internalDrv?.id,
          internalDriverName: internalDrv?.fullName,
          vehiclePlate:
            delivery.deliveryType === "internal"
              ? delivery.vehiclePlate?.trim() || "سيارة المطعم"
              : undefined,
          externalDriverId: externalDrv?.id,
          externalDriverName: externalDrv?.name,
          externalDriverFee:
            delivery.deliveryType === "external"
              ? Math.max(
                  0,
                  Number(
                    delivery.externalDriverFee ?? externalDrv?.defaultFeePerOrder ?? 15
                  )
                )
              : 0,
          status: "pending",
          deliveryNotes: delivery.deliveryNotes?.trim() || undefined,
          createdBy: activeStaff.fullName,
          createdAt: nowIso,
        };
      }

      commitDb((prev) => ({
        ...prev,
        quotas: prev.quotas.map((q) =>
          q.id === quota.id ? { ...q, usedCount: q.usedCount + quantity } : q
        ),
        selections: [selection, ...prev.selections],
        deliveryOrders: createdDelivery
          ? [createdDelivery, ...(prev.deliveryOrders ?? [])]
          : prev.deliveryOrders ?? [],
      }));

      return { ok: true, data: { deliveryOrder: createdDelivery } };
    },
    [
      db.subscriptions,
      db.quotas,
      db.meals,
      db.customers,
      db.staff,
      db.externalDrivers,
      db.deliveryOrders,
      activeStaff.fullName,
      commitDb,
    ]
  );

  // --- Meal Requests (Customer requests -> Staff approves before deducting) ---
  const requestMealSelection = useCallback(
    async (
      subscriptionId: string,
      _customerId: string,
      mealId: string,
      quantity = 1,
      selectedOption?: string
    ): Promise<ActionResult<MealRequest>> => {
      try {
        const res = await fetch("/api/portal/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "request_meal",
            subscriptionId,
            mealId,
            quantity,
            selectedOption,
          }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          error?: string;
          data?: MealRequest;
          db?: AppDatabase;
        };
        if (!res.ok || !result.ok) {
          return { ok: false, error: result.error ?? "تعذر إرسال طلب الوجبة." };
        }
        if (result.db) applyExternalDb(result.db);
        return { ok: true, data: result.data };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لإرسال طلب الوجبة." };
      }
    },
    [applyExternalDb]
  );

  const approveMealRequest = useCallback(
    (requestId: string): ActionResult<TaxInvoice> => {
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

      const nowIso = new Date().toISOString();
      const optionLabel = req.selectedOption?.trim();
      const fullMealLabel = optionLabel ? `${mealName} (${optionLabel})` : mealName;
      const customer = db.customers.find((c) => c.id === req.customerId);

      const selection: MealSelection = {
        id: makeId("sel"),
        subscriptionId: req.subscriptionId,
        mealId: req.mealId,
        quantity: req.quantity,
        actionType: "issue",
        selectedOption: optionLabel,
        selectedAt: nowIso,
        recordedBy: `موافقة ${activeStaff.fullName}`,
        notes: optionLabel ? `نوع التحضير: ${optionLabel}` : undefined,
      };

      const invoice: TaxInvoice = {
        id: makeId("inv"),
        invoiceNumber: nextSequentialNumber(
          "INV",
          db.taxInvoices.map((i) => i.invoiceNumber)
        ),
        saleType: "subscription",
        subscriptionId: req.subscriptionId,
        customerId: req.customerId,
        customerName: customer?.fullName ?? "مشترك",
        customerPhone: customer?.phone ?? "",
        packageName: `صرف وجبة اشتراك: ${fullMealLabel}`,
        items: [
          {
            mealId: req.mealId,
            mealName: fullMealLabel,
            quantity: req.quantity,
            unitPrice: 0,
          },
        ],
        subtotal: 0,
        vatAmount: 0,
        totalAmount: 0,
        paidAmount: 0,
        remainingAmount: 0,
        paymentStatus: "paid",
        sellerName: db.businessProfile.sellerName,
        vatNumber: db.businessProfile.vatNumber,
        zatcaQrBase64: buildZatcaQrTlvBase64({
          sellerName: db.businessProfile.sellerName,
          vatNumber: db.businessProfile.vatNumber,
          timestampIso: nowIso,
          totalWithVat: 0,
          vatAmount: 0,
        }),
        issuedAt: nowIso,
        issuedBy: activeStaff.fullName,
      };

      commitDb((prev) => ({
        ...prev,
        quotas: prev.quotas.map((q) =>
          q.id === quota.id ? { ...q, usedCount: q.usedCount + req.quantity } : q
        ),
        selections: [selection, ...prev.selections],
        taxInvoices: [invoice, ...prev.taxInvoices],
        mealRequests: prev.mealRequests.map((r) =>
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

      return { ok: true, data: invoice };
    },
    [
      db.mealRequests,
      db.quotas,
      db.meals,
      db.customers,
      db.taxInvoices,
      db.businessProfile,
      activeStaff.fullName,
      commitDb,
    ]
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
    async (id: string, pinCode: string): Promise<ActionResult> => {
      const trimmed = pinCode.trim();
      if (!/^\d{4,12}$/.test(trimmed)) {
        return { ok: false, error: "يجب أن يتكون رمز الدخول من 4 إلى 12 رقماً." };
      }
      try {
        const res = await fetch("/api/auth/staff/pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffId: id, newPin: trimmed }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (!res.ok || !data.ok) {
          return { ok: false, error: data.error ?? "تعذر تحديث رمز الدخول." };
        }
        await refreshSessionData();
        return { ok: true };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لتحديث رمز الدخول." };
      }
    },
    [refreshSessionData]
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

  const updateStaffUser = useCallback(
    (
      id: string,
      updates: { fullName: string; email: string; role: StaffRole }
    ): ActionResult => {
      if (!updates.fullName.trim()) {
        return { ok: false, error: "يرجى إدخال اسم الموظف." };
      }
      commitDb((prev) => ({
        ...prev,
        staff: prev.staff.map((s) =>
          s.id === id
            ? {
                ...s,
                fullName: updates.fullName.trim(),
                email: updates.email.trim() || s.email,
                role: updates.role,
              }
            : s
        ),
      }));
      return { ok: true };
    },
    [commitDb]
  );

  const deleteStaffUser = useCallback(
    (id: string): ActionResult => {
      if (id === activeStaff.id) {
        return { ok: false, error: "لا يمكنك حذف حسابك النشط حالياً." };
      }
      const target = db.staff.find((s) => s.id === id);
      if (target?.role === "admin") {
        const otherActiveAdmins = db.staff.filter(
          (s) => s.id !== id && s.role === "admin" && s.isActive
        );
        if (otherActiveAdmins.length === 0) {
          return { ok: false, error: "لا يمكن حذف آخر مدير نظام نشط." };
        }
      }
      commitDb((prev) => ({
        ...prev,
        staff: prev.staff.filter((s) => s.id !== id),
      }));
      return { ok: true };
    },
    [activeStaff.id, db.staff, commitDb]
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
    async (input: {
      customerId: string;
      type: ComplaintType;
      subject: string;
      message: string;
    }): Promise<ActionResult<CustomerComplaint>> => {
      try {
        const res = await fetch("/api/portal/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "submit_complaint",
            type: input.type,
            subject: input.subject,
            message: input.message,
          }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          error?: string;
          data?: CustomerComplaint;
          db?: AppDatabase;
        };
        if (!res.ok || !result.ok) {
          return { ok: false, error: result.error ?? "تعذر إرسال الرسالة." };
        }
        if (result.db) applyExternalDb(result.db);
        return { ok: true, data: result.data };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لإرسال الرسالة." };
      }
    },
    [applyExternalDb]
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
    async (
      complaintId: string,
      rating: { rating: number; comment?: string }
    ): Promise<ActionResult> => {
      try {
        const res = await fetch("/api/portal/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "rate_complaint",
            complaintId,
            rating: rating.rating,
            comment: rating.comment,
          }),
        });
        const result = (await res.json()) as {
          ok?: boolean;
          error?: string;
          db?: AppDatabase;
        };
        if (!res.ok || !result.ok) {
          return { ok: false, error: result.error ?? "تعذر حفظ التقييم." };
        }
        if (result.db) applyExternalDb(result.db);
        return { ok: true };
      } catch {
        return { ok: false, error: "تعذر الاتصال بالخادم لحفظ التقييم." };
      }
    },
    [applyExternalDb]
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
      items: { mealId: string; quantity: number; option?: string }[];
      delivery?: {
        deliveryType: DeliveryType;
        deliveryAddress: string;
        internalDriverId?: string;
        vehiclePlate?: string;
        externalDriverId?: string;
        externalDriverFee?: number;
        customerDeliveryFee?: number;
        deliveryNotes?: string;
      };
    }): ActionResult<{ sale: DirectSale; invoice: TaxInvoice; deliveryOrder?: DeliveryOrder }> => {
      const validItems = input.items.filter((i) => i.quantity > 0);
      if (validItems.length === 0) {
        return { ok: false, error: "يرجى اختيار وجبة واحدة على الأقل." };
      }

      if (input.delivery) {
        if (!input.delivery.deliveryAddress.trim()) {
          return { ok: false, error: "يرجى إدخال عنوان التوصيل." };
        }
        if (input.delivery.deliveryType === "internal" && !input.delivery.internalDriverId) {
          return { ok: false, error: "يرجى اختيار الموظف الموصل (سيارة المطعم)." };
        }
        if (input.delivery.deliveryType === "external" && !input.delivery.externalDriverId) {
          return { ok: false, error: "يرجى اختيار الموصل الخارجي." };
        }
      }

      const detailedItems = validItems.map((it) => {
        const meal = db.meals.find((m) => m.id === it.mealId);
        const unitPrice = input.saleKind === "staff_free" ? 0 : meal?.directPrice ?? 0;
        const baseName = meal?.name ?? "وجبة";
        return {
          mealId: it.mealId,
          mealName: it.option?.trim() ? `${baseName} (${it.option.trim()})` : baseName,
          quantity: it.quantity,
          unitPrice,
        };
      });

      const itemsTotal =
        input.saleKind === "staff_free"
          ? 0
          : detailedItems.reduce((acc, it) => acc + it.unitPrice * it.quantity, 0);
      const custDeliveryFee =
        input.saleKind === "staff_free"
          ? 0
          : Math.max(0, Number(input.delivery?.customerDeliveryFee ?? 0));
      const totalAmount = Number((itemsTotal + custDeliveryFee).toFixed(2));

      const nowIso = new Date().toISOString();
      const vat = calculateVatBreakdown(totalAmount);
      const saleId = makeId("sale");
      const displayCustomer =
        input.saleKind === "staff_free"
          ? `وجبة موظف مجانية (${input.staffName?.trim() || activeStaff.fullName})`
          : input.customerName?.trim() || "زبون مباشر";

      const invoice: TaxInvoice = {
        id: makeId("inv"),
        invoiceNumber: nextSequentialNumber(
          "INV",
          db.taxInvoices.map((i) => i.invoiceNumber)
        ),
        saleType: input.saleKind === "staff_free" ? "staff_free" : "direct",
        subscriptionId: saleId,
        customerId: saleId,
        customerName: displayCustomer,
        customerPhone: input.customerPhone?.trim() || "",
        packageName:
          input.saleKind === "staff_free"
            ? "صرف وجبة مجانية للموظفين"
            : `مبيعات مباشرة (${detailedItems.map((i) => `${i.mealName} ×${i.quantity}`).join("، ")})${
                custDeliveryFee > 0 ? ` + توصيل ${custDeliveryFee} ر.س` : ""
              }`,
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
              voucherNumber: nextSequentialNumber(
                "RV",
                db.receiptVouchers.map((v) => v.voucherNumber)
              ),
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

      let createdDelivery: DeliveryOrder | undefined;
      if (input.delivery) {
        const internalDrv =
          input.delivery.deliveryType === "internal"
            ? db.staff.find((s) => s.id === input.delivery?.internalDriverId)
            : undefined;
        const externalDrv =
          input.delivery.deliveryType === "external"
            ? (db.externalDrivers ?? []).find(
                (d) => d.id === input.delivery?.externalDriverId
              )
            : undefined;
        const existingNums = (db.deliveryOrders ?? []).map((o) => o.orderNumber);
        let maxN = 1000;
        for (const num of existingNums) {
          const m = num.match(/(\d+)$/);
          if (m && Number(m[1]) > maxN) maxN = Number(m[1]);
        }
        createdDelivery = {
          id: makeId("dlv"),
          orderNumber: `DLV-${maxN + 1}`,
          sourceType: "direct_sale",
          sourceId: sale.id,
          customerName: displayCustomer,
          customerPhone: input.customerPhone?.trim() || "غير محدد",
          deliveryAddress: input.delivery.deliveryAddress.trim(),
          itemsSummary: detailedItems
            .map((i) => `${i.mealName} ×${i.quantity}`)
            .join("، "),
          deliveryType: input.delivery.deliveryType,
          internalDriverId: internalDrv?.id,
          internalDriverName: internalDrv?.fullName,
          vehiclePlate: input.delivery.vehiclePlate?.trim() || "سيارة المطعم",
          externalDriverId: externalDrv?.id,
          externalDriverName: externalDrv?.name,
          externalDriverFee:
            input.delivery.deliveryType === "external"
              ? Math.max(
                  0,
                  Number(
                    input.delivery.externalDriverFee ??
                      externalDrv?.defaultFeePerOrder ??
                      15
                  )
                )
              : 0,
          customerDeliveryFee: custDeliveryFee,
          status: "pending",
          deliveryNotes: input.delivery.deliveryNotes?.trim() || undefined,
          createdBy: activeStaff.fullName,
          createdAt: nowIso,
        };
      }

      commitDb((prev) => ({
        ...prev,
        directSales: [sale, ...prev.directSales],
        taxInvoices: [invoice, ...prev.taxInvoices],
        receiptVouchers: voucher
          ? [voucher, ...prev.receiptVouchers]
          : prev.receiptVouchers,
        deliveryOrders: createdDelivery
          ? [createdDelivery, ...(prev.deliveryOrders ?? [])]
          : prev.deliveryOrders ?? [],
      }));

      return { ok: true, data: { sale, invoice, deliveryOrder: createdDelivery } };
    },
    [
      db.meals,
      db.staff,
      db.externalDrivers,
      db.deliveryOrders,
      db.taxInvoices,
      db.receiptVouchers,
      db.businessProfile,
      activeStaff.fullName,
      commitDb,
    ]
  );

  const addExternalDriver = useCallback(
    (input: {
      name: string;
      phone: string;
      vehicleInfo?: string;
      defaultFeePerOrder: number;
    }): ActionResult<ExternalDriver> => {
      if (!input.name.trim() || !input.phone.trim()) {
        return { ok: false, error: "يرجى إدخال اسم الموصل الخارجي ورقم جواله." };
      }
      const phoneCheck = validateSaudiPhone(input.phone);
      if (!phoneCheck.ok) {
        return { ok: false, error: phoneCheck.error };
      }
      const drv: ExternalDriver = {
        id: makeId("ext-drv"),
        name: input.name.trim(),
        phone: phoneCheck.normalized,
        vehicleInfo: input.vehicleInfo?.trim() || "سيارة خارجية",
        defaultFeePerOrder: Math.max(0, Number(input.defaultFeePerOrder || 0)),
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      commitDb((prev) => ({
        ...prev,
        externalDrivers: [drv, ...(prev.externalDrivers ?? [])],
      }));
      return { ok: true, data: drv };
    },
    [commitDb]
  );

  const toggleExternalDriver = useCallback(
    (id: string) => {
      commitDb((prev) => ({
        ...prev,
        externalDrivers: (prev.externalDrivers ?? []).map((d) =>
          d.id === id ? { ...d, isActive: !d.isActive } : d
        ),
      }));
    },
    [commitDb]
  );

  const createDeliveryOrder = useCallback(
    (input: {
      sourceType: "direct_sale" | "subscription_meal" | "manual";
      sourceId?: string;
      customerId?: string;
      customerName: string;
      customerPhone: string;
      deliveryAddress: string;
      itemsSummary: string;
      deliveryType: DeliveryType;
      internalDriverId?: string;
      vehiclePlate?: string;
      externalDriverId?: string;
      externalDriverFee?: number;
      customerDeliveryFee?: number;
      deliveryNotes?: string;
    }): ActionResult<DeliveryOrder> => {
      if (!input.customerName.trim() || !input.deliveryAddress.trim() || !input.itemsSummary.trim()) {
        return { ok: false, error: "يرجى إدخال اسم العميل وعنوان التوصيل وتفاصيل الطلب." };
      }
      const internalDrv =
        input.deliveryType === "internal"
          ? db.staff.find((s) => s.id === input.internalDriverId)
          : undefined;
      if (input.deliveryType === "internal" && !internalDrv) {
        return { ok: false, error: "يرجى اختيار الموظف الموصل (سيارة المطعم)." };
      }
      const externalDrv =
        input.deliveryType === "external"
          ? (db.externalDrivers ?? []).find((d) => d.id === input.externalDriverId)
          : undefined;
      if (input.deliveryType === "external" && !externalDrv) {
        return { ok: false, error: "يرجى اختيار الموصل الخارجي." };
      }

      const existingNums = (db.deliveryOrders ?? []).map((o) => o.orderNumber);
      let maxN = 1000;
      for (const num of existingNums) {
        const m = num.match(/(\d+)$/);
        if (m && Number(m[1]) > maxN) maxN = Number(m[1]);
      }

      const order: DeliveryOrder = {
        id: makeId("dlv"),
        orderNumber: `DLV-${maxN + 1}`,
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        customerId: input.customerId,
        customerName: input.customerName.trim(),
        customerPhone: input.customerPhone.trim() || "غير محدد",
        deliveryAddress: input.deliveryAddress.trim(),
        itemsSummary: input.itemsSummary.trim(),
        deliveryType: input.deliveryType,
        internalDriverId: internalDrv?.id,
        internalDriverName: internalDrv?.fullName,
        vehiclePlate:
          input.deliveryType === "internal"
            ? input.vehiclePlate?.trim() || "سيارة المطعم"
            : undefined,
        externalDriverId: externalDrv?.id,
        externalDriverName: externalDrv?.name,
        externalDriverFee:
          input.deliveryType === "external"
            ? Math.max(
                0,
                Number(input.externalDriverFee ?? externalDrv?.defaultFeePerOrder ?? 15)
              )
            : 0,
        customerDeliveryFee:
          input.customerDeliveryFee != null
            ? Math.max(0, Number(input.customerDeliveryFee))
            : undefined,
        status: "pending",
        deliveryNotes: input.deliveryNotes?.trim() || undefined,
        createdBy: activeStaff.fullName,
        createdAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        deliveryOrders: [order, ...(prev.deliveryOrders ?? [])],
      }));
      return { ok: true, data: order };
    },
    [db.staff, db.externalDrivers, db.deliveryOrders, activeStaff.fullName, commitDb]
  );

  const updateDeliveryStatus = useCallback(
    (
      orderId: string,
      input: { status: DeliveryStatus; deliveryNotes?: string; deliveryPhotoUrl?: string }
    ): ActionResult<DeliveryOrder> => {
      const existing = (db.deliveryOrders ?? []).find((o) => o.id === orderId);
      if (!existing) return { ok: false, error: "طلب التوصيل غير موجود." };

      const updated: DeliveryOrder = {
        ...existing,
        status: input.status,
        deliveryNotes:
          input.deliveryNotes !== undefined
            ? input.deliveryNotes.trim() || undefined
            : existing.deliveryNotes,
        deliveryPhotoUrl: input.deliveryPhotoUrl ?? existing.deliveryPhotoUrl,
        deliveredAt:
          input.status === "delivered"
            ? existing.deliveredAt ?? new Date().toISOString()
            : existing.deliveredAt,
        returnApprovalStatus:
          input.status === "returned"
            ? "pending"
            : existing.returnApprovalStatus,
      };

      commitDb((prev) => ({
        ...prev,
        deliveryOrders: (prev.deliveryOrders ?? []).map((o) =>
          o.id === orderId ? updated : o
        ),
      }));
      return { ok: true, data: updated };
    },
    [db.deliveryOrders, commitDb]
  );

  const approveDeliveryReturn = useCallback(
    (orderId: string): ActionResult => {
      if (activeStaff.role !== "admin") {
        return {
          ok: false,
          error: "تأكيد المرتجع وإرجاع الرصيد متاح لمدير المطعم فقط.",
        };
      }
      const order = (db.deliveryOrders ?? []).find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "طلب التوصيل غير موجود." };
      if (order.status !== "returned") {
        return { ok: false, error: "هذا الطلب غير مسجل كمرتجع." };
      }
      if (order.returnApprovalStatus === "approved") {
        return { ok: false, error: "تم تأكيد هذا المرتجع مسبقاً." };
      }

      const nowIso = new Date().toISOString();
      let restoredSelection: MealSelection | null = null;
      let targetQuotaId: string | null = null;
      let restoreQty = 1;

      if (order.sourceType === "subscription_meal" && order.sourceId) {
        const origSel = db.selections.find((s) => s.id === order.sourceId);
        if (origSel) {
          const q = db.quotas.find(
            (qt) =>
              qt.subscriptionId === origSel.subscriptionId &&
              qt.mealId === origSel.mealId
          );
          if (q) {
            targetQuotaId = q.id;
            restoreQty = origSel.quantity;
            restoredSelection = {
              id: makeId("sel"),
              subscriptionId: origSel.subscriptionId,
              mealId: origSel.mealId,
              quantity: origSel.quantity,
              actionType: "return",
              selectedAt: nowIso,
              recordedBy: activeStaff.fullName,
              notes: `مرتجع توصيل مؤكد من المدير (${order.orderNumber})${
                order.deliveryNotes ? ` — ${order.deliveryNotes}` : ""
              }`,
            };
          }
        }
      }

      commitDb((prev) => ({
        ...prev,
        deliveryOrders: (prev.deliveryOrders ?? []).map((o) =>
          o.id === orderId
            ? {
                ...o,
                returnApprovalStatus: "approved",
                returnResolvedBy: activeStaff.fullName,
                returnResolvedAt: nowIso,
              }
            : o
        ),
        quotas: targetQuotaId
          ? prev.quotas.map((q) =>
              q.id === targetQuotaId
                ? { ...q, usedCount: Math.max(0, q.usedCount - restoreQty) }
                : q
            )
          : prev.quotas,
        selections: restoredSelection
          ? [restoredSelection, ...prev.selections]
          : prev.selections,
      }));

      return { ok: true };
    },
    [db.deliveryOrders, db.selections, db.quotas, activeStaff.role, activeStaff.fullName, commitDb]
  );

  const rejectDeliveryReturn = useCallback(
    (orderId: string, reason?: string): ActionResult => {
      if (activeStaff.role !== "admin") {
        return { ok: false, error: "رفض المرتجع متاح لمدير المطعم فقط." };
      }
      const order = (db.deliveryOrders ?? []).find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "طلب التوصيل غير موجود." };

      const nowIso = new Date().toISOString();
      commitDb((prev) => ({
        ...prev,
        deliveryOrders: (prev.deliveryOrders ?? []).map((o) =>
          o.id === orderId
            ? {
                ...o,
                returnApprovalStatus: "rejected",
                returnResolvedBy: activeStaff.fullName,
                returnResolvedAt: nowIso,
                deliveryNotes: reason?.trim()
                  ? `${o.deliveryNotes ? `${o.deliveryNotes} | ` : ""}رفض المدير: ${reason.trim()}`
                  : o.deliveryNotes,
              }
            : o
        ),
      }));
      return { ok: true };
    },
    [db.deliveryOrders, activeStaff.role, activeStaff.fullName, commitDb]
  );

  const settleExternalDriver = useCallback(
    (input: {
      externalDriverId: string;
      orderIds: string[];
      paymentMethod: PaymentMethod;
      notes?: string;
    }): ActionResult<DriverSettlement> => {
      const drv = (db.externalDrivers ?? []).find(
        (d) => d.id === input.externalDriverId
      );
      if (!drv) return { ok: false, error: "الموصل الخارجي غير موجود." };

      const targetOrders = (db.deliveryOrders ?? []).filter(
        (o) =>
          o.deliveryType === "external" &&
          o.externalDriverId === drv.id &&
          input.orderIds.includes(o.id) &&
          !o.settledAt
      );
      if (targetOrders.length === 0) {
        return { ok: false, error: "لا توجد طلبات غير مسددة محددة لهذا الموصل." };
      }

      const totalAmount = Number(
        targetOrders.reduce((acc, o) => acc + (o.externalDriverFee ?? 0), 0).toFixed(2)
      );
      const existingSetNums = (db.driverSettlements ?? []).map(
        (s) => s.settlementNumber
      );
      let maxN = 1000;
      for (const num of existingSetNums) {
        const m = num.match(/(\d+)$/);
        if (m && Number(m[1]) > maxN) maxN = Number(m[1]);
      }

      const nowIso = new Date().toISOString();
      const settlement: DriverSettlement = {
        id: makeId("set"),
        settlementNumber: `SET-${maxN + 1}`,
        externalDriverId: drv.id,
        externalDriverName: drv.name,
        orderIds: targetOrders.map((o) => o.id),
        ordersCount: targetOrders.length,
        totalAmount,
        paymentMethod: input.paymentMethod,
        notes:
          input.notes?.trim() ||
          `تسليم قيمة توصيل ${targetOrders.length} طلب للموصل ${drv.name}`,
        paidAt: nowIso,
        paidBy: activeStaff.fullName,
      };

      const orderIdSet = new Set(settlement.orderIds);
      commitDb((prev) => ({
        ...prev,
        deliveryOrders: (prev.deliveryOrders ?? []).map((o) =>
          orderIdSet.has(o.id)
            ? { ...o, settledAt: nowIso, settlementId: settlement.id }
            : o
        ),
        driverSettlements: [settlement, ...(prev.driverSettlements ?? [])],
      }));

      return { ok: true, data: settlement };
    },
    [db.externalDrivers, db.deliveryOrders, db.driverSettlements, activeStaff.fullName, commitDb]
  );

  // Periodic automatic server backup (only when authenticated as admin)
  useEffect(() => {
    if (!hydrated || !staffAuthenticated || activeStaff.role !== "admin" || typeof window === "undefined") {
      return;
    }
    const timer = window.setInterval(() => {
      if (dbRef.current.lastUpdatedAt === SEED_LAST_UPDATED_AT) return;
      fetch("/api/backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", label: "auto" }),
      }).catch(() => {});
    }, 30 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [hydrated, staffAuthenticated, activeStaff.role]);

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
    isOnline,
    syncError,
    clearSyncError,
    refreshSessionData,
    syncMode: "local-realtime",
    activeStaff,
    staffAuthenticated,
    loggedCustomerId,
    permissions,
    setActiveStaffId,
    loginStaffByPin,
    logoutStaff,
    loginCustomerWithPassword,
    setCustomerCredentials,
    requestCustomerOtp,
    verifyCustomerOtp,
    logoutCustomer,
    addCategory,
    updateCategory,
    deleteCategory,
    addMeal,
    updateMeal,
    deleteMeal,
    addPreparationType,
    updatePreparationType,
    deletePreparationType,
    togglePreparationTypeActive,
    setPreparationTypeCategory,
    addPreparationImage,
    replacePreparationImage,
    removePreparationImage,
    updateCustomerImage,
    updateCustomerDetails,
    deleteCustomer,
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
    addExternalDriver,
    toggleExternalDriver,
    createDeliveryOrder,
    updateDeliveryStatus,
    approveDeliveryReturn,
    rejectDeliveryReturn,
    settleExternalDriver,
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
    updateStaffUser,
    deleteStaffUser,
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
