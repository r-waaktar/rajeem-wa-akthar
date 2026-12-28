-- ============================================================================
-- مخطط قاعدة بيانات تطبيق مطعم «رجيم وأكثر» - الإصدار الكامل المرن (Supabase / PostgreSQL)
-- يدعم سعة عالية، فهارس متعددة، مرونة JSONB، ومزامنة لحظية بين صفحة المشترك وصفحة المطعم
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. تصنيفات الوجبات
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. الوجبات
CREATE TABLE IF NOT EXISTS meals (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  default_weight_grams INTEGER NOT NULL DEFAULT 200 CHECK (default_weight_grams > 0),
  direct_price NUMERIC(10, 2) NOT NULL DEFAULT 35,
  description TEXT,
  image_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_meals_category ON meals(category_id);

-- 3. العملاء / المشتركون (مع حقل مرن extra_data للبيانات المستقبلية)
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  national_id TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  notes TEXT,
  image_url TEXT,
  extra_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_national_id ON customers(national_id);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(full_name);

-- 4. الاشتراكات (الحالية والسابقة)
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  package_name TEXT NOT NULL DEFAULT 'اشتراك مخصص',
  total_meals INTEGER NOT NULL CHECK (total_meals > 0),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'paused')),
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'paid' CHECK (payment_status IN ('paid', 'partial', 'unpaid')),
  discount_amount NUMERIC(10, 2),
  discount_label TEXT,
  created_by TEXT NOT NULL DEFAULT 'النظام',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_customer ON subscriptions(customer_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

-- 5. حصص الوجبات المسموحة لكل اشتراك
CREATE TABLE IF NOT EXISTS subscription_quotas (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  meal_id TEXT NOT NULL REFERENCES meals(id) ON DELETE RESTRICT,
  allowed_count INTEGER NOT NULL CHECK (allowed_count >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  weight_grams INTEGER NOT NULL DEFAULT 200 CHECK (weight_grams > 0),
  CONSTRAINT quota_not_exceeded CHECK (used_count <= allowed_count)
);
CREATE INDEX IF NOT EXISTS idx_quotas_subscription ON subscription_quotas(subscription_id);
CREATE INDEX IF NOT EXISTS idx_quotas_meal ON subscription_quotas(meal_id);

-- 6. سجل الوجبات المختارة / المصروفة
CREATE TABLE IF NOT EXISTS meal_selections (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  meal_id TEXT NOT NULL REFERENCES meals(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by TEXT NOT NULL DEFAULT 'النظام',
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_selections_subscription ON meal_selections(subscription_id);

-- 7. الباقات الجاهزة
CREATE TABLE IF NOT EXISTS subscription_packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  total_meals INTEGER NOT NULL CHECK (total_meals > 0),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  default_quotas JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 8. طلبات الوجبات من بوابة المشترك
CREATE TABLE IF NOT EXISTS meal_requests (
  id TEXT PRIMARY KEY,
  subscription_id TEXT NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  meal_id TEXT NOT NULL REFERENCES meals(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_meal_requests_status ON meal_requests(status);

-- 9. طلبات التسجيل والتجديد من بوابة المشترك
CREATE TABLE IF NOT EXISTS renewal_requests (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  package_id TEXT NOT NULL,
  package_name TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  duration_days INTEGER NOT NULL,
  is_new_customer BOOLEAN NOT NULL DEFAULT FALSE,
  new_customer_data JSONB,
  online_payment_ref TEXT,
  online_payment_method TEXT,
  online_paid_amount NUMERIC(10, 2),
  extra_data JSONB,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_renewal_requests_status ON renewal_requests(status);

-- 10. الشكاوى والاقتراحات وتقييم الحلول
CREATE TABLE IF NOT EXISTS complaints (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('complaint', 'suggestion', 'inquiry')),
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_progress', 'resolved')),
  staff_reply TEXT,
  replied_by TEXT,
  replied_at TIMESTAMPTZ,
  satisfaction_rating INTEGER,
  satisfaction_comment TEXT,
  rated_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_complaints_customer ON complaints(customer_id);

-- 11. العروض الترويجية
CREATE TABLE IF NOT EXISTS promotions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  description TEXT,
  coupon_code TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. الفواتير الضريبية (ZATCA)
CREATE TABLE IF NOT EXISTS tax_invoices (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  sale_type TEXT,
  subscription_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  package_name TEXT NOT NULL,
  items JSONB,
  subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  vat_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10, 2),
  discount_label TEXT,
  paid_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  remaining_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'paid',
  seller_name TEXT NOT NULL,
  vat_number TEXT NOT NULL,
  zatca_qr_base64 TEXT NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  issued_by TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON tax_invoices(customer_id);

-- 13. سندات القبض
CREATE TABLE IF NOT EXISTS receipt_vouchers (
  id TEXT PRIMARY KEY,
  voucher_number TEXT NOT NULL,
  invoice_id TEXT,
  subscription_id TEXT NOT NULL,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  notes TEXT,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  received_by TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vouchers_customer ON receipt_vouchers(customer_id);

-- 14. المبيعات المباشرة (الكاشير)
CREATE TABLE IF NOT EXISTS direct_sales (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL,
  sale_kind TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT,
  staff_name TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. الموظفون والصلاحيات
CREATE TABLE IF NOT EXISTS staff_users (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'cashier' CHECK (role IN ('admin', 'cashier', 'kitchen', 'driver')),
  pin_code TEXT NOT NULL DEFAULT '1111',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. الموصلين الخارجيين وطلبات التوصيل وتسويات الموصلين
CREATE TABLE IF NOT EXISTS external_drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  vehicle_info TEXT,
  default_fee_per_order NUMERIC(10, 2) NOT NULL DEFAULT 15,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  delivery_type TEXT NOT NULL CHECK (delivery_type IN ('internal', 'external')),
  internal_driver_id TEXT,
  internal_driver_name TEXT,
  vehicle_plate TEXT,
  external_driver_id TEXT,
  external_driver_name TEXT,
  external_driver_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  customer_delivery_fee NUMERIC(10, 2),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'out_for_delivery', 'delivered', 'delayed', 'returned')),
  delivery_notes TEXT,
  delivery_photo_url TEXT,
  delivered_at TIMESTAMPTZ,
  settled_at TIMESTAMPTZ,
  settlement_id TEXT,
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS driver_settlements (
  id TEXT PRIMARY KEY,
  settlement_number TEXT NOT NULL,
  external_driver_id TEXT NOT NULL,
  external_driver_name TEXT NOT NULL,
  order_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  orders_count INTEGER NOT NULL DEFAULT 0,
  total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  notes TEXT,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_by TEXT NOT NULL
);

-- 17. إعدادات النظام المرنة
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value_json JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- جدول الحالة الموحدة للمزامنة اللحظية الفورية بين جميع الأجهزة
CREATE TABLE IF NOT EXISTS app_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE app_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access to app_state" ON app_state;
DROP POLICY IF EXISTS "Service role only access to app_state" ON app_state;
CREATE POLICY "Service role only access to app_state"
  ON app_state
  FOR ALL
  TO service_role
  USING (TRUE)
  WITH CHECK (TRUE);

-- تفعيل المزامنة اللحظية (Realtime) للجداول التشغيلية
ALTER PUBLICATION supabase_realtime ADD TABLE categories, meals, customers, subscriptions, subscription_quotas, meal_selections, renewal_requests, meal_requests, complaints;
