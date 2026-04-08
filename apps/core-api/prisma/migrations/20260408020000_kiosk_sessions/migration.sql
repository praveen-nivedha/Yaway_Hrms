ALTER TABLE "KioskDevice"
ADD COLUMN "boundDeviceId" TEXT,
ADD COLUMN "lastSeenAt" TIMESTAMP(3),
ADD COLUMN "lastIp" TEXT,
ADD COLUMN "lastUserAgent" TEXT;

CREATE TABLE "KioskSession" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "kioskDeviceId" TEXT NOT NULL,
  "clientDeviceId" TEXT NOT NULL,
  "clientLabel" TEXT,
  "sessionSecretHash" TEXT NOT NULL,
  "lastSeenAt" TIMESTAMP(3),
  "lastIp" TEXT,
  "lastUserAgent" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "KioskSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "KioskSession_organizationId_clientDeviceId_idx" ON "KioskSession"("organizationId", "clientDeviceId");
CREATE INDEX "KioskSession_kioskDeviceId_createdAt_idx" ON "KioskSession"("kioskDeviceId", "createdAt");
CREATE INDEX "KioskSession_expiresAt_idx" ON "KioskSession"("expiresAt");
CREATE INDEX "KioskSession_revokedAt_idx" ON "KioskSession"("revokedAt");

ALTER TABLE "KioskSession"
ADD CONSTRAINT "KioskSession_organizationId_fkey"
FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "KioskSession"
ADD CONSTRAINT "KioskSession_kioskDeviceId_fkey"
FOREIGN KEY ("kioskDeviceId") REFERENCES "KioskDevice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
