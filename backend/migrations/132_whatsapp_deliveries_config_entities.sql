-- 132: WhatsApp delivery receipts (#63) and three more configuration
-- entities in the transfer file (#59).
--
-- Sending through the Meta Cloud API only proves Meta accepted the
-- message; delivered/read/failed arrive on the signed webhook. One row
-- per provider message id records that journey. The recipient is stored
-- masked (last four digits): the ledger proves delivery without becoming
-- a phone-number directory.
CREATE TABLE IF NOT EXISTS whatsapp_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_message_id text NOT NULL UNIQUE CHECK (char_length(provider_message_id) BETWEEN 1 AND 200),
  sender_id uuid REFERENCES users(id) ON DELETE SET NULL,
  recipient_masked text NOT NULL CHECK (char_length(recipient_masked) <= 16),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'read', 'failed')),
  error_code text CHECK (error_code IS NULL OR char_length(error_code) <= 32),
  status_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS whatsapp_deliveries_created_idx ON whatsapp_deliveries (created_at DESC);

-- Same row-security treatment as migrations 115-120. The webhook runs as
-- the named system caller (its HMAC is the credential), the list as the
-- signed-in announcement sender.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['whatsapp_deliveries'] LOOP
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

-- Outbound destinations (landing pending, never approved), separation-of-
-- duties rules (strengthen-only) and notification quiet hours join the
-- configuration file (#59); the change ledger must name them or recording
-- an applied import that landed one would roll the whole import back.
ALTER TABLE config_transfer_changes
  DROP CONSTRAINT IF EXISTS config_transfer_changes_entity_check;
ALTER TABLE config_transfer_changes
  ADD CONSTRAINT config_transfer_changes_entity_check
  CHECK (entity IN ('factory', 'department', 'cycle', 'document_type',
                    'account', 'access', 'budget', 'archive_policy',
                    'automation', 'eta_tax_code', 'role', 'paper_permission',
                    'delegation', 'access_rule', 'recurring_paper', 'saved_filter',
                    'outbound_destination', 'sod_rule', 'notification_prefs'));
