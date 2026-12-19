-- GST bill number of a delivery, usually added after the pieces went out. Empty on existing rows.
ALTER TABLE "deliveries" ADD COLUMN "gstBillNumber" TEXT;
