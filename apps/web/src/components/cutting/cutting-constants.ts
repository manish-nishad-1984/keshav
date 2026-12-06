import type { Party } from '../parties/party-constants';

export interface PatternType {
  id: string;
  name: string;
  isActive: boolean;
}

export interface Color {
  id: string;
  name: string;
  isActive: boolean;
}

export type AverageUnit = 'KILOGRAM' | 'METER';

export const AVERAGE_UNIT_LABELS: Record<AverageUnit, string> = {
  KILOGRAM: 'Kilogram',
  METER: 'Meter',
};

// Size Master entry: one column of the cutting grid, e.g. name "S", detail "38/28".
export interface Size {
  id: string;
  name: string;
  detail: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface CuttingRowQuantity {
  id: string;
  sizeId: string;
  quantity: number;
  size: Size;
}

// One colour of a lot: cloth photo, colour and pieces per size.
export interface CuttingEntryRow {
  id: string;
  colorId: string;
  photoUrl: string | null;
  sortOrder: number;
  totalQuantity: number;
  color: Color;
  quantities: CuttingRowQuantity[];
}

/** Form state for a colour row; quantities are keyed by size id ('' = empty cell). */
export interface CuttingRowInput {
  key: string;
  colorId: string;
  photoUrl: string | null;
  quantities: Record<string, number | ''>;
}

export interface CuttingEntry {
  id: string;
  bookId: string;
  book: { id: string; name: string };
  lotNumber: string;
  date: string;
  /** "HH:mm" or null. */
  entryTime: string | null;
  patternTypeId: string;
  isOnline: boolean;
  itemId: string;
  partyId: string;
  party: Party;
  /** PCs that use Avg of fabric. Null only for lots created before PCs existed. */
  pieces: string | null;
  averageValue: string;
  averageUnit: AverageUnit;
  /** Fabric left after cutting, same unit as Avg. */
  remainingFabric: string | null;
  totalQuantity: number;
  /** Legacy amount of lots created before rates were removed; null for new lots. */
  totalAmount: string | null;
  patternType: PatternType;
  item: { id: string; itemName: string };
  rows: CuttingEntryRow[];
  closedAt: string | null;
  closeReason: 'DAMAGED' | 'SHORTAGE' | 'RETURNED_BY_PARTY' | null;
  closeNote: string | null;
  closedShortage: number | null;
  /** Cutting labour (optional): the Variable karigar who cut the lot, paid pieces × rate. */
  cuttingKarigarId: string | null;
  cuttingKarigar: { id: string; code: string; fullName: string } | null;
  cuttingRateType: CuttingRateType | null;
  cuttingRate: string | null;
  cuttingTotal: string | null;
}

export type CuttingRateType = 'OFFLINE' | 'ONLINE' | 'SET';
export interface CuttingRates {
  offline: number;
  online: number;
  set: number;
}
export const CUTTING_RATES_QUERY_KEY = ['cutting-rates'] as const;
export const CUTTING_RATE_TYPE_LABELS: Record<CuttingRateType, string> = {
  OFFLINE: 'Offline',
  ONLINE: 'Online',
  SET: 'Co-ord set',
};
export const rateOf = (rates: CuttingRates, type: CuttingRateType) => (type === 'SET' ? rates.set : type === 'ONLINE' ? rates.online : rates.offline);
export interface CuttingKarigarOption {
  id: string;
  code: string;
  fullName: string;
  workType: { name: string };
}

export const AVERAGE_UNIT_SHORT: Record<AverageUnit, string> = {
  KILOGRAM: 'kg',
  METER: 'm',
};

// Total fabric for the lot: Avg is the fabric used for PCs pieces, so total = pieces / PCs * Avg.
export const fabricRequired = (totalQuantity: number, pieces: number | '' | string | null, averageValue: number | '' | string) => {
  const pcs = Number(pieces);
  const avg = Number(averageValue);
  if (!pcs || !avg || !totalQuantity) return null;
  return (totalQuantity / pcs) * avg;
};
