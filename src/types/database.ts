export type StaffRole = "admin" | "cashier" | "kitchen" | "driver";

export type SubscriptionStatus = "active" | "expired" | "paused";

export type PaymentStatus = "paid" | "partial" | "unpaid";

export type PaymentMethod = "cash" | "mada" | "transfer";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "نقداً (كاش)",
  mada: "بطاقة مدى / شبكة",
  transfer: "تحويل بنكي",
};

export interface Category {
  id: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface Meal {
  id: string;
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
  isActive: boolean;
  createdAt: string;
}

export interface Customer {
  id: string;
  fullName: string;
  nationalId: string;
  phone: string;
  email?: string;
  username?: string;
  passwordHash?: string;
  notes?: string;
  allergies?: string[];
  marketingOptIn?: boolean;
  healthConsentAt?: string;
  privacyConsentAt?: string;
  imageUrl?: string;
  createdAt: string;
}

export interface SubscriptionQuota {
  id: string;
  subscriptionId: string;
  mealId: string;
  allowedCount: number;
  usedCount: number;
  weightGrams: number;
}

export interface Subscription {
  id: string;
  customerId: string;
  packageName: string;
  totalMeals: number;
  durationDays: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  status: SubscriptionStatus;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  discountAmount?: number;
  discountLabel?: string;
  createdBy: string;
  createdAt: string;
}

export type MealSelectionActionType = "issue" | "return" | "swap" | "gift_out" | "gift_in";

export interface MealSelection {
  id: string;
  subscriptionId: string;
  mealId: string;
  quantity: number;
  actionType?: MealSelectionActionType;
  selectedOption?: string;
  selectedAt: string;
  recordedBy: string;
  notes?: string;
}

export interface SubscriptionPackage {
  id: string;
  name: string;
  durationDays: number;
  totalMeals: number;
  price: number;
  description: string;
  imageUrl?: string;
  defaultQuotas: { mealId: string; allowedCount: number; weightGrams: number }[];
  isActive: boolean;
}

export type MealRequestStatus = "pending" | "approved" | "rejected";

export interface MealRequest {
  id: string;
  subscriptionId: string;
  customerId: string;
  mealId: string;
  quantity: number;
  selectedOption?: string;
  status: MealRequestStatus;
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface RenewalRequest {
  id: string;
  customerId: string;
  packageId: string;
  packageName: string;
  price: number;
  discountedPrice?: number;
  discountAmount?: number;
  discountLabel?: string;
  couponCode?: string;
  durationDays: number;
  isNewCustomer?: boolean;
  newCustomerData?: {
    fullName: string;
    nationalId: string;
    phone: string;
    email?: string;
    username?: string;
    passwordHash?: string;
    notes?: string;
  };
  onlinePaymentRef?: string;
  onlinePaymentMethod?: string;
  onlinePaidAmount?: number;
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export type ComplaintType = "complaint" | "suggestion" | "inquiry";
export type ComplaintStatus = "new" | "in_progress" | "resolved";

export interface CustomerComplaint {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  type: ComplaintType;
  subject: string;
  message: string;
  status: ComplaintStatus;
  staffReply?: string;
  repliedBy?: string;
  repliedAt?: string;
  satisfactionRating?: number; // 1 to 5
  satisfactionComment?: string;
  ratedAt?: string;
  createdAt: string;
}

export type PaymentGatewayProvider = "moyasar" | "hyperpay" | "tap" | "paytabs";

export interface PaymentGatewaySettings {
  provider: PaymentGatewayProvider;
  mode: "sandbox" | "live";
  publishableKey: string;
  merchantId: string;
  isEnabled: boolean;
}

export type ThemePreset = "emerald" | "gold-dark" | "teal" | "royal";
export type ThemeBackground = "light" | "warm" | "dark";

export interface ThemeSettings {
  preset: ThemePreset;
  backgroundMode: ThemeBackground;
  primaryColor: string;
  storeTitle: string;
  storeTagline: string;
  logoUrl: string;
}

export interface Promotion {
  id: string;
  title: string;
  couponCode?: string;
  discountPercent: number;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  description?: string;
  isActive: boolean;
  createdAt: string;
}

export interface TaxInvoice {
  id: string;
  invoiceNumber: string;
  saleType?: "subscription" | "direct" | "staff_free";
  subscriptionId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  packageName: string;
  items?: { mealId: string; mealName: string; quantity: number; unitPrice: number }[];
  subtotal: number;
  vatAmount: number;
  totalAmount: number;
  discountAmount?: number;
  discountLabel?: string;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: PaymentStatus;
  sellerName: string;
  vatNumber: string;
  zatcaQrBase64: string;
  issuedAt: string;
  issuedBy: string;
}

export interface DirectSale {
  id: string;
  invoiceId: string;
  saleKind: "walk_in" | "staff_free";
  customerName: string;
  customerPhone?: string;
  staffName?: string;
  items: { mealId: string; mealName: string; quantity: number; unitPrice: number }[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  createdBy: string;
  createdAt: string;
}

export interface ReceiptVoucher {
  id: string;
  voucherNumber: string;
  invoiceId?: string;
  subscriptionId: string;
  customerId: string;
  customerName: string;
  amount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  issuedAt: string;
  receivedBy: string;
}

export interface BusinessProfile {
  sellerName: string;
  vatNumber: string;
  address: string;
}

export interface StaffUser {
  id: string;
  fullName: string;
  email: string;
  role: StaffRole;
  pinCode: string;
  isActive: boolean;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: StaffRole | "customer" | "system";
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: string;
}

export interface AccountDeletionRequest {
  id: string;
  fullName: string;
  phone: string;
  nationalId?: string;
  reason?: string;
  status: "pending" | "completed";
  createdAt: string;
}

export interface OtpStaffPreview {
  identifier: string;
  customerId: string;
  customerName: string;
  code: string;
  expiresAt: string;
}

export type DeliveryType = "internal" | "external";

export type DeliveryStatus =
  | "pending"
  | "out_for_delivery"
  | "delivered"
  | "delayed"
  | "returned";

export const DELIVERY_STATUS_LABELS: Record<DeliveryStatus, string> = {
  pending: "بانتظار التوصيل",
  out_for_delivery: "في الطريق للعميل",
  delivered: "تم التسليم",
  delayed: "تأخير في التوصيل",
  returned: "مرتجع (لم يستلم العميل)",
};

export interface ExternalDriver {
  id: string;
  name: string;
  phone: string;
  vehicleInfo?: string;
  defaultFeePerOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface DeliveryOrder {
  id: string;
  orderNumber: string;
  sourceType: "direct_sale" | "subscription_meal" | "manual";
  sourceId?: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  itemsSummary: string;
  deliveryType: DeliveryType;
  internalDriverId?: string;
  internalDriverName?: string;
  vehiclePlate?: string;
  externalDriverId?: string;
  externalDriverName?: string;
  externalDriverFee: number;
  customerDeliveryFee?: number;
  status: DeliveryStatus;
  deliveryNotes?: string;
  deliveryPhotoUrl?: string;
  deliveredAt?: string;
  settledAt?: string;
  settlementId?: string;
  returnApprovalStatus?: "pending" | "approved" | "rejected";
  returnResolvedBy?: string;
  returnResolvedAt?: string;
  createdBy: string;
  createdAt: string;
}

export interface DriverSettlement {
  id: string;
  settlementNumber: string;
  externalDriverId: string;
  externalDriverName: string;
  orderIds: string[];
  ordersCount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  notes?: string;
  paidAt: string;
  paidBy: string;
}

export const DEFAULT_PREPARATION_TYPES = [
  "مسلوق",
  "محمر",
  "مشوي",
  "مقلي",
  "على البخار",
  "بالفرن",
];

export interface AppDatabase {
  categories: Category[];
  meals: Meal[];
  customers: Customer[];
  subscriptions: Subscription[];
  quotas: SubscriptionQuota[];
  selections: MealSelection[];
  mealRequests: MealRequest[];
  renewalRequests: RenewalRequest[];
  complaints: CustomerComplaint[];
  promotions: Promotion[];
  taxInvoices: TaxInvoice[];
  receiptVouchers: ReceiptVoucher[];
  directSales: DirectSale[];
  externalDrivers?: ExternalDriver[];
  deliveryOrders?: DeliveryOrder[];
  driverSettlements?: DriverSettlement[];
  preparationTypes?: string[];
  hiddenPreparationTypes?: string[];
  categoryPreparationTypes?: Record<string, string[]>;
  preparationImages?: Record<string, string[]>;
  packages: SubscriptionPackage[];
  staff: StaffUser[];
  businessProfile: BusinessProfile;
  paymentGateway: PaymentGatewaySettings;
  themeSettings: ThemeSettings;
  restaurantWhatsapp: string;
  lastUpdatedAt: string;
  auditLogs?: AuditLogEntry[];
  otpPreviews?: OtpStaffPreview[];
}

export interface PublicCatalogPayload {
  categories: Category[];
  meals: Meal[];
  packages: SubscriptionPackage[];
  promotions: Promotion[];
  businessProfile: { sellerName: string; address: string };
  paymentGateway: {
    provider: PaymentGatewayProvider;
    mode: "sandbox" | "live";
    isEnabled: boolean;
  };
  themeSettings: ThemeSettings;
  restaurantWhatsapp: string;
  lastUpdatedAt: string;
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: "مدير النظام",
  cashier: "موظف اشتراكات",
  kitchen: "موظف مطبخ",
  driver: "موصل طلبات (سيارة المطعم)",
};

export const ROLE_PERMISSIONS: Record<
  StaffRole,
  {
    manageCatalog: boolean;
    managePackages: boolean;
    manageFinance: boolean;
    managePromotions: boolean;
    manageComplaints: boolean;
    editCustomerAndSub: boolean;
    createSubscription: boolean;
    recordMeal: boolean;
    manageDelivery: boolean;
    manageStaff: boolean;
  }
> = {
  admin: {
    manageCatalog: true,
    managePackages: true,
    manageFinance: true,
    managePromotions: true,
    manageComplaints: true,
    editCustomerAndSub: true,
    createSubscription: true,
    recordMeal: true,
    manageDelivery: true,
    manageStaff: true,
  },
  cashier: {
    manageCatalog: false,
    managePackages: true,
    manageFinance: true,
    managePromotions: false,
    manageComplaints: true,
    editCustomerAndSub: false,
    createSubscription: true,
    recordMeal: true,
    manageDelivery: true,
    manageStaff: false,
  },
  kitchen: {
    manageCatalog: false,
    managePackages: false,
    manageFinance: false,
    managePromotions: false,
    manageComplaints: false,
    editCustomerAndSub: false,
    createSubscription: false,
    recordMeal: true,
    manageDelivery: true,
    manageStaff: false,
  },
  driver: {
    manageCatalog: false,
    managePackages: false,
    manageFinance: false,
    managePromotions: false,
    manageComplaints: false,
    editCustomerAndSub: false,
    createSubscription: false,
    recordMeal: false,
    manageDelivery: true,
    manageStaff: false,
  },
};
