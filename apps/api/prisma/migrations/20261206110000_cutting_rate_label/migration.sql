-- Name of the cutting rate type at save time (rate types are a list in Settings and can be renamed or removed later).
ALTER TABLE "cutting_entries" ADD COLUMN "cuttingRateLabel" TEXT;
