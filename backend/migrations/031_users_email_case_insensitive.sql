-- Email addresses are unique ignoring case. Login and registration already compare with lower(email),
-- so the database must enforce the same rule. Existing rows are kept as they are.
-- If two existing accounts differ only by case, this migration stops with an error and changes nothing:
-- resolving that duplicate is a decision for a person, not for a migration.
DO $$
DECLARE
  dupes int;
BEGIN
  SELECT count(*) INTO dupes
  FROM (SELECT lower(email) FROM users GROUP BY lower(email) HAVING count(*) > 1) d;
  IF dupes > 0 THEN
    RAISE EXCEPTION 'users: % email address(es) repeat when case is ignored; resolve them before this migration', dupes;
  END IF;
END $$;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email));
