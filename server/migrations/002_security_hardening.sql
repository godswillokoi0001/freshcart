-- FreshCart 002: security, identity, and data-integrity hardening.
-- This migration is idempotent and never deletes customer or order records.

-- ---------------------------------------------------------------------------
-- 1. Auth triggers: never trust client-supplied role metadata, never auto-verify
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created_before ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.handle_auth_user_profile()
RETURNS TRIGGER AS $$
DECLARE
  v_name TEXT;
  v_phone TEXT;
BEGIN
  -- New sign-ups are always customers. Privileged roles are granted explicitly
  -- by an administrator through the backend, never through signup metadata.
  v_name := COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1));
  v_phone := NEW.raw_user_meta_data->>'phone';

  INSERT INTO public.profiles (id, email, full_name, phone, role, status)
  VALUES (NEW.id, NEW.email, v_name, v_phone, 'customer', 'ACTIVE')
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, profiles.full_name),
      phone = COALESCE(EXCLUDED.phone, profiles.phone);
      -- role is intentionally NOT updated from client metadata

  INSERT INTO public.users (id, email, full_name, phone, role, status)
  VALUES (NEW.id, NEW.email, v_name, v_phone, 'customer', 'ACTIVE')
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      full_name = COALESCE(EXCLUDED.full_name, users.full_name),
      phone = COALESCE(EXCLUDED.phone, users.phone);
      -- role is intentionally NOT updated from client metadata

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created_after ON auth.users;
CREATE TRIGGER on_auth_user_created_after
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_auth_user_profile();

-- Authenticated users may not change their own role through Supabase.
REVOKE UPDATE (role, status) ON public.profiles FROM anon, authenticated;
REVOKE UPDATE (role, status) ON public.users FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Warehouse pick state: items start unpicked and must be explicitly resolved
-- ---------------------------------------------------------------------------
ALTER TABLE order_items ALTER COLUMN picked_status SET DEFAULT 'PENDING';
ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_picked_status_check;
ALTER TABLE order_items ADD CONSTRAINT order_items_picked_status_check
  CHECK (picked_status IN ('PENDING', 'PICKED', 'OUT_OF_STOCK', 'SUBSTITUTED'));

-- ---------------------------------------------------------------------------
-- 3. One default address per customer
-- ---------------------------------------------------------------------------
UPDATE addresses a
SET is_default = false
WHERE a.is_default = true
  AND a.id NOT IN (
    SELECT DISTINCT ON (user_id) id
    FROM addresses
    WHERE is_default = true
    ORDER BY user_id, created_at DESC
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_addresses_one_default_per_user
  ON addresses (user_id)
  WHERE is_default = true;

-- ---------------------------------------------------------------------------
-- 4. Verification code and coupon integrity
-- ---------------------------------------------------------------------------
ALTER TABLE verification_codes DROP CONSTRAINT IF EXISTS verification_codes_type_check;
ALTER TABLE verification_codes ADD CONSTRAINT verification_codes_type_check
  CHECK (type IN ('RESET_PASSWORD', 'LOGIN_OTP', 'SIGNUP_VERIFY'));

CREATE INDEX IF NOT EXISTS idx_verification_codes_email_type
  ON verification_codes (email, type, expires_at DESC);

CREATE INDEX IF NOT EXISTS idx_coupon_usage_coupon_user
  ON coupon_usage (coupon_id, user_id);

CREATE INDEX IF NOT EXISTS idx_reviews_product_user
  ON reviews (product_id, user_id);

-- ---------------------------------------------------------------------------
-- 5. Additional lookup indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_payments_order ON payments (order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order ON order_status_history (order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_delivery_status_history_delivery ON delivery_status_history (delivery_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_proof_of_delivery_rider ON proof_of_delivery (rider_id);
CREATE INDEX IF NOT EXISTS idx_orders_payment_reference ON orders (payment_reference);
CREATE INDEX IF NOT EXISTS idx_products_stock ON products (stock);

-- ---------------------------------------------------------------------------
-- 6. Row Level Security: least privilege for direct Supabase access
-- ---------------------------------------------------------------------------
ALTER TABLE proof_of_delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;

-- Helper predicate: is the current Supabase user staff?
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'super-admin', 'staff')
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Profiles: only the owner or staff can read; public directory removed.
DROP POLICY IF EXISTS "Users can view profiles" ON profiles;
DROP POLICY IF EXISTS "Users can view own profile or staff can view all" ON profiles;
CREATE POLICY "Users can view own profile or staff can view all" ON profiles
  FOR SELECT USING (auth.uid() = id OR public.is_staff());

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

-- Orders: customers own orders; riders only assigned orders; staff all.
DROP POLICY IF EXISTS "Users can view own orders" ON orders;
DROP POLICY IF EXISTS "Scoped order visibility" ON orders;
CREATE POLICY "Scoped order visibility" ON orders FOR SELECT USING (
  auth.uid() = customer_id
  OR auth.uid() = rider_id
  OR public.is_staff()
);

-- Order items and timelines follow the parent order.
DROP POLICY IF EXISTS "Order children visible with order" ON order_items;
CREATE POLICY "Order children visible with order" ON order_items FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM orders o
    WHERE o.id = order_items.order_id
      AND (o.customer_id = auth.uid() OR o.rider_id = auth.uid() OR public.is_staff())
  )
);

DROP POLICY IF EXISTS "Order timeline visible with order" ON order_timeline;
CREATE POLICY "Order timeline visible with order" ON order_timeline FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM orders o
    WHERE o.id = order_timeline.order_id
      AND (o.customer_id = auth.uid() OR o.rider_id = auth.uid() OR public.is_staff())
  )
);

DROP POLICY IF EXISTS "Order history visible with order" ON order_status_history;
CREATE POLICY "Order history visible with order" ON order_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM orders o
    WHERE o.id = order_status_history.order_id
      AND (o.customer_id = auth.uid() OR o.rider_id = auth.uid() OR public.is_staff())
  )
);

-- Proof of delivery: customer of the order, the assigned rider, or staff only.
DROP POLICY IF EXISTS "Proof of delivery restricted" ON proof_of_delivery;
CREATE POLICY "Proof of delivery restricted" ON proof_of_delivery FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM orders o
    WHERE o.id = proof_of_delivery.order_id
      AND (o.customer_id = auth.uid() OR o.rider_id = auth.uid() OR public.is_staff())
  )
);

-- Delivery assignments: assigned rider or staff.
DROP POLICY IF EXISTS "Delivery assignments scoped" ON delivery_assignments;
CREATE POLICY "Delivery assignments scoped" ON delivery_assignments FOR SELECT USING (
  rider_id = auth.uid() OR public.is_staff()
);

DROP POLICY IF EXISTS "Delivery history scoped" ON delivery_status_history;
CREATE POLICY "Delivery history scoped" ON delivery_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM delivery_assignments da
    WHERE da.id = delivery_status_history.delivery_id
      AND (da.rider_id = auth.uid() OR public.is_staff())
  )
);

-- Payments and coupon usage: never readable by anonymous clients.
DROP POLICY IF EXISTS "Payments visible to owner or staff" ON payments;
CREATE POLICY "Payments visible to owner or staff" ON payments FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM orders o
    WHERE o.id = payments.order_id AND (o.customer_id = auth.uid() OR public.is_staff())
  )
);

DROP POLICY IF EXISTS "Coupons public read" ON coupons;
CREATE POLICY "Coupons public read" ON coupons FOR SELECT USING (status = 'ACTIVE');

DROP POLICY IF EXISTS "Coupon usage restricted" ON coupon_usage;
CREATE POLICY "Coupon usage restricted" ON coupon_usage FOR SELECT USING (
  user_id = auth.uid() OR public.is_staff()
);

-- Audit logs: staff only.
DROP POLICY IF EXISTS "Audit logs staff only" ON audit_logs;
CREATE POLICY "Audit logs staff only" ON audit_logs FOR SELECT USING (public.is_staff());

-- Users table mirrors credentials and must never be readable through the anon key.
DROP POLICY IF EXISTS "Users table self only" ON users;
CREATE POLICY "Users table self only" ON users FOR SELECT USING (auth.uid() = id);

-- Reviews: inserts must be self-authored; edits/approval remain server-side.
DROP POLICY IF EXISTS "Users can insert reviews" ON reviews;
CREATE POLICY "Users can insert reviews" ON reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
