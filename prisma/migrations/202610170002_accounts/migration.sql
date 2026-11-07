-- Add credentials without replacing or copying existing visitors and their records.
ALTER TABLE "users" ADD COLUMN "username" VARCHAR(32), ADD COLUMN "passwordHash" VARCHAR(256);
ALTER TABLE "users" ALTER COLUMN "expiresAt" DROP NOT NULL;
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
ALTER TABLE "users" ADD CONSTRAINT "users_account_identity_check" CHECK (
  ("username" IS NULL AND "passwordHash" IS NULL AND "expiresAt" IS NOT NULL)
  OR ("username" IS NOT NULL AND "passwordHash" IS NOT NULL AND "expiresAt" IS NULL
      AND "username" ~ '^[a-z0-9_]{3,32}$')
);

CREATE TABLE "auth_throttles" (
  "key" CHAR(64) NOT NULL PRIMARY KEY,
  "attempts" INTEGER NOT NULL DEFAULT 1 CHECK ("attempts" > 0),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX "auth_throttles_expiresAt_idx" ON "auth_throttles"("expiresAt");
