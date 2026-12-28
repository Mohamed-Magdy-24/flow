-- Automation webhook header sealing: a webhook action's headers lived
-- in plaintext inside automation_versions.definition jsonb (the secret
-- beside them was already sealed by the application, migration 121),
-- so a database copy carried every pasted Authorization/API key and
-- the detail DTO could only redact the names it recognised. The
-- application now seals the whole header map with
-- INTEGRATION_SECRET_KEY (AES-256-GCM, the existing IntegrationSecret
-- mechanism, as in 122) into config.headersCipher and stores only
-- header names with masked values in config.headers; the DTO masks
-- every value and drops the cipher, and the engine opens the map
-- fail-closed. The definition column itself cannot be column-revoked
-- (the board is read by its editors), so, like 122's trigger, this
-- refuses any plaintext header write back, whoever the writer is.
-- Existing plaintext cannot be encrypted by SQL (the key never enters
-- the database): pre-124 versions keep plaintext until the board is
-- next saved, when the application seals it (a masked re-save carries
-- the stored values over); until then the DTO still masks every
-- value, so plaintext is unreachable through the API.
CREATE OR REPLACE FUNCTION public.flow_automation_headers_no_plaintext() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  node jsonb;
  config jsonb;
  header record;
BEGIN
  IF jsonb_typeof(NEW.definition -> 'nodes') IS DISTINCT FROM 'array' THEN
    RETURN NEW;
  END IF;
  FOR node IN SELECT value FROM jsonb_array_elements(NEW.definition -> 'nodes')
  LOOP
    config := node -> 'config';
    IF jsonb_typeof(config) IS DISTINCT FROM 'object'
       OR config ->> 'action' IS DISTINCT FROM 'webhook'
       OR jsonb_typeof(config -> 'headers') IS DISTINCT FROM 'object' THEN
      CONTINUE;
    END IF;
    FOR header IN SELECT key AS name, value FROM jsonb_each_text(config -> 'headers')
    LOOP
      IF header.value <> '•••' THEN
        RAISE EXCEPTION 'plaintext webhook header values are refused: seal them into headersCipher and store masked names'
          USING ERRCODE = 'check_violation';
      END IF;
      IF coalesce(config ->> 'headersCipher', '') = '' THEN
        RAISE EXCEPTION 'masked webhook headers without headersCipher are refused: the values would be lost'
          USING ERRCODE = 'check_violation';
      END IF;
    END LOOP;
  END LOOP;
  RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION public.flow_automation_headers_no_plaintext() FROM PUBLIC;
DROP TRIGGER IF EXISTS flow_automation_headers_no_plaintext ON public.automation_versions;
CREATE TRIGGER flow_automation_headers_no_plaintext
  BEFORE INSERT OR UPDATE OF definition ON public.automation_versions
  FOR EACH ROW EXECUTE FUNCTION public.flow_automation_headers_no_plaintext();
DO $$
BEGIN
  IF to_regclass('public.automation_versions') IS NOT NULL THEN
    COMMENT ON COLUMN public.automation_versions.definition IS
      'secret: webhook node config secret and headersCipher are sealed credential material, headers hold masked names only; never expose in API responses, logs or exports';
  END IF;
END
$$;
