import type { Challan, DeliveryQuantity, GstSummary } from './delivery-constants';

export const OUTSOURCE_QUERY_KEY = ['outsource-challans'] as const;

// A challan for goods made outside: no lot, no stock, its own number series.
export interface OutsourceChallan {
  id: string;
  challanNumber: number;
  bookId: string;
  partyId: string;
  designName: string;
  /** Who made the goods — for our own reference, never printed. */
  madeBy: string | null;
  gstBillNumber: string | null;
  date: string;
  entryTime: string | null;
  remarks: string | null;
  totalQuantity: number;
  party: { id: string; name: string; mobile: string | null; address: string | null };
  quantities: DeliveryQuantity[];
}

export interface OutsourceSummary extends GstSummary {
  pieces: number;
}

export interface OutsourceChallanDetail {
  challan: OutsourceChallan;
  company: Challan['company'];
}

export const outsourceNumber = (c: Pick<OutsourceChallan, 'challanNumber'>) => `OS-${c.challanNumber}`;
