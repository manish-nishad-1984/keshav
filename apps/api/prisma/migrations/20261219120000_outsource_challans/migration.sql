-- Delivery challans for goods made outside (no lot, no stock): own number series, own list.
CREATE TABLE "outsource_challans" (
    "id" UUID NOT NULL,
    "organizationId" UUID NOT NULL,
    "bookId" UUID NOT NULL,
    "challanNumber" INTEGER NOT NULL,
    "partyId" UUID NOT NULL,
    "designName" TEXT NOT NULL,
    "madeBy" TEXT,
    "gstBillNumber" TEXT,
    "date" DATE NOT NULL,
    "entryTime" TEXT,
    "remarks" TEXT,
    "totalQuantity" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createdById" UUID,
    "updatedById" UUID,

    CONSTRAINT "outsource_challans_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "outsource_challan_quantities" (
    "id" UUID NOT NULL,
    "challanId" UUID NOT NULL,
    "colorId" UUID NOT NULL,
    "sizeId" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "outsource_challan_quantities_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "outsource_challans_organizationId_challanNumber_key" ON "outsource_challans"("organizationId", "challanNumber");
CREATE INDEX "outsource_challans_bookId_idx" ON "outsource_challans"("bookId");
CREATE INDEX "outsource_challans_partyId_idx" ON "outsource_challans"("partyId");
CREATE UNIQUE INDEX "outsource_challan_quantities_challanId_colorId_sizeId_key" ON "outsource_challan_quantities"("challanId", "colorId", "sizeId");

ALTER TABLE "outsource_challans" ADD CONSTRAINT "outsource_challans_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outsource_challans" ADD CONSTRAINT "outsource_challans_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "books"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "outsource_challans" ADD CONSTRAINT "outsource_challans_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "outsource_challan_quantities" ADD CONSTRAINT "outsource_challan_quantities_challanId_fkey" FOREIGN KEY ("challanId") REFERENCES "outsource_challans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "outsource_challan_quantities" ADD CONSTRAINT "outsource_challan_quantities_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "colors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "outsource_challan_quantities" ADD CONSTRAINT "outsource_challan_quantities_sizeId_fkey" FOREIGN KEY ("sizeId") REFERENCES "sizes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
