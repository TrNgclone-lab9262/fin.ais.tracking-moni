-- ============================================================================
-- HOME MONI — PHASE 1 SECURITY & SYNC MIGRATION (2026-12-15)
-- Idempotent migration for existing Supabase databases:
-- 1. Adds households.state_revision optimistic lock column.
-- 2. Disables automatic first-user Admin/Approved promotion in DB trigger/RPC.
-- 3. Replaces destructive push_full_household_state with ACID merge_household_state
--    and revision-checked replace_household_state.
-- ============================================================================

ALTER TABLE public.households
  ADD COLUMN IF NOT EXISTS state_revision bigint NOT NULL DEFAULT 1;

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

REVOKE ALL ON FUNCTION public.claim_initial_admin_if_eligible() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.merge_household_state(uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.replace_household_state(uuid, bigint, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.push_full_household_state(uuid, jsonb) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.claim_initial_admin_if_eligible() TO authenticated;
GRANT EXECUTE ON FUNCTION public.merge_household_state(uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.replace_household_state(uuid, bigint, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.push_full_household_state(uuid, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
