-- The SSRF destination registry, replacing the stub table migration 107
-- created (host + allow_private, never read by any code). Every
-- user-configured outbound address — an OData source, an integration
-- endpoint, an automation webhook — now names one destination row:
-- scheme + host + port + base path. Saving an address registers it
-- 'pending'; an administrator approves or revokes it; the pinned transport
-- dials only an approved destination and refuses any redirect that leaves
-- it. Pending therefore means zero outbound calls, which is also the state
-- every pre-existing address is backfilled into below: nothing that was
-- configured before this registry existed keeps calling out on trust, it
-- waits for one explicit approval (the frontend slice lists them).
--
-- allow_private is the approver's recorded choice: may this destination's
-- name resolve inside the local network (the LAN NAV server), or must every
-- answer be public (a name that starts resolving privately is refused at
-- dial time — DNS rebinding). Metadata/link-local answers are refused for
-- every row regardless.

ALTER TABLE outbound_destinations ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE outbound_destinations ADD COLUMN scheme text NOT NULL DEFAULT 'https'
  CHECK (scheme IN ('http', 'https'));
ALTER TABLE outbound_destinations ADD COLUMN port integer NOT NULL DEFAULT 443
  CHECK (port BETWEEN 1 AND 65535);
ALTER TABLE outbound_destinations ADD COLUMN base_path text NOT NULL DEFAULT '/'
  CHECK (base_path LIKE '/%' AND (base_path = '/' OR base_path NOT LIKE '%/'));
ALTER TABLE outbound_destinations ADD COLUMN status text NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'approved', 'revoked'));
ALTER TABLE outbound_destinations ADD COLUMN purpose text NOT NULL DEFAULT 'manual'
  CHECK (purpose IN ('odata_source', 'integration_endpoint', 'automation_webhook', 'manual'));
ALTER TABLE outbound_destinations ADD COLUMN requested_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE outbound_destinations ADD COLUMN approved_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE outbound_destinations ADD COLUMN approved_at timestamptz;
ALTER TABLE outbound_destinations ADD COLUMN revoked_by_user_id uuid REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE outbound_destinations ADD COLUMN revoked_at timestamptz;
ALTER TABLE outbound_destinations ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

-- Stub rows were bare hosts with no scheme/port/path; they become pending
-- https destinations for that host, never silently approved.
UPDATE outbound_destinations SET host = lower(host), status = 'pending', purpose = 'manual';

ALTER TABLE outbound_destinations DROP CONSTRAINT outbound_destinations_pkey;
ALTER TABLE outbound_destinations ADD PRIMARY KEY (id);
CREATE UNIQUE INDEX outbound_destinations_identity_idx
  ON outbound_destinations (scheme, host, port, base_path);
CREATE INDEX outbound_destinations_status_idx ON outbound_destinations (status, created_at);
CREATE INDEX outbound_destinations_host_idx ON outbound_destinations (host);

-- Backfill: one pending destination per distinct configured address.
-- The URL is parsed with a regexp rather than trusted: scheme, host
-- (bracketed IPv6 included), optional port, path. Anything that does not
-- parse as http(s) with a host is left unregistered — the call-time gate
-- refuses it and registers nothing, so a malformed legacy row stays inert.
-- base_path is the configured path itself (trailing slash trimmed): a
-- source's records hang below it, an endpoint is posted to exactly it.
WITH configured AS (
  SELECT service_url AS url, 'odata_source' AS purpose, owner_user_id AS requested_by
    FROM integration_sources
  UNION ALL
  SELECT e.url, 'integration_endpoint', e.owner_user_id
    FROM integration_endpoints e
   WHERE e.direction = 'outbound' AND e.url IS NOT NULL
  UNION ALL
  SELECT node -> 'config' ->> 'url', 'automation_webhook', v.created_by
    FROM automation_versions v,
         LATERAL jsonb_array_elements(COALESCE(v.definition -> 'nodes', '[]'::jsonb)) AS node
   WHERE node -> 'config' ->> 'action' = 'webhook'
     AND node -> 'config' ->> 'url' IS NOT NULL
),
parsed AS (
  SELECT
    purpose,
    requested_by,
    lower(m[1]) AS scheme,
    lower(m[2]) AS host,
    COALESCE(NULLIF(m[3], '')::integer,
             CASE WHEN lower(m[1]) = 'https' THEN 443 ELSE 80 END) AS port,
    CASE
      WHEN COALESCE(m[4], '') IN ('', '/') THEN '/'
      ELSE regexp_replace(m[4], '/+$', '')
    END AS base_path
  FROM configured,
       LATERAL regexp_match(
         url,
         '^(https?)://(\[[0-9a-fA-F:]+\]|[^/:?#@]+)(?::([0-9]{1,5}))?(/[^?#]*)?(?:[?#].*)?$'
       ) AS m
  WHERE m IS NOT NULL
    AND lower(m[2]) NOT IN ('metadata.google.internal', 'metadata.goog', 'metadata',
                            'instance-data', 'instance-data.ec2.internal')
    AND m[2] !~ '^169\.254\.'
    AND m[2] NOT IN ('100.100.100.200', '192.0.0.192', '[fd00:ec2::254]', '0.0.0.0')
)
INSERT INTO outbound_destinations
  (scheme, host, port, base_path, status, purpose, allow_private, requested_by_user_id, note)
SELECT scheme, host, port, base_path, 'pending', purpose,
       -- A LAN-shaped host can only be reached privately; record that so the
       -- approver sees the real choice. A public name defaults to public-only
       -- resolution and the approver may widen it explicitly.
       host = 'localhost'
         OR host !~ '\.'
         OR host ~ '^(10\.|127\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.|100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.)'
         OR host IN ('[::1]')
         OR host ~ '^\[f[cd][0-9a-f]{2}:',
       (array_agg(requested_by))[1],
       'Backfilled from an address configured before the destination registry; approve to resume outbound calls.'
FROM parsed
WHERE port BETWEEN 1 AND 65535
GROUP BY scheme, host, port, base_path, purpose
ON CONFLICT (scheme, host, port, base_path) DO NOTHING;

-- RLS: migration 112 enabled/forced row security and the context-required
-- restrictive policy on this table when it was the stub; both survive the
-- ALTERs above. Restate the grants/policies so a database that reached 114
-- by any path ends in the same shape (idempotent).
ALTER TABLE outbound_destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbound_destinations FORCE ROW LEVEL SECURITY;
REVOKE ALL ON outbound_destinations FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON outbound_destinations TO flow_app;
DROP POLICY IF EXISTS flow_app_all ON outbound_destinations;
CREATE POLICY flow_app_all ON outbound_destinations
  FOR ALL TO flow_app USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS flow_context_required ON outbound_destinations;
CREATE POLICY flow_context_required ON outbound_destinations AS RESTRICTIVE
  USING (coalesce(current_setting('app.user_id', true), '') <> ''
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')))
  WITH CHECK (coalesce(current_setting('app.user_id', true), '') <> ''
         OR 'system' = ANY (string_to_array(coalesce(current_setting('app.roles', true), ''), ',')));
