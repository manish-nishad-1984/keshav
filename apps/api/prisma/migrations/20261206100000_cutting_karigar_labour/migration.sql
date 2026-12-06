-- Cutting labour: optional cutting karigar on a lot, paid per piece. Only adds empty columns;
-- every existing lot keeps NULL here and its figures do not change.
ALTER TABLE "cutting_entries" ADD COLUMN "cuttingKarigarId" UUID;
ALTER TABLE "cutting_entries" ADD COLUMN "cuttingRateType" TEXT;
ALTER TABLE "cutting_entries" ADD COLUMN "cuttingRate" DECIMAL(10,2);
ALTER TABLE "cutting_entries" ADD COLUMN "cuttingTotal" DECIMAL(12,2);

CREATE INDEX "cutting_entries_cuttingKarigarId_idx" ON "cutting_entries"("cuttingKarigarId");

ALTER TABLE "cutting_entries" ADD CONSTRAINT "cutting_entries_cuttingKarigarId_fkey" FOREIGN KEY ("cuttingKarigarId") REFERENCES "karigars"("id") ON DELETE SET NULL ON UPDATE CASCADE;
