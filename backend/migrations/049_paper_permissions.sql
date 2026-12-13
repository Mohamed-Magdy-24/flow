-- 049: who may do what with a paper, factory by factory, for one person at a time.
--
-- A right is either held at one factory ("site": create a paper there, receive a paper there,
-- print a paper there) or on a named route from one factory to another ("route": send the paper
-- original from this factory to that one). The kinds live in the database, not in the application,
-- so the access screen, the API and the enforcement all read the same list.

CREATE TABLE paper_permission_kinds (
  code      text NOT NULL PRIMARY KEY CHECK (length(code) <= 60),
  direction text NOT NULL CHECK (direction IN ('site', 'route')),
  position  int  NOT NULL CHECK (position > 0),
  UNIQUE (code, direction)
);

INSERT INTO paper_permission_kinds (code, direction, position) VALUES
  ('papers.create',  'site',  10),
  ('papers.receive', 'site',  20),
  ('papers.print',   'site',  30),
  ('papers.send',    'route', 40);

CREATE TABLE paper_permissions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission          text NOT NULL,
  direction           text NOT NULL,
  site_id             uuid NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  -- The factory the paper goes to, on a route right; no factory on a site right.
  counterpart_site_id uuid REFERENCES sites(id) ON DELETE CASCADE,
  -- The person who granted it. Null means the grant was derived by a data migration, which
  -- carried over the rules the system enforced before they became configurable.
  granted_by          uuid REFERENCES users(id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (permission, direction) REFERENCES paper_permission_kinds (code, direction),
  CHECK ((direction = 'route') = (counterpart_site_id IS NOT NULL)),
  CHECK (counterpart_site_id IS NULL OR counterpart_site_id <> site_id)
);

-- One row per right: a site right names its factory, a route right names both ends.
CREATE UNIQUE INDEX paper_permissions_site_key ON paper_permissions (user_id, permission, site_id)
  WHERE counterpart_site_id IS NULL;
CREATE UNIQUE INDEX paper_permissions_route_key ON paper_permissions (user_id, permission, site_id, counterpart_site_id)
  WHERE counterpart_site_id IS NOT NULL;
CREATE INDEX paper_permissions_user_idx ON paper_permissions (user_id);
CREATE INDEX paper_permissions_factory_idx ON paper_permissions (site_id, permission);
