-- Remove duplicate ratings keeping the most recent row per (user_id, domain)
-- so the unique constraint can be applied cleanly to existing data.
DELETE FROM ratings
WHERE id NOT IN (
  SELECT DISTINCT ON (user_id, domain) id
  FROM ratings
  ORDER BY user_id, domain, created_at DESC
);

-- Unique constraint that makes upsert on (user_id, domain) reliable.
ALTER TABLE ratings
  ADD CONSTRAINT ratings_user_domain_unique UNIQUE (user_id, domain);
