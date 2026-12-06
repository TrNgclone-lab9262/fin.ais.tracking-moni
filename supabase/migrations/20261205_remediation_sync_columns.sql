-- ============================================================================
-- HOME MONI — IDEMPOTENT MIGRATION: SYNC COLUMNS & SAVINGS_CHALLENGES
-- Run this safely in Supabase Dashboard -> SQL Editor on existing databases.
-- ============================================================================

-- 1. Categories: support soft-hiding default categories across devices
ALTER TABLE public.categories
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;

-- 2. Recurring Rules: support auto-post and duplicate-skip month tracking
ALTER TABLE public.recurring_rules
  ADD COLUMN IF NOT EXISTS auto_post boolean NOT NULL DEFAULT false;

ALTER TABLE public.recurring_rules
  ADD COLUMN IF NOT EXISTS last_skipped_duplicate_month text;

-- 3. Interior Studios: align default document ID with frontend/backend convention
ALTER TABLE public.interior_studios
  ALTER COLUMN id SET DEFAULT 'interior_a12a07';

-- 4. Savings Challenges: persist monthly savings challenges per household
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

ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS household_id uuid REFERENCES public.households(id) ON DELETE CASCADE;
ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS manual_saved_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS tracking_mode text NOT NULL DEFAULT 'AUTO_SURPLUS';
ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS member_id text DEFAULT 'SHARED';
ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS icon text;
ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS created_at text NOT NULL DEFAULT (now()::text);
ALTER TABLE public.savings_challenges
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS uq_savings_challenges_hh_id
  ON public.savings_challenges(household_id, id);

-- 5. RLS, Grants & Realtime publication for savings_challenges
ALTER TABLE public.savings_challenges ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  DROP POLICY IF EXISTS savings_challenges_member_all ON public.savings_challenges;
  CREATE POLICY savings_challenges_member_all
    ON public.savings_challenges
    FOR ALL TO authenticated
    USING (public.is_household_member(household_id))
    WITH CHECK (public.is_household_member(household_id));
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.savings_challenges TO authenticated;

ALTER TABLE public.savings_challenges REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'savings_challenges'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.savings_challenges;
  END IF;
END $$;

-- 6. Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
