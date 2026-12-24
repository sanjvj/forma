ALTER TABLE "Designer" ADD COLUMN "verifiedAt" TIMESTAMP(3);
CREATE TABLE "AccountLink" (
    "digest" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "AccountLink_email_purpose_key" ON "AccountLink"("email", "purpose");
CREATE INDEX "AccountLink_expires_idx" ON "AccountLink"("expires");
