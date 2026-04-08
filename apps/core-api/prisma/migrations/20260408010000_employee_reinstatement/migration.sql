ALTER TABLE "EmployeeSeparation"
ADD COLUMN "reinstatedByUserId" TEXT,
ADD COLUMN "reinstatedAt" TIMESTAMP(3),
ADD COLUMN "reinstatementReason" TEXT;

CREATE INDEX "EmployeeSeparation_reinstatedByUserId_idx" ON "EmployeeSeparation"("reinstatedByUserId");

ALTER TABLE "EmployeeSeparation"
ADD CONSTRAINT "EmployeeSeparation_reinstatedByUserId_fkey"
FOREIGN KEY ("reinstatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
