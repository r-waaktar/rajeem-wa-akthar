-- ============================================================================
-- مخطط قاعدة بيانات تطبيق مطعم «رجيم وأكثر» - الإصدار الأول (Supabase / PostgreSQL)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. تصنيفات الوجبات (مرنة وقابلة للإضافة والتعديل من لوحة التحكم)
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. الوجبات (مرتبطة بالتصنيف مع الوزن الافتراضي بالجرام)
CREATE TABLE IF NOT EXISTS meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  default_weight_grams INTEGER NOT NULL DEFAULT 200 CHECK (default_weight_grams > 0),
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. العملاء / المشتركون
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  national_id TEXT UNIQUE,
  phone TEXT NOT NULL UNIQUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT customer_identifier_check CHECK (national_id IS NOT NULL OR phone IS NOT NULL)
);

-- 4. الاشتراكات (الحالية والسابقة)
CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  package_name TEXT NOT NULL DEFAULT 'اشتراك مخصص',
  total_meals INTEGER NOT NULL CHECK (total_meals > 0),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'paused')),
  created_by TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. حصص الوجبات المسموحة لكل اشتراك (قلب نظام التحكم بالوجبات)
CREATE TABLE IF NOT EXISTS subscription_quotas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE RESTRICT,
  allowed_count INTEGER NOT NULL CHECK (allowed_count >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  weight_grams INTEGER NOT NULL DEFAULT 200 CHECK (weight_grams > 0),
  CONSTRAINT quota_not_exceeded CHECK (used_count <= allowed_count),
  UNIQUE (subscription_id, meal_id)
);

-- 6. سجل الوجبات المختارة / المصروفة
CREATE TABLE IF NOT EXISTS meal_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES subscriptions(id) ON DELETE CASCADE,
  meal_id UUID NOT NULL REFERENCES meals(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  selected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recorded_by TEXT NOT NULL DEFAULT 'النظام',
  notes TEXT
);

-- 7. الباقات الجاهزة (لتسهيل تجديد الاشتراك من تطبيق العملاء)
CREATE TABLE IF NOT EXISTS subscription_packages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  total_meals INTEGER NOT NULL CHECK (total_meals > 0),
  price NUMERIC(10, 2) NOT NULL DEFAULT 0,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. الموظفون والصلاحيات
CREATE TABLE IF NOT EXISTS staff_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'cashier' CHECK (role IN ('admin', 'cashier', 'kitchen')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- دالة ذرية لتسجيل وجبة ومنع تجاوز الحد المسموح حتى مع تعدد الأجهزة
CREATE OR REPLACE FUNCTION record_meal_selection(
  p_subscription_id UUID,
  p_meal_id UUID,
  p_quantity INTEGER DEFAULT 1,
  p_recorded_by TEXT DEFAULT 'موظف المطعم'
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_quota subscription_quotas%ROWTYPE;
  v_meal_name TEXT;
BEGIN
  SELECT name INTO v_meal_name FROM meals WHERE id = p_meal_id;

  SELECT * INTO v_quota
  FROM subscription_quotas
  WHERE subscription_id = p_subscription_id AND meal_id = p_meal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', 'هذه الوجبة غير مشمولة في باقة الاشتراك الحالية.'
    );
  END IF;

  IF v_quota.used_count + p_quantity > v_quota.allowed_count THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error', format('تم اكتمال الحد المسموح لوجبة "%s" (%s من %s). لا يمكن إضافة وجبة إضافية.', v_meal_name, v_quota.used_count, v_quota.allowed_count)
    );
  END IF;

  UPDATE subscription_quotas
  SET used_count = used_count + p_quantity
  WHERE id = v_quota.id;

  INSERT INTO meal_selections (subscription_id, meal_id, quantity, recorded_by)
  VALUES (p_subscription_id, p_meal_id, p_quantity, p_recorded_by);

  RETURN jsonb_build_object(
    'ok', TRUE,
    'used_count', v_quota.used_count + p_quantity,
    'allowed_count', v_quota.allowed_count
  );
END;
$$;

-- جدول الحالة الموحدة للمزامنة اللحظية الفورية بين جميع الأجهزة
CREATE TABLE IF NOT EXISTS app_state (
  id TEXT PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE app_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access to app_state" ON app_state;
CREATE POLICY "Allow full access to app_state"
  ON app_state
  FOR ALL
  USING (TRUE)
  WITH CHECK (TRUE);

-- تفعيل المزامنة اللحظية (Realtime) للجداول الأساسية
ALTER PUBLICATION supabase_realtime ADD TABLE categories, meals, customers, subscriptions, subscription_quotas, meal_selections, app_state;
