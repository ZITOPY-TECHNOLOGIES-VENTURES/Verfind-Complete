-- AlterTable
ALTER TABLE "TenantRequest"
  ADD COLUMN IF NOT EXISTS "adminNote" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedBy" TEXT,
  ADD COLUMN IF NOT EXISTS "reviewedAt" TIMESTAMP(3);

ALTER TABLE "TenantRequest" ALTER COLUMN "status" SET DEFAULT 'pending';

-- Preserve any previously active requests as approved
UPDATE "TenantRequest" SET "status" = 'approved' WHERE "status" = 'active';
