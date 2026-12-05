-- Indexes for the hot read paths. Each one is backed by a query in the repositories or services:
--  * documents list and dashboard: filtered by factory (site_id) and status, newest update first
--    (DocumentRepository.list, DashboardService). Replaces documents_site_status_idx, whose
--    leading columns (site_id, status) are kept here.
DROP INDEX IF EXISTS documents_site_status_idx;
CREATE INDEX documents_site_status_updated_idx ON documents (site_id, status, updated_at DESC, id);

--  * inbox and approval visibility: "did this user already approve this revision?"
--    (DocumentRepository.inbox NOT EXISTS, prior approver lookups). Partial, because only approvals match.
CREATE INDEX step_instances_assignee_approved_idx ON step_instances (assignee_id, document_id, revision)
  WHERE decision = 'approved';

--  * "my activity": audit rows for one actor, newest first (AccountService activity listing).
CREATE INDEX audit_log_actor_at_idx ON audit_log (actor_id, at DESC);

--  * sessions of one user, grouped by family (RefreshTokenRepository listing).
--    Session lookup by token is already served by the UNIQUE constraint on refresh_tokens.token_hash.
CREATE INDEX refresh_tokens_user_family_idx ON refresh_tokens (user_id, family_id);
