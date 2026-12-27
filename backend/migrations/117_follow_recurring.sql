-- Suggestions #40/#54: follow a paper, and recurring papers.
--
-- A follower is told when the paper they follow moves (the notification fan-out reads this
-- table); following never grants sight of the paper — the follow endpoints check the same
-- visibility as opening it, and notification delivery keeps its factory-scope guard.
CREATE TABLE IF NOT EXISTS document_followers (
  document_id uuid NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, user_id)
);
CREATE INDEX IF NOT EXISTS document_followers_user_idx ON document_followers (user_id);

-- A recurring paper raises a fresh draft of one type, for its owner, on a calendar cadence.
-- next_run_at is the slot the sweep claims; last_document_id is the copy it last raised.
CREATE TABLE IF NOT EXISTS recurring_papers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  doc_type_id uuid NOT NULL REFERENCES document_types(id) ON DELETE CASCADE,
  site_id uuid NOT NULL REFERENCES sites(id),
  summary text NOT NULL,
  amount numeric(18, 2),
  currency text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  cadence text NOT NULL CHECK (cadence IN ('weekly', 'monthly', 'quarterly', 'yearly')),
  active boolean NOT NULL DEFAULT true,
  next_run_at timestamptz NOT NULL,
  last_run_at timestamptz,
  last_document_id uuid REFERENCES documents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recurring_papers_due_idx
  ON recurring_papers (next_run_at) WHERE active;
CREATE INDEX IF NOT EXISTS recurring_papers_owner_idx ON recurring_papers (owner_id);

-- Same row-security treatment as migrations 115/116: RLS on and forced, the runtime role's
-- permissive policy, and a restrictive context policy (fail-closed without a tenant or
-- system context).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['document_followers', 'recurring_papers'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO flow_app', t);
    EXECUTE format('DROP POLICY IF EXISTS flow_app_all ON public.%I', t);
    EXECUTE format('CREATE POLICY flow_app_all ON public.%I FOR ALL TO flow_app USING (true) WITH CHECK (true)', t);
    EXECUTE format('DROP POLICY IF EXISTS flow_context_required ON public.%I', t);
    EXECUTE format($p$CREATE POLICY flow_context_required ON public.%I AS RESTRICTIVE
      USING (coalesce(current_setting('app.user_id', true), '') <> ''
             OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
      WITH CHECK (coalesce(current_setting('app.user_id', true), '') <> ''
             OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))$p$, t);
  END LOOP;
END $$;
