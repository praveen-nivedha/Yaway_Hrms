-- Add lopDays column to GeneratedPayroll (was applied via db push, now creating migration)
ALTER TABLE "GeneratedPayroll" ADD COLUMN IF NOT EXISTS "lopDays" INTEGER NOT NULL DEFAULT 0;
