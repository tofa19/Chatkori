-- Existing usernames are never renamed automatically. Resolve collisions before deploying.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "users"
    GROUP BY lower(btrim("username"))
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'Cannot enforce username uniqueness: existing usernames differ only by case or surrounding spaces. Resolve duplicate usernames before retrying this migration.';
  END IF;
END $$;

CREATE UNIQUE INDEX "users_username_normalized_key"
  ON "users" (lower(btrim("username")));
