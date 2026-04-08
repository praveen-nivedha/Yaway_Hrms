CREATE TYPE "SeparationType" AS ENUM ('RESIGNED', 'TERMINATED');

CREATE TYPE "SettlementStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'WAIVED');

CREATE TABLE "EmployeeSeparation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "type" "SeparationType" NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "lastWorkingDate" DATE,
    "reason" TEXT NOT NULL,
    "clearanceNotes" TEXT,
    "settlementStatus" "SettlementStatus" NOT NULL DEFAULT 'PENDING',
    "settlementNotes" TEXT,
    "accessRevoked" BOOLEAN NOT NULL DEFAULT true,
    "assetsReturned" BOOLEAN NOT NULL DEFAULT false,
    "knowledgeTransferNotes" TEXT,
    "reassignReportsToEmployeeId" TEXT,
    "initiatedByUserId" TEXT NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeSeparation_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EmployeeSeparation_organizationId_createdAt_idx" ON "EmployeeSeparation"("organizationId", "createdAt");

CREATE INDEX "EmployeeSeparation_employeeId_createdAt_idx" ON "EmployeeSeparation"("employeeId", "createdAt");

CREATE INDEX "EmployeeSeparation_reassignReportsToEmployeeId_idx" ON "EmployeeSeparation"("reassignReportsToEmployeeId");

ALTER TABLE "EmployeeSeparation" ADD CONSTRAINT "EmployeeSeparation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EmployeeSeparation" ADD CONSTRAINT "EmployeeSeparation_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "EmployeeSeparation" ADD CONSTRAINT "EmployeeSeparation_reassignReportsToEmployeeId_fkey" FOREIGN KEY ("reassignReportsToEmployeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "EmployeeSeparation" ADD CONSTRAINT "EmployeeSeparation_initiatedByUserId_fkey" FOREIGN KEY ("initiatedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
