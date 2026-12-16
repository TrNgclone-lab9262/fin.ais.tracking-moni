-- ============================================================================
-- HOME MONI & PHU DONG SKYONE (v2.0) — CLOUD-FIRST + ADMIN APPROVAL SCHEMA
-- Copy and run this script in Supabase Dashboard -> SQL Editor.
-- 100% Idempotent & Backwards-Compatible: safe on both fresh & legacy DBs.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ============================================================================
-- 1. CORE TABLES: HOUSEHOLDS, HOUSEHOLD_MEMBERS, PROFILES (+ ADMIN APPROVAL)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT 'Tổ Ấm Home Moni',
  invite_code text NOT NULL UNIQUE,
  state_revision bigint NOT NULL DEFAULT 1,
  created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.household_members (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('OWNER', 'PARTNER')),
  member_slot text NOT NULL CHECK (member_slot IN ('HUSBAND', 'WIFE')),
  display_name text NOT NULL DEFAULT '',
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, user_id),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  display_name text NOT NULL DEFAULT '',
  avatar_url text,
  member_slot text NOT NULL DEFAULT 'HUSBAND' CHECK (member_slot IN ('HUSBAND', 'WIFE')),
  household_id uuid REFERENCES public.households(id) ON DELETE SET NULL,
  role text CHECK (role IN ('OWNER', 'PARTNER')),
  access_status text NOT NULL DEFAULT 'PENDING' CHECK (access_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED')),
  is_system_admin boolean NOT NULL DEFAULT false,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.households ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT 'Tổ Ấm Home Moni';
ALTER TABLE public.households ADD COLUMN IF NOT EXISTS invite_code text;
ALTER TABLE public.households ADD COLUMN IF NOT EXISTS state_revision bigint NOT NULL DEFAULT 1;
ALTER TABLE public.households ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.household_members ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.household_members ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'PARTNER';
ALTER TABLE public.household_members ADD COLUMN IF NOT EXISTS member_slot text NOT NULL DEFAULT 'HUSBAND';
ALTER TABLE public.household_members ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '';
ALTER TABLE public.household_members ADD COLUMN IF NOT EXISTS joined_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS display_name text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS member_slot text NOT NULL DEFAULT 'HUSBAND';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS access_status text NOT NULL DEFAULT 'PENDING';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_system_admin boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS approved_at timestamptz;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_access_status_check'
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_access_status_check
      CHECK (access_status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_household_members_user ON public.household_members(user_id);
CREATE INDEX IF NOT EXISTS idx_profiles_household_id ON public.profiles(household_id);
CREATE INDEX IF NOT EXISTS idx_profiles_access_status ON public.profiles(access_status);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  previous_status text NOT NULL,
  new_status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_user
  ON public.admin_audit_logs(target_user_id, created_at DESC);

-- ============================================================================
-- 2. SCOPED DATA TABLES (4 SUB-APPS: FINANCE, SKYONE, GOLD, INTERIOR)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.categories (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('INCOME', 'EXPENSE')),
  color text NOT NULL,
  icon text,
  is_default boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.accounts (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('BANK', 'CASH', 'E_WALLET', 'CREDIT_CARD')),
  owner text NOT NULL CHECK (owner IN ('HUSBAND', 'WIFE', 'SHARED')),
  is_salary_account boolean NOT NULL DEFAULT false,
  credit_limit numeric NOT NULL DEFAULT 0,
  statement_day int,
  due_day int,
  initial_balance numeric NOT NULL DEFAULT 0,
  current_balance numeric NOT NULL DEFAULT 0,
  account_number text,
  color text,
  icon text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.transactions (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  amount numeric NOT NULL,
  date text NOT NULL,
  type text NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'TRANSFER')),
  category_id text,
  account_id text NOT NULL,
  to_account_id text,
  member_id text NOT NULL CHECK (member_id IN ('HUSBAND', 'WIFE', 'SHARED')),
  scope text NOT NULL CHECK (scope IN ('FAMILY', 'PERSONAL')),
  note text,
  tag text DEFAULT 'NORMAL',
  created_at text NOT NULL DEFAULT (now()::text),
  updated_at text NOT NULL DEFAULT (now()::text),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.category_budgets (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  category_id text NOT NULL,
  month text NOT NULL,
  limit_amount numeric NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, category_id, month)
);

CREATE TABLE IF NOT EXISTS public.savings_goals (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  target_amount numeric NOT NULL,
  current_amount numeric NOT NULL DEFAULT 0,
  deadline text,
  icon text,
  is_completed boolean NOT NULL DEFAULT false,
  member_id text NOT NULL DEFAULT 'SHARED',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.debts (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('BORROW', 'LEND')),
  total_amount numeric NOT NULL,
  paid_amount numeric NOT NULL DEFAULT 0,
  interest_rate numeric NOT NULL DEFAULT 0,
  start_date text NOT NULL,
  due_date text NOT NULL,
  status text NOT NULL CHECK (status IN ('ACTIVE', 'PAID')),
  member_id text NOT NULL DEFAULT 'SHARED',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.investments (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('GOLD', 'SAVINGS', 'STOCK', 'OTHER')),
  amount numeric NOT NULL,
  current_value numeric,
  expected_profit_rate numeric NOT NULL DEFAULT 0,
  start_date text NOT NULL,
  status text NOT NULL CHECK (status IN ('ACTIVE', 'CLOSED')),
  member_id text NOT NULL DEFAULT 'SHARED',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.recurring_rules (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  amount numeric NOT NULL,
  type text NOT NULL CHECK (type IN ('INCOME', 'EXPENSE', 'TRANSFER')),
  category_id text NOT NULL,
  account_id text NOT NULL,
  to_account_id text,
  member_id text NOT NULL CHECK (member_id IN ('HUSBAND', 'WIFE', 'SHARED')),
  scope text NOT NULL CHECK (scope IN ('FAMILY', 'PERSONAL')),
  day_of_month int NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  auto_post boolean NOT NULL DEFAULT false,
  last_applied_month text,
  last_skipped_duplicate_month text,
  note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.savings_challenges (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL,
  name text NOT NULL,
  month text NOT NULL,
  target_amount numeric NOT NULL,
  manual_saved_amount numeric NOT NULL DEFAULT 0,
  tracking_mode text NOT NULL CHECK (tracking_mode IN ('AUTO_SURPLUS', 'MANUAL')),
  color text NOT NULL,
  member_id text DEFAULT 'SHARED',
  icon text,
  created_at text NOT NULL DEFAULT (now()::text),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.skyone_loans (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL DEFAULT 'skyone_default',
  contract_data jsonb NOT NULL,
  revision bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.gold_portfolios (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL DEFAULT 'gold_default',
  portfolio_data jsonb NOT NULL,
  revision bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.interior_studios (
  household_id uuid NOT NULL REFERENCES public.households(id) ON DELETE CASCADE,
  id text NOT NULL DEFAULT 'interior_a12a07',
  studio_data jsonb NOT NULL,
  revision bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (household_id, id)
);

CREATE TABLE IF NOT EXISTS public.household_settings (
  household_id uuid PRIMARY KEY REFERENCES public.households(id) ON DELETE CASCADE,
  theme_color text NOT NULL DEFAULT 'blue',
  currency text NOT NULL DEFAULT 'VND',
  notifications_enabled boolean NOT NULL DEFAULT true,
  husband_name text NOT NULL DEFAULT 'Thành viên 1',
  wife_name text NOT NULL DEFAULT 'Thành viên 2',
  shared_split_ratio_husband numeric NOT NULL DEFAULT 50,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- 3. SAFE LEGACY COLUMN UPGRADES
-- ============================================================================

ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_default boolean NOT NULL DEFAULT false;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;
ALTER TABLE public.categories ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS is_salary_account boolean NOT NULL DEFAULT false;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS credit_limit numeric NOT NULL DEFAULT 0;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS statement_day int;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS due_day int;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS initial_balance numeric NOT NULL DEFAULT 0;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS current_balance numeric NOT NULL DEFAULT 0;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS account_number text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS color text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE public.accounts ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS category_id text;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS to_account_id text;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS note text;
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS tag text DEFAULT 'NORMAL';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS created_at text NOT NULL DEFAULT (now()::text);
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS updated_at text NOT NULL DEFAULT (now()::text);

ALTER TABLE public.category_budgets ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.category_budgets ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS current_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS deadline text;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS is_completed boolean NOT NULL DEFAULT false;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS member_id text NOT NULL DEFAULT 'SHARED';
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS paid_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS interest_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS member_id text NOT NULL DEFAULT 'SHARED';
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.investments ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.investments ADD COLUMN IF NOT EXISTS current_value numeric;
ALTER TABLE public.investments ADD COLUMN IF NOT EXISTS expected_profit_rate numeric NOT NULL DEFAULT 0;
ALTER TABLE public.investments ADD COLUMN IF NOT EXISTS member_id text NOT NULL DEFAULT 'SHARED';
ALTER TABLE public.investments ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS to_account_id text;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS auto_post boolean NOT NULL DEFAULT false;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS last_applied_month text;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS last_skipped_duplicate_month text;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS note text;
ALTER TABLE public.recurring_rules ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS manual_saved_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS tracking_mode text NOT NULL DEFAULT 'AUTO_SURPLUS';
ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS member_id text DEFAULT 'SHARED';
ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS created_at text NOT NULL DEFAULT (now()::text);
ALTER TABLE public.savings_challenges ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.skyone_loans ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.skyone_loans ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 1;
ALTER TABLE public.skyone_loans ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.gold_portfolios ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.gold_portfolios ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 1;
ALTER TABLE public.gold_portfolios ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.interior_studios ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.interior_studios ADD COLUMN IF NOT EXISTS revision bigint NOT NULL DEFAULT 1;
ALTER TABLE public.interior_studios ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS theme_color text NOT NULL DEFAULT 'blue';
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'VND';
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS notifications_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS husband_name text NOT NULL DEFAULT 'Thành viên 1';
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS wife_name text NOT NULL DEFAULT 'Thành viên 2';
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS shared_split_ratio_husband numeric NOT NULL DEFAULT 50;
ALTER TABLE public.household_settings ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

DO $$
DECLARE
  t text;
  has_user_id boolean;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'categories',
    'accounts',
    'transactions',
    'category_budgets',
    'savings_goals',
    'debts',
    'investments',
    'recurring_rules',
    'savings_challenges',
    'skyone_loans',
    'gold_portfolios',
    'interior_studios',
    'household_settings'
  ]
  LOOP
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = t AND column_name = 'user_id'
    ) INTO has_user_id;

    IF has_user_id THEN
      EXECUTE format(
        'UPDATE public.%I tbl SET household_id = hm.household_id FROM public.household_members hm WHERE tbl.household_id IS NULL AND tbl.user_id = hm.user_id;',
        t
      );
    END IF;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_categories_hh_id ON public.categories(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_accounts_hh_id ON public.accounts(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_transactions_hh_id ON public.transactions(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_category_budgets_hh_cat_month ON public.category_budgets(household_id, category_id, month);
CREATE UNIQUE INDEX IF NOT EXISTS uq_savings_goals_hh_id ON public.savings_goals(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_debts_hh_id ON public.debts(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_investments_hh_id ON public.investments(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_recurring_rules_hh_id ON public.recurring_rules(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_savings_challenges_hh_id ON public.savings_challenges(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_skyone_loans_hh_id ON public.skyone_loans(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_gold_portfolios_hh_id ON public.gold_portfolios(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_interior_studios_hh_id ON public.interior_studios(household_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_household_settings_hh ON public.household_settings(household_id);

CREATE INDEX IF NOT EXISTS idx_transactions_hh_date ON public.transactions(household_id, date DESC);

-- ============================================================================
-- 4. PROFILE AUTO-PROVISION TRIGGER & SAFE LEGACY BACKFILL
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user_profile()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_slot text;
  v_name text;
BEGIN
  v_slot := CASE
    WHEN upper(coalesce(NEW.raw_user_meta_data ->> 'member_slot', '')) IN ('HUSBAND', 'WIFE')
      THEN upper(NEW.raw_user_meta_data ->> 'member_slot')
    ELSE 'HUSBAND'
  END;

  v_name := coalesce(
    nullif(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    split_part(coalesce(NEW.email, ''), '@', 1),
    ''
  );

  -- Bảo mật: không tự động phong Admin hay tự động APPROVED người dùng đầu tiên ở DB.
  -- Quyền System Admin chỉ được cấp thông qua backend /api/admin/claim-status khi khớp APP_ADMIN_EMAIL.
  INSERT INTO public.profiles (
    id,
    email,
    display_name,
    member_slot,
    access_status,
    is_system_admin,
    approved_at
  )
  VALUES (
    NEW.id,
    NEW.email,
    v_name,
    v_slot,
    'PENDING',
    false,
    NULL
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        display_name = CASE
          WHEN nullif(trim(public.profiles.display_name), '') IS NULL THEN EXCLUDED.display_name
          ELSE public.profiles.display_name
        END,
        member_slot = coalesce(nullif(public.profiles.member_slot, ''), EXCLUDED.member_slot),
        updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_profile();

-- Backfill existing users safely WITHOUT auto-promoting anyone to is_system_admin.
WITH ranked_users AS (
  SELECT
    u.id,
    u.email,
    coalesce(nullif(hm.display_name, ''), split_part(coalesce(u.email, ''), '@', 1), '') AS display_name,
    coalesce(hm.member_slot, 'HUSBAND') AS member_slot,
    hm.household_id,
    hm.role,
    hm.joined_at
  FROM auth.users u
  LEFT JOIN public.household_members hm ON hm.user_id = u.id
)
INSERT INTO public.profiles (
  id,
  email,
  display_name,
  member_slot,
  household_id,
  role,
  access_status,
  is_system_admin,
  approved_at
)
SELECT
  ru.id,
  ru.email,
  ru.display_name,
  ru.member_slot,
  ru.household_id,
  ru.role,
  CASE WHEN ru.household_id IS NOT NULL THEN 'APPROVED' ELSE 'PENDING' END,
  false,
  CASE WHEN ru.household_id IS NOT NULL THEN coalesce(ru.joined_at, now()) ELSE NULL END
FROM ranked_users ru
ON CONFLICT (id) DO UPDATE
  SET email = coalesce(EXCLUDED.email, public.profiles.email),
      household_id = coalesce(public.profiles.household_id, EXCLUDED.household_id),
      role = coalesce(public.profiles.role, EXCLUDED.role),
      access_status = CASE
        WHEN public.profiles.access_status IN ('REJECTED', 'SUSPENDED') THEN public.profiles.access_status
        WHEN public.profiles.is_system_admin = true THEN 'APPROVED'
        WHEN coalesce(public.profiles.household_id, EXCLUDED.household_id) IS NOT NULL THEN 'APPROVED'
        ELSE public.profiles.access_status
      END,
      approved_at = coalesce(public.profiles.approved_at, EXCLUDED.approved_at);

-- ============================================================================
-- 5. NON-RECURSIVE RLS HELPERS & HOUSEHOLD + ADMIN APPROVAL RPC FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_household_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    (SELECT p.household_id FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1),
    (SELECT hm.household_id FROM public.household_members hm WHERE hm.user_id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_household_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1),
    (SELECT hm.role FROM public.household_members hm WHERE hm.user_id = auth.uid() LIMIT 1)
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_access_status()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    (SELECT p.access_status FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1),
    'PENDING'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_is_system_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    (SELECT p.is_system_admin FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1),
    false
  );
$$;

CREATE OR REPLACE FUNCTION public.current_user_approved_by()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.approved_by FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.current_user_approved_at()
RETURNS timestamptz
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p.approved_at FROM public.profiles p WHERE p.id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_approved_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.access_status = 'APPROVED'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_household_member(p_household_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.is_approved_user()
  AND (
    EXISTS (
      SELECT 1
      FROM public.household_members hm
      WHERE hm.household_id = p_household_id
        AND hm.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.household_id = p_household_id
    )
  );
$$;

CREATE TABLE IF NOT EXISTS public.household_join_attempts (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_household_join_attempts_user_time
  ON public.household_join_attempts(user_id, attempted_at DESC);

ALTER TABLE public.household_join_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.household_join_attempts FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.generate_household_invite_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := gen_random_bytes(8);
  part1 text := '';
  part2 text := '';
  i int;
BEGIN
  FOR i IN 0..3 LOOP
    part1 := part1 || substr(chars, (get_byte(bytes, i) % length(chars)) + 1, 1);
  END LOOP;
  FOR i IN 4..7 LOOP
    part2 := part2 || substr(chars, (get_byte(bytes, i) % length(chars)) + 1, 1);
  END LOOP;
  RETURN 'MONI-' || part1 || '-' || part2;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_household(
  p_name text DEFAULT 'Tổ Ấm Home Moni',
  p_member_slot text DEFAULT 'HUSBAND',
  p_display_name text DEFAULT ''
)
RETURNS public.households
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_existing public.households;
  v_code text;
  v_household public.households;
  v_slot text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập trước khi tạo Tổ ấm.';
  END IF;

  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Tài khoản của bạn chưa được Quản trị viên phê duyệt quyền sử dụng.';
  END IF;

  v_slot := CASE WHEN p_member_slot IN ('HUSBAND', 'WIFE') THEN p_member_slot ELSE 'HUSBAND' END;

  SELECT h.* INTO v_existing
  FROM public.households h
  JOIN public.household_members hm ON hm.household_id = h.id
  WHERE hm.user_id = v_uid
  LIMIT 1;

  IF v_existing.id IS NOT NULL THEN
    RETURN v_existing;
  END IF;

  LOOP
    v_code := public.generate_household_invite_code();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.households WHERE invite_code = v_code);
  END LOOP;

  INSERT INTO public.households (name, invite_code, created_by)
  VALUES (coalesce(nullif(trim(p_name), ''), 'Tổ Ấm Home Moni'), v_code, v_uid)
  RETURNING * INTO v_household;

  INSERT INTO public.household_members (household_id, user_id, role, member_slot, display_name)
  VALUES (
    v_household.id,
    v_uid,
    'OWNER',
    v_slot,
    coalesce(nullif(trim(p_display_name), ''), CASE WHEN v_slot = 'HUSBAND' THEN 'Thành viên 1' ELSE 'Thành viên 2' END)
  );

  INSERT INTO public.profiles (id, email, display_name, member_slot, household_id, role, updated_at)
  VALUES (
    v_uid,
    (SELECT u.email FROM auth.users u WHERE u.id = v_uid),
    coalesce(nullif(trim(p_display_name), ''), CASE WHEN v_slot = 'HUSBAND' THEN 'Thành viên 1' ELSE 'Thành viên 2' END),
    v_slot,
    v_household.id,
    'OWNER',
    now()
  )
  ON CONFLICT (id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        member_slot = EXCLUDED.member_slot,
        household_id = EXCLUDED.household_id,
        role = EXCLUDED.role,
        updated_at = now();

  RETURN v_household;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_household_by_code(
  p_invite_code text,
  p_member_slot text DEFAULT 'WIFE',
  p_display_name text DEFAULT ''
)
RETURNS public.households
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_clean_code text := upper(regexp_replace(trim(coalesce(p_invite_code, '')), '\s+', '', 'g'));
  v_household public.households;
  v_member_count int;
  v_slot text;
  v_recent_failures int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Bạn cần đăng nhập trước khi tham gia Tổ ấm.';
  END IF;

  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Tài khoản của bạn chưa được Quản trị viên phê duyệt quyền sử dụng.';
  END IF;

  DELETE FROM public.household_join_attempts
  WHERE attempted_at < now() - interval '24 hours';

  SELECT count(*) INTO v_recent_failures
  FROM public.household_join_attempts
  WHERE user_id = v_uid
    AND attempted_at > now() - interval '15 minutes';

  IF v_recent_failures >= 5 THEN
    RAISE EXCEPTION 'Bạn đã nhập sai mã mời quá nhiều lần. Vui lòng thử lại sau 15 phút.';
  END IF;

  IF length(v_clean_code) < 8 THEN
    INSERT INTO public.household_join_attempts (user_id) VALUES (v_uid);
    RAISE EXCEPTION 'Mã mời gia đình không hợp lệ hoặc đã hết hạn.';
  END IF;

  SELECT * INTO v_household
  FROM public.households
  WHERE upper(replace(invite_code, '-', '')) = upper(replace(v_clean_code, '-', ''))
  LIMIT 1;

  IF v_household.id IS NULL THEN
    INSERT INTO public.household_join_attempts (user_id) VALUES (v_uid);
    RAISE EXCEPTION 'Mã mời gia đình không hợp lệ hoặc đã hết hạn.';
  END IF;

  DELETE FROM public.household_join_attempts WHERE user_id = v_uid;

  IF EXISTS (
    SELECT 1 FROM public.household_members
    WHERE user_id = v_uid AND household_id = v_household.id
  ) THEN
    RETURN v_household;
  END IF;

  IF EXISTS (SELECT 1 FROM public.household_members WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'Tài khoản này đang thuộc một Tổ ấm khác. Hãy rời Tổ ấm hiện tại trước.';
  END IF;

  SELECT count(*) INTO v_member_count
  FROM public.household_members
  WHERE household_id = v_household.id;

  IF v_member_count >= 4 THEN
    RAISE EXCEPTION 'Tổ ấm đã đạt giới hạn thiết bị/thành viên tối đa.';
  END IF;

  v_slot := CASE WHEN p_member_slot IN ('HUSBAND', 'WIFE') THEN p_member_slot ELSE 'WIFE' END;

  INSERT INTO public.household_members (household_id, user_id, role, member_slot, display_name)
  VALUES (
    v_household.id,
    v_uid,
    'PARTNER',
    v_slot,
    coalesce(nullif(trim(p_display_name), ''), CASE WHEN v_slot = 'HUSBAND' THEN 'Thành viên 1' ELSE 'Thành viên 2' END)
  );

  INSERT INTO public.profiles (id, email, display_name, member_slot, household_id, role, updated_at)
  VALUES (
    v_uid,
    (SELECT u.email FROM auth.users u WHERE u.id = v_uid),
    coalesce(nullif(trim(p_display_name), ''), CASE WHEN v_slot = 'HUSBAND' THEN 'Thành viên 1' ELSE 'Thành viên 2' END),
    v_slot,
    v_household.id,
    'PARTNER',
    now()
  )
  ON CONFLICT (id) DO UPDATE
    SET display_name = EXCLUDED.display_name,
        member_slot = EXCLUDED.member_slot,
        household_id = EXCLUDED.household_id,
        role = EXCLUDED.role,
        updated_at = now();

  RETURN v_household;
END;
$$;

CREATE OR REPLACE FUNCTION public.regenerate_invite_code(p_household_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_new_code text;
BEGIN
  IF v_uid IS NULL OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.household_members
    WHERE household_id = p_household_id AND user_id = v_uid AND role = 'OWNER'
  ) THEN
    RAISE EXCEPTION 'Chỉ chủ Tổ ấm mới có quyền đổi mã mời.';
  END IF;

  LOOP
    v_new_code := public.generate_household_invite_code();
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.households WHERE invite_code = v_new_code);
  END LOOP;

  UPDATE public.households SET invite_code = v_new_code WHERE id = p_household_id;
  RETURN v_new_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.leave_household(p_household_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_remaining int;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  DELETE FROM public.household_members
  WHERE household_id = p_household_id AND user_id = v_uid;

  UPDATE public.profiles
  SET household_id = NULL,
      role = NULL,
      updated_at = now()
  WHERE id = v_uid AND household_id = p_household_id;

  SELECT count(*) INTO v_remaining
  FROM public.household_members
  WHERE household_id = p_household_id;

  IF v_remaining = 0 THEN
    DELETE FROM public.households WHERE id = p_household_id;
  END IF;
END;
$$;

-- ADMIN APPROVAL CONSOLE RPCS (STRICTLY SECURITY DEFINER + VERIFIED ADMIN)

CREATE OR REPLACE FUNCTION public.admin_list_access_requests()
RETURNS TABLE (
  id uuid,
  email text,
  display_name text,
  member_slot text,
  household_id uuid,
  role text,
  access_status text,
  is_system_admin boolean,
  approved_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT public.current_user_is_system_admin() OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Chỉ Quản trị viên hệ thống mới có quyền xem danh sách yêu cầu truy cập.';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.email,
    p.display_name,
    p.member_slot,
    p.household_id,
    p.role,
    p.access_status,
    p.is_system_admin,
    p.approved_at,
    p.created_at
  FROM public.profiles p
  ORDER BY
    CASE p.access_status
      WHEN 'PENDING' THEN 0
      WHEN 'APPROVED' THEN 1
      WHEN 'SUSPENDED' THEN 2
      ELSE 3
    END,
    p.created_at DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_user_access_status(
  p_target_user_id uuid,
  p_status text
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_status text := upper(trim(coalesce(p_status, '')));
  v_target public.profiles;
  v_updated public.profiles;
BEGIN
  IF v_uid IS NULL OR NOT public.current_user_is_system_admin() OR NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'Chỉ Quản trị viên hệ thống mới có quyền phê duyệt hoặc thu hồi quyền.';
  END IF;

  IF v_status NOT IN ('PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED') THEN
    RAISE EXCEPTION 'Trạng thái phê duyệt không hợp lệ: %', p_status;
  END IF;

  IF p_target_user_id = v_uid AND v_status <> 'APPROVED' THEN
    RAISE EXCEPTION 'Quản trị viên không thể tự thu hồi quyền của chính mình.';
  END IF;

  SELECT * INTO v_target FROM public.profiles WHERE id = p_target_user_id LIMIT 1;
  IF v_target.id IS NULL THEN
    RAISE EXCEPTION 'Không tìm thấy tài khoản mục tiêu.';
  END IF;

  IF v_target.is_system_admin = true AND v_status <> 'APPROVED' THEN
    RAISE EXCEPTION 'Không thể khóa tài khoản Quản trị viên hệ thống.';
  END IF;

  UPDATE public.profiles
  SET access_status = v_status,
      approved_by = CASE WHEN v_status = 'APPROVED' THEN v_uid ELSE approved_by END,
      approved_at = CASE WHEN v_status = 'APPROVED' THEN coalesce(approved_at, now()) ELSE approved_at END,
      updated_at = now()
  WHERE id = p_target_user_id
  RETURNING * INTO v_updated;

  INSERT INTO public.admin_audit_logs (
    actor_user_id,
    target_user_id,
    action,
    previous_status,
    new_status
  )
  VALUES (
    v_uid,
    p_target_user_id,
    'SET_ACCESS_STATUS',
    v_target.access_status,
    v_status
  );

  RETURN v_updated;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_initial_admin_if_eligible()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Bảo mật: RPC phía client không bao giờ tự phong quyền is_system_admin.
  -- Chỉ trả về hồ sơ hiện tại; việc phong System Admin được kiểm tra ở backend /api/admin/claim-status qua APP_ADMIN_EMAIL.
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid LIMIT 1;
  RETURN v_profile;
END;
$$;

CREATE OR REPLACE FUNCTION public.merge_household_state(
  p_household_id uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_state_rev bigint := 1;
  v_skyone_rev bigint := NULL;
  v_gold_rev bigint := NULL;
  v_interior_rev bigint := NULL;
  v_skyone jsonb;
  v_gold jsonb;
  v_interior jsonb;
  v_settings jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_approved_user() OR NOT public.is_household_member(p_household_id) THEN
    RAISE EXCEPTION 'Không có quyền đồng bộ dữ liệu cho Tổ ấm này.';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Dữ liệu đồng bộ không hợp lệ.';
  END IF;

  -- Non-destructive ACID Upsert Merge: chỉ ghi đè bản ghi nếu phía gửi có updated_at >= remote
  IF jsonb_typeof(p_payload->'categories') = 'array' AND jsonb_array_length(p_payload->'categories') > 0 THEN
    INSERT INTO public.categories (
      household_id, id, name, type, color, icon, is_default, is_hidden, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.color,
      x.icon,
      coalesce(x.is_default, false),
      coalesce(x.is_hidden, false),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'categories') AS x(
      id text,
      name text,
      type text,
      color text,
      icon text,
      is_default boolean,
      is_hidden boolean,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          type = EXCLUDED.type,
          color = EXCLUDED.color,
          icon = EXCLUDED.icon,
          is_default = EXCLUDED.is_default,
          is_hidden = EXCLUDED.is_hidden,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.categories.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'accounts') = 'array' AND jsonb_array_length(p_payload->'accounts') > 0 THEN
    INSERT INTO public.accounts (
      household_id, id, name, type, owner, is_salary_account, credit_limit,
      statement_day, due_day, initial_balance, current_balance, account_number,
      color, icon, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.owner,
      coalesce(x.is_salary_account, false),
      coalesce(x.credit_limit, 0),
      x.statement_day,
      x.due_day,
      coalesce(x.initial_balance, 0),
      coalesce(x.current_balance, 0),
      x.account_number,
      x.color,
      x.icon,
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'accounts') AS x(
      id text,
      name text,
      type text,
      owner text,
      is_salary_account boolean,
      credit_limit numeric,
      statement_day int,
      due_day int,
      initial_balance numeric,
      current_balance numeric,
      account_number text,
      color text,
      icon text,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          type = EXCLUDED.type,
          owner = EXCLUDED.owner,
          is_salary_account = EXCLUDED.is_salary_account,
          credit_limit = EXCLUDED.credit_limit,
          statement_day = EXCLUDED.statement_day,
          due_day = EXCLUDED.due_day,
          initial_balance = EXCLUDED.initial_balance,
          current_balance = EXCLUDED.current_balance,
          account_number = EXCLUDED.account_number,
          color = EXCLUDED.color,
          icon = EXCLUDED.icon,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.accounts.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'transactions') = 'array' AND jsonb_array_length(p_payload->'transactions') > 0 THEN
    INSERT INTO public.transactions (
      household_id, id, amount, date, type, category_id, account_id,
      to_account_id, member_id, scope, note, tag, created_at, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.amount,
      x.date,
      x.type,
      x.category_id,
      x.account_id,
      x.to_account_id,
      x.member_id,
      x.scope,
      x.note,
      coalesce(x.tag, 'NORMAL'),
      coalesce(nullif(x.created_at, ''), now()::text),
      coalesce(nullif(x.updated_at, ''), now()::text)
    FROM jsonb_to_recordset(p_payload->'transactions') AS x(
      id text,
      amount numeric,
      date text,
      type text,
      category_id text,
      account_id text,
      to_account_id text,
      member_id text,
      scope text,
      note text,
      tag text,
      created_at text,
      updated_at text
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET amount = EXCLUDED.amount,
          date = EXCLUDED.date,
          type = EXCLUDED.type,
          category_id = EXCLUDED.category_id,
          account_id = EXCLUDED.account_id,
          to_account_id = EXCLUDED.to_account_id,
          member_id = EXCLUDED.member_id,
          scope = EXCLUDED.scope,
          note = EXCLUDED.note,
          tag = EXCLUDED.tag,
          updated_at = EXCLUDED.updated_at
      WHERE coalesce(nullif(EXCLUDED.updated_at, ''), '') >= coalesce(nullif(public.transactions.updated_at, ''), '');
  END IF;

  IF jsonb_typeof(p_payload->'budgets') = 'array' AND jsonb_array_length(p_payload->'budgets') > 0 THEN
    INSERT INTO public.category_budgets (
      household_id, category_id, month, limit_amount, updated_at
    )
    SELECT
      p_household_id,
      x.category_id,
      x.month,
      x.limit_amount,
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'budgets') AS x(
      category_id text,
      month text,
      limit_amount numeric,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, category_id, month) DO UPDATE
      SET limit_amount = EXCLUDED.limit_amount,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.category_budgets.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'goals') = 'array' AND jsonb_array_length(p_payload->'goals') > 0 THEN
    INSERT INTO public.savings_goals (
      household_id, id, name, target_amount, current_amount, deadline,
      icon, is_completed, member_id, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.target_amount,
      coalesce(x.current_amount, 0),
      x.deadline,
      x.icon,
      coalesce(x.is_completed, false),
      coalesce(x.member_id, 'SHARED'),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'goals') AS x(
      id text,
      name text,
      target_amount numeric,
      current_amount numeric,
      deadline text,
      icon text,
      is_completed boolean,
      member_id text,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          target_amount = EXCLUDED.target_amount,
          current_amount = EXCLUDED.current_amount,
          deadline = EXCLUDED.deadline,
          icon = EXCLUDED.icon,
          is_completed = EXCLUDED.is_completed,
          member_id = EXCLUDED.member_id,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.savings_goals.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'debts') = 'array' AND jsonb_array_length(p_payload->'debts') > 0 THEN
    INSERT INTO public.debts (
      household_id, id, name, type, total_amount, paid_amount, interest_rate,
      start_date, due_date, status, member_id, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.total_amount,
      coalesce(x.paid_amount, 0),
      coalesce(x.interest_rate, 0),
      x.start_date,
      x.due_date,
      coalesce(x.status, 'ACTIVE'),
      coalesce(x.member_id, 'SHARED'),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'debts') AS x(
      id text,
      name text,
      type text,
      total_amount numeric,
      paid_amount numeric,
      interest_rate numeric,
      start_date text,
      due_date text,
      status text,
      member_id text,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          type = EXCLUDED.type,
          total_amount = EXCLUDED.total_amount,
          paid_amount = EXCLUDED.paid_amount,
          interest_rate = EXCLUDED.interest_rate,
          start_date = EXCLUDED.start_date,
          due_date = EXCLUDED.due_date,
          status = EXCLUDED.status,
          member_id = EXCLUDED.member_id,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.debts.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'investments') = 'array' AND jsonb_array_length(p_payload->'investments') > 0 THEN
    INSERT INTO public.investments (
      household_id, id, name, type, amount, current_value, expected_profit_rate,
      start_date, status, member_id, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.amount,
      x.current_value,
      coalesce(x.expected_profit_rate, 0),
      x.start_date,
      coalesce(x.status, 'ACTIVE'),
      coalesce(x.member_id, 'SHARED'),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'investments') AS x(
      id text,
      name text,
      type text,
      amount numeric,
      current_value numeric,
      expected_profit_rate numeric,
      start_date text,
      status text,
      member_id text,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          type = EXCLUDED.type,
          amount = EXCLUDED.amount,
          current_value = EXCLUDED.current_value,
          expected_profit_rate = EXCLUDED.expected_profit_rate,
          start_date = EXCLUDED.start_date,
          status = EXCLUDED.status,
          member_id = EXCLUDED.member_id,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.investments.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'recurringRules') = 'array' AND jsonb_array_length(p_payload->'recurringRules') > 0 THEN
    INSERT INTO public.recurring_rules (
      household_id, id, name, amount, type, category_id, account_id,
      to_account_id, member_id, scope, day_of_month, is_active, auto_post,
      last_applied_month, last_skipped_duplicate_month, note, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.amount,
      x.type,
      x.category_id,
      x.account_id,
      x.to_account_id,
      x.member_id,
      x.scope,
      x.day_of_month,
      coalesce(x.is_active, true),
      coalesce(x.auto_post, false),
      x.last_applied_month,
      x.last_skipped_duplicate_month,
      x.note,
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'recurringRules') AS x(
      id text,
      name text,
      amount numeric,
      type text,
      category_id text,
      account_id text,
      to_account_id text,
      member_id text,
      scope text,
      day_of_month int,
      is_active boolean,
      auto_post boolean,
      last_applied_month text,
      last_skipped_duplicate_month text,
      note text,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          amount = EXCLUDED.amount,
          type = EXCLUDED.type,
          category_id = EXCLUDED.category_id,
          account_id = EXCLUDED.account_id,
          to_account_id = EXCLUDED.to_account_id,
          member_id = EXCLUDED.member_id,
          scope = EXCLUDED.scope,
          day_of_month = EXCLUDED.day_of_month,
          is_active = EXCLUDED.is_active,
          auto_post = EXCLUDED.auto_post,
          last_applied_month = EXCLUDED.last_applied_month,
          last_skipped_duplicate_month = EXCLUDED.last_skipped_duplicate_month,
          note = EXCLUDED.note,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.recurring_rules.updated_at;
  END IF;

  IF jsonb_typeof(p_payload->'savingsChallenges') = 'array' AND jsonb_array_length(p_payload->'savingsChallenges') > 0 THEN
    INSERT INTO public.savings_challenges (
      household_id, id, name, month, target_amount, manual_saved_amount,
      tracking_mode, color, member_id, icon, created_at, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.month,
      x.target_amount,
      coalesce(x.manual_saved_amount, 0),
      coalesce(x.tracking_mode, 'AUTO_SURPLUS'),
      coalesce(x.color, '#0ea5e9'),
      coalesce(x.member_id, 'SHARED'),
      x.icon,
      coalesce(x.created_at, now()::text),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'savingsChallenges') AS x(
      id text,
      name text,
      month text,
      target_amount numeric,
      manual_saved_amount numeric,
      tracking_mode text,
      color text,
      member_id text,
      icon text,
      created_at text,
      updated_at timestamptz
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET name = EXCLUDED.name,
          month = EXCLUDED.month,
          target_amount = EXCLUDED.target_amount,
          manual_saved_amount = EXCLUDED.manual_saved_amount,
          tracking_mode = EXCLUDED.tracking_mode,
          color = EXCLUDED.color,
          member_id = EXCLUDED.member_id,
          icon = EXCLUDED.icon,
          updated_at = EXCLUDED.updated_at
      WHERE EXCLUDED.updated_at >= public.savings_challenges.updated_at;
  END IF;

  v_settings := p_payload->'settings';
  IF jsonb_typeof(v_settings) = 'object' THEN
    INSERT INTO public.household_settings (
      household_id, theme_color, currency, notifications_enabled,
      husband_name, wife_name, shared_split_ratio_husband, updated_at
    )
    VALUES (
      p_household_id,
      coalesce(v_settings->>'theme_color', 'blue'),
      coalesce(v_settings->>'currency', 'VND'),
      coalesce((v_settings->>'notifications_enabled')::boolean, true),
      coalesce(nullif(v_settings->>'husband_name', ''), 'Thành viên 1'),
      coalesce(nullif(v_settings->>'wife_name', ''), 'Thành viên 2'),
      coalesce((v_settings->>'shared_split_ratio_husband')::numeric, 50),
      now()
    )
    ON CONFLICT (household_id) DO UPDATE
      SET theme_color = EXCLUDED.theme_color,
          currency = EXCLUDED.currency,
          notifications_enabled = EXCLUDED.notifications_enabled,
          husband_name = EXCLUDED.husband_name,
          wife_name = EXCLUDED.wife_name,
          shared_split_ratio_husband = EXCLUDED.shared_split_ratio_husband,
          updated_at = now();
  END IF;

  v_skyone := p_payload->'skyoneLoan';
  IF jsonb_typeof(v_skyone) = 'object' AND v_skyone ? 'contract_data' THEN
    INSERT INTO public.skyone_loans (household_id, id, contract_data, updated_at)
    VALUES (
      p_household_id,
      coalesce(nullif(v_skyone->>'id', ''), 'skyone_default'),
      v_skyone->'contract_data',
      now()
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET contract_data = EXCLUDED.contract_data,
          updated_at = now()
      WHERE coalesce(EXCLUDED.contract_data->>'updatedAt', '') >= coalesce(public.skyone_loans.contract_data->>'updatedAt', '');

    SELECT revision INTO v_skyone_rev
    FROM public.skyone_loans
    WHERE household_id = p_household_id AND id = coalesce(nullif(v_skyone->>'id', ''), 'skyone_default')
    LIMIT 1;
  END IF;

  v_gold := p_payload->'goldPortfolio';
  IF jsonb_typeof(v_gold) = 'object' AND v_gold ? 'portfolio_data' THEN
    INSERT INTO public.gold_portfolios (household_id, id, portfolio_data, updated_at)
    VALUES (
      p_household_id,
      coalesce(nullif(v_gold->>'id', ''), 'gold_default'),
      v_gold->'portfolio_data',
      now()
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET portfolio_data = EXCLUDED.portfolio_data,
          updated_at = now()
      WHERE coalesce(EXCLUDED.portfolio_data->>'updatedAt', '') >= coalesce(public.gold_portfolios.portfolio_data->>'updatedAt', '');

    SELECT revision INTO v_gold_rev
    FROM public.gold_portfolios
    WHERE household_id = p_household_id AND id = coalesce(nullif(v_gold->>'id', ''), 'gold_default')
    LIMIT 1;
  END IF;

  v_interior := p_payload->'interiorStudio';
  IF jsonb_typeof(v_interior) = 'object' AND v_interior ? 'studio_data' THEN
    INSERT INTO public.interior_studios (household_id, id, studio_data, updated_at)
    VALUES (
      p_household_id,
      coalesce(nullif(v_interior->>'id', ''), 'interior_a12a07'),
      v_interior->'studio_data',
      now()
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET studio_data = EXCLUDED.studio_data,
          updated_at = now()
      WHERE coalesce(EXCLUDED.studio_data->>'updatedAt', '') >= coalesce(public.interior_studios.studio_data->>'updatedAt', '');

    SELECT revision INTO v_interior_rev
    FROM public.interior_studios
    WHERE household_id = p_household_id AND id = coalesce(nullif(v_interior->>'id', ''), 'interior_a12a07')
    LIMIT 1;
  END IF;

  UPDATE public.households
  SET state_revision = coalesce(state_revision, 1) + 1
  WHERE id = p_household_id
  RETURNING state_revision INTO v_state_rev;

  RETURN jsonb_build_object(
    'ok', true,
    'stateRevision', v_state_rev,
    'skyoneRevision', v_skyone_rev,
    'goldRevision', v_gold_rev,
    'interiorRevision', v_interior_rev
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.replace_household_state(
  p_household_id uuid,
  p_expected_revision bigint,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_current_rev bigint;
  v_next_rev bigint := 1;
  v_skyone_rev bigint := NULL;
  v_gold_rev bigint := NULL;
  v_interior_rev bigint := NULL;
  v_skyone jsonb;
  v_gold jsonb;
  v_interior jsonb;
  v_settings jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_approved_user() OR NOT public.is_household_member(p_household_id) THEN
    RAISE EXCEPTION 'Không có quyền thay thế dữ liệu cho Tổ ấm này.';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Dữ liệu thay thế không hợp lệ.';
  END IF;

  SELECT state_revision INTO v_current_rev
  FROM public.households
  WHERE id = p_household_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy Tổ ấm Cloud.';
  END IF;

  IF p_expected_revision IS NOT NULL AND coalesce(v_current_rev, 1) IS DISTINCT FROM p_expected_revision THEN
    RAISE EXCEPTION 'REVISION_CONFLICT:expected=%,actual=%', p_expected_revision, v_current_rev
      USING ERRCODE = '40001';
  END IF;

  DELETE FROM public.categories WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'categories') = 'array' AND jsonb_array_length(p_payload->'categories') > 0 THEN
    INSERT INTO public.categories (
      household_id, id, name, type, color, icon, is_default, is_hidden, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.color,
      x.icon,
      coalesce(x.is_default, false),
      coalesce(x.is_hidden, false),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'categories') AS x(
      id text,
      name text,
      type text,
      color text,
      icon text,
      is_default boolean,
      is_hidden boolean,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.accounts WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'accounts') = 'array' AND jsonb_array_length(p_payload->'accounts') > 0 THEN
    INSERT INTO public.accounts (
      household_id, id, name, type, owner, is_salary_account, credit_limit,
      statement_day, due_day, initial_balance, current_balance, account_number,
      color, icon, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.owner,
      coalesce(x.is_salary_account, false),
      coalesce(x.credit_limit, 0),
      x.statement_day,
      x.due_day,
      coalesce(x.initial_balance, 0),
      coalesce(x.current_balance, 0),
      x.account_number,
      x.color,
      x.icon,
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'accounts') AS x(
      id text,
      name text,
      type text,
      owner text,
      is_salary_account boolean,
      credit_limit numeric,
      statement_day int,
      due_day int,
      initial_balance numeric,
      current_balance numeric,
      account_number text,
      color text,
      icon text,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.transactions WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'transactions') = 'array' AND jsonb_array_length(p_payload->'transactions') > 0 THEN
    INSERT INTO public.transactions (
      household_id, id, amount, date, type, category_id, account_id,
      to_account_id, member_id, scope, note, tag, created_at, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.amount,
      x.date,
      x.type,
      x.category_id,
      x.account_id,
      x.to_account_id,
      x.member_id,
      x.scope,
      x.note,
      coalesce(x.tag, 'NORMAL'),
      coalesce(nullif(x.created_at, ''), now()::text),
      coalesce(nullif(x.updated_at, ''), now()::text)
    FROM jsonb_to_recordset(p_payload->'transactions') AS x(
      id text,
      amount numeric,
      date text,
      type text,
      category_id text,
      account_id text,
      to_account_id text,
      member_id text,
      scope text,
      note text,
      tag text,
      created_at text,
      updated_at text
    );
  END IF;

  DELETE FROM public.category_budgets WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'budgets') = 'array' AND jsonb_array_length(p_payload->'budgets') > 0 THEN
    INSERT INTO public.category_budgets (
      household_id, category_id, month, limit_amount, updated_at
    )
    SELECT
      p_household_id,
      x.category_id,
      x.month,
      x.limit_amount,
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'budgets') AS x(
      category_id text,
      month text,
      limit_amount numeric,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.savings_goals WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'goals') = 'array' AND jsonb_array_length(p_payload->'goals') > 0 THEN
    INSERT INTO public.savings_goals (
      household_id, id, name, target_amount, current_amount, deadline,
      icon, is_completed, member_id, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.target_amount,
      coalesce(x.current_amount, 0),
      x.deadline,
      x.icon,
      coalesce(x.is_completed, false),
      coalesce(x.member_id, 'SHARED'),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'goals') AS x(
      id text,
      name text,
      target_amount numeric,
      current_amount numeric,
      deadline text,
      icon text,
      is_completed boolean,
      member_id text,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.debts WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'debts') = 'array' AND jsonb_array_length(p_payload->'debts') > 0 THEN
    INSERT INTO public.debts (
      household_id, id, name, type, total_amount, paid_amount, interest_rate,
      start_date, due_date, status, member_id, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.total_amount,
      coalesce(x.paid_amount, 0),
      coalesce(x.interest_rate, 0),
      x.start_date,
      x.due_date,
      coalesce(x.status, 'ACTIVE'),
      coalesce(x.member_id, 'SHARED'),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'debts') AS x(
      id text,
      name text,
      type text,
      total_amount numeric,
      paid_amount numeric,
      interest_rate numeric,
      start_date text,
      due_date text,
      status text,
      member_id text,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.investments WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'investments') = 'array' AND jsonb_array_length(p_payload->'investments') > 0 THEN
    INSERT INTO public.investments (
      household_id, id, name, type, amount, current_value, expected_profit_rate,
      start_date, status, member_id, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.type,
      x.amount,
      x.current_value,
      coalesce(x.expected_profit_rate, 0),
      x.start_date,
      coalesce(x.status, 'ACTIVE'),
      coalesce(x.member_id, 'SHARED'),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'investments') AS x(
      id text,
      name text,
      type text,
      amount numeric,
      current_value numeric,
      expected_profit_rate numeric,
      start_date text,
      status text,
      member_id text,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.recurring_rules WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'recurringRules') = 'array' AND jsonb_array_length(p_payload->'recurringRules') > 0 THEN
    INSERT INTO public.recurring_rules (
      household_id, id, name, amount, type, category_id, account_id,
      to_account_id, member_id, scope, day_of_month, is_active, auto_post,
      last_applied_month, last_skipped_duplicate_month, note, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.amount,
      x.type,
      x.category_id,
      x.account_id,
      x.to_account_id,
      x.member_id,
      x.scope,
      x.day_of_month,
      coalesce(x.is_active, true),
      coalesce(x.auto_post, false),
      x.last_applied_month,
      x.last_skipped_duplicate_month,
      x.note,
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'recurringRules') AS x(
      id text,
      name text,
      amount numeric,
      type text,
      category_id text,
      account_id text,
      to_account_id text,
      member_id text,
      scope text,
      day_of_month int,
      is_active boolean,
      auto_post boolean,
      last_applied_month text,
      last_skipped_duplicate_month text,
      note text,
      updated_at timestamptz
    );
  END IF;

  DELETE FROM public.savings_challenges WHERE household_id = p_household_id;
  IF jsonb_typeof(p_payload->'savingsChallenges') = 'array' AND jsonb_array_length(p_payload->'savingsChallenges') > 0 THEN
    INSERT INTO public.savings_challenges (
      household_id, id, name, month, target_amount, manual_saved_amount,
      tracking_mode, color, member_id, icon, created_at, updated_at
    )
    SELECT
      p_household_id,
      x.id,
      x.name,
      x.month,
      x.target_amount,
      coalesce(x.manual_saved_amount, 0),
      coalesce(x.tracking_mode, 'AUTO_SURPLUS'),
      coalesce(x.color, '#0ea5e9'),
      coalesce(x.member_id, 'SHARED'),
      x.icon,
      coalesce(x.created_at, now()::text),
      coalesce(x.updated_at, now())
    FROM jsonb_to_recordset(p_payload->'savingsChallenges') AS x(
      id text,
      name text,
      month text,
      target_amount numeric,
      manual_saved_amount numeric,
      tracking_mode text,
      color text,
      member_id text,
      icon text,
      created_at text,
      updated_at timestamptz
    );
  END IF;

  v_settings := p_payload->'settings';
  IF jsonb_typeof(v_settings) = 'object' THEN
    INSERT INTO public.household_settings (
      household_id, theme_color, currency, notifications_enabled,
      husband_name, wife_name, shared_split_ratio_husband, updated_at
    )
    VALUES (
      p_household_id,
      coalesce(v_settings->>'theme_color', 'blue'),
      coalesce(v_settings->>'currency', 'VND'),
      coalesce((v_settings->>'notifications_enabled')::boolean, true),
      coalesce(nullif(v_settings->>'husband_name', ''), 'Thành viên 1'),
      coalesce(nullif(v_settings->>'wife_name', ''), 'Thành viên 2'),
      coalesce((v_settings->>'shared_split_ratio_husband')::numeric, 50),
      now()
    )
    ON CONFLICT (household_id) DO UPDATE
      SET theme_color = EXCLUDED.theme_color,
          currency = EXCLUDED.currency,
          notifications_enabled = EXCLUDED.notifications_enabled,
          husband_name = EXCLUDED.husband_name,
          wife_name = EXCLUDED.wife_name,
          shared_split_ratio_husband = EXCLUDED.shared_split_ratio_husband,
          updated_at = now();
  END IF;

  v_skyone := p_payload->'skyoneLoan';
  IF jsonb_typeof(v_skyone) = 'object' AND v_skyone ? 'contract_data' THEN
    INSERT INTO public.skyone_loans (household_id, id, contract_data, updated_at)
    VALUES (
      p_household_id,
      coalesce(nullif(v_skyone->>'id', ''), 'skyone_default'),
      v_skyone->'contract_data',
      now()
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET contract_data = EXCLUDED.contract_data,
          updated_at = now()
    RETURNING revision INTO v_skyone_rev;
  END IF;

  v_gold := p_payload->'goldPortfolio';
  IF jsonb_typeof(v_gold) = 'object' AND v_gold ? 'portfolio_data' THEN
    INSERT INTO public.gold_portfolios (household_id, id, portfolio_data, updated_at)
    VALUES (
      p_household_id,
      coalesce(nullif(v_gold->>'id', ''), 'gold_default'),
      v_gold->'portfolio_data',
      now()
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET portfolio_data = EXCLUDED.portfolio_data,
          updated_at = now()
    RETURNING revision INTO v_gold_rev;
  END IF;

  v_interior := p_payload->'interiorStudio';
  IF jsonb_typeof(v_interior) = 'object' AND v_interior ? 'studio_data' THEN
    INSERT INTO public.interior_studios (household_id, id, studio_data, updated_at)
    VALUES (
      p_household_id,
      coalesce(nullif(v_interior->>'id', ''), 'interior_a12a07'),
      v_interior->'studio_data',
      now()
    )
    ON CONFLICT (household_id, id) DO UPDATE
      SET studio_data = EXCLUDED.studio_data,
          updated_at = now()
    RETURNING revision INTO v_interior_rev;
  END IF;

  UPDATE public.households
  SET state_revision = coalesce(state_revision, 1) + 1
  WHERE id = p_household_id
  RETURNING state_revision INTO v_next_rev;

  RETURN jsonb_build_object(
    'ok', true,
    'stateRevision', v_next_rev,
    'skyoneRevision', v_skyone_rev,
    'goldRevision', v_gold_rev,
    'interiorRevision', v_interior_rev
  );
END;
$$;

-- Giữ alias tương thích ngược nhưng định tuyến sang merge_household_state an toàn (không bao giờ xóa nhầm dữ liệu)
CREATE OR REPLACE FUNCTION public.push_full_household_state(
  p_household_id uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN public.merge_household_state(p_household_id, p_payload);
END;
$$;

-- ============================================================================
-- 6. OPTIMISTIC CONCURRENCY TRIGGER FOR JSONB SUB-APP TABLES
-- ============================================================================

CREATE OR REPLACE FUNCTION public.bump_jsonb_revision()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.revision := coalesce(OLD.revision, 1) + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bump_revision_skyone_loans ON public.skyone_loans;
CREATE TRIGGER trg_bump_revision_skyone_loans
  BEFORE UPDATE ON public.skyone_loans
  FOR EACH ROW EXECUTE FUNCTION public.bump_jsonb_revision();

DROP TRIGGER IF EXISTS trg_bump_revision_gold_portfolios ON public.gold_portfolios;
CREATE TRIGGER trg_bump_revision_gold_portfolios
  BEFORE UPDATE ON public.gold_portfolios
  FOR EACH ROW EXECUTE FUNCTION public.bump_jsonb_revision();

DROP TRIGGER IF EXISTS trg_bump_revision_interior_studios ON public.interior_studios;
CREATE TRIGGER trg_bump_revision_interior_studios
  BEFORE UPDATE ON public.interior_studios
  FOR EACH ROW EXECUTE FUNCTION public.bump_jsonb_revision();

-- ============================================================================
-- 7. ROW LEVEL SECURITY (RLS) — STRICTLY SCOPED TO APPROVED AUTHENTICATED USERS
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.households ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.debts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skyone_loans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gold_portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interior_studios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_same_household ON public.profiles;
CREATE POLICY profiles_select_same_household ON public.profiles
  FOR SELECT TO authenticated
  USING (
    auth.uid() = id
    OR (
      public.is_approved_user()
      AND household_id IS NOT NULL
      AND household_id = public.current_user_household_id()
    )
    OR (
      public.is_approved_user()
      AND public.current_user_is_system_admin()
    )
  );

DROP POLICY IF EXISTS profiles_insert_self ON public.profiles;
CREATE POLICY profiles_insert_self ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND household_id IS NULL
    AND role IS NULL
    AND access_status = 'PENDING'
    AND is_system_admin = false
    AND approved_by IS NULL
    AND approved_at IS NULL
  );

DROP POLICY IF EXISTS profiles_update_self_safe ON public.profiles;
CREATE POLICY profiles_update_self_safe ON public.profiles
  FOR UPDATE TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND household_id IS NOT DISTINCT FROM public.current_user_household_id()
    AND role IS NOT DISTINCT FROM public.current_user_household_role()
    AND access_status IS NOT DISTINCT FROM public.current_user_access_status()
    AND is_system_admin IS NOT DISTINCT FROM public.current_user_is_system_admin()
    AND approved_by IS NOT DISTINCT FROM public.current_user_approved_by()
    AND approved_at IS NOT DISTINCT FROM public.current_user_approved_at()
  );

DROP POLICY IF EXISTS households_member_select ON public.households;
CREATE POLICY households_member_select ON public.households
  FOR SELECT TO authenticated
  USING (public.is_household_member(id));

DROP POLICY IF EXISTS households_owner_update ON public.households;
CREATE POLICY households_owner_update ON public.households
  FOR UPDATE TO authenticated
  USING (
    public.is_approved_user()
    AND EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = id AND hm.user_id = auth.uid() AND hm.role = 'OWNER'
    )
  )
  WITH CHECK (
    public.is_approved_user()
    AND EXISTS (
      SELECT 1 FROM public.household_members hm
      WHERE hm.household_id = id AND hm.user_id = auth.uid() AND hm.role = 'OWNER'
    )
  );

DROP POLICY IF EXISTS household_members_select ON public.household_members;
CREATE POLICY household_members_select ON public.household_members
  FOR SELECT TO authenticated
  USING (public.is_household_member(household_id));

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'categories',
    'accounts',
    'transactions',
    'category_budgets',
    'savings_goals',
    'debts',
    'investments',
    'recurring_rules',
    'savings_challenges',
    'skyone_loans',
    'gold_portfolios',
    'interior_studios',
    'household_settings'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_member_all ON public.%I;', t, t);
    EXECUTE format(
      'CREATE POLICY %I_member_all ON public.%I FOR ALL TO authenticated USING (public.is_household_member(household_id)) WITH CHECK (public.is_household_member(household_id));',
      t,
      t
    );
  END LOOP;
END $$;

-- ============================================================================
-- 8. EXPLICIT GRANTS FOR AUTHENTICATED & REVOKE ANON ON RPCS
-- ============================================================================

DROP POLICY IF EXISTS admin_audit_logs_admin_select ON public.admin_audit_logs;
CREATE POLICY admin_audit_logs_admin_select ON public.admin_audit_logs
  FOR SELECT TO authenticated
  USING (
    public.is_approved_user()
    AND public.current_user_is_system_admin()
  );

REVOKE ALL ON TABLE public.admin_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_audit_logs TO authenticated;

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.profiles,
  public.households,
  public.household_members,
  public.categories,
  public.accounts,
  public.transactions,
  public.category_budgets,
  public.savings_goals,
  public.debts,
  public.investments,
  public.recurring_rules,
  public.savings_challenges,
  public.skyone_loans,
  public.gold_portfolios,
  public.interior_studios,
  public.household_settings
TO authenticated;

REVOKE ALL ON FUNCTION public.create_household(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_household_by_code(text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.regenerate_invite_code(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.leave_household(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_household_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_approved_user() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_household_id() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_household_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_access_status() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_is_system_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_approved_by() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.current_user_approved_at() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_access_requests() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_user_access_status(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_initial_admin_if_eligible() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.merge_household_state(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.replace_household_state(uuid, bigint, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.push_full_household_state(uuid, jsonb) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.create_household(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_household_by_code(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.regenerate_invite_code(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.leave_household(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_household_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_household_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_household_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_access_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_is_system_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_approved_by() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_approved_at() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_access_requests() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_access_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin_if_eligible() TO authenticated;
GRANT EXECUTE ON FUNCTION public.merge_household_state(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.replace_household_state(uuid, bigint, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.push_full_household_state(uuid, jsonb) TO authenticated;

-- ============================================================================
-- 9. SUPABASE REALTIME PUBLICATION & REPLICA IDENTITY FULL
-- ============================================================================

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'profiles',
    'households',
    'household_members',
    'categories',
    'accounts',
    'transactions',
    'category_budgets',
    'savings_goals',
    'debts',
    'investments',
    'recurring_rules',
    'savings_challenges',
    'skyone_loans',
    'gold_portfolios',
    'interior_studios',
    'household_settings'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I REPLICA IDENTITY FULL;', t);
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I;', t);
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- 10. PRIVATE SUPABASE STORAGE BUCKET (SNAG PHOTOS & 3D GLB MODELS)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'household-media',
  'household-media',
  false,
  15728640,
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'model/gltf-binary',
    'model/gltf+json',
    'application/octet-stream'
  ]
)
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS household_media_member_select ON storage.objects;
CREATE POLICY household_media_member_select ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'household-media'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS household_media_member_insert ON storage.objects;
CREATE POLICY household_media_member_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'household-media'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS household_media_member_update ON storage.objects;
CREATE POLICY household_media_member_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'household-media'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_household_member(((storage.foldername(name))[1])::uuid)
  )
  WITH CHECK (
    bucket_id = 'household-media'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

DROP POLICY IF EXISTS household_media_member_delete ON storage.objects;
CREATE POLICY household_media_member_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'household-media'
    AND (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
    AND public.is_household_member(((storage.foldername(name))[1])::uuid)
  );

-- ============================================================================
-- 11. IMMEDIATE POSTGREST SCHEMA CACHE RELOAD
-- ============================================================================
NOTIFY pgrst, 'reload schema';
