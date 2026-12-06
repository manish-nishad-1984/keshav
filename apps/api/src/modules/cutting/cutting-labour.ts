import { badRequest, notFound } from '../../lib/httpError';
import { prisma } from '../../lib/prisma';

// Cutting labour of a VARIABLE cutting karigar: lot pieces × rate. The rate depends on the kind of lot:
// offline, online, or a co-ord set (e.g. T-shirt + pant). Rates live in Settings → Cutting rates.
export const CUTTING_RATE_TYPES = ['OFFLINE', 'ONLINE', 'SET'] as const;
export type CuttingRateType = (typeof CUTTING_RATE_TYPES)[number];
export type CuttingRates = Record<'offline' | 'online' | 'set', number>;

// Until rates are saved in Settings (the client's rates, Dec 2026).
const DEFAULT_RATES: CuttingRates = { offline: 4.25, online: 3, set: 7 };
const KEY = { scope: 'cutting', key: 'rates' } as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

export const getCuttingRates = async (organizationId: string): Promise<CuttingRates> => {
  const row = await prisma.companySetting.findUnique({ where: { organizationId_scope_key: { organizationId, ...KEY } } });
  const v = (row?.value ?? {}) as Record<string, unknown>;
  const pick = (k: keyof CuttingRates) => (Number(v[k]) > 0 ? Number(v[k]) : DEFAULT_RATES[k]);
  return { offline: pick('offline'), online: pick('online'), set: pick('set') };
};

export const saveCuttingRates = async (organizationId: string, rates: CuttingRates) => {
  const value = { offline: round2(rates.offline), online: round2(rates.online), set: round2(rates.set) };
  await prisma.companySetting.upsert({
    where: { organizationId_scope_key: { organizationId, ...KEY } },
    create: { organizationId, ...KEY, value },
    update: { value },
  });
  return getCuttingRates(organizationId);
};

const rateFor = (rates: CuttingRates, type: CuttingRateType) => (type === 'SET' ? rates.set : type === 'ONLINE' ? rates.online : rates.offline);

export interface CuttingLabour {
  cuttingKarigarId: string | null;
  cuttingRateType: CuttingRateType | null;
  cuttingRate: number | null;
  cuttingTotal: number | null;
}

interface Existing {
  cuttingKarigarId: string | null;
  cuttingRateType: string | null;
  cuttingRate: unknown;
}

// Works out the labour columns of a lot on every save. `input` fields left undefined keep what the lot
// has. A saved rate is kept while the rate type stays the same, so changing Settings later never changes
// an old lot; only its pieces (and so the total) can change.
export const resolveCuttingLabour = async (
  organizationId: string,
  input: { cuttingKarigarId?: string | null; cuttingRateType?: CuttingRateType | null; isOnline?: boolean },
  totalQuantity: number,
  existing?: Existing,
): Promise<CuttingLabour> => {
  const karigarId = input.cuttingKarigarId !== undefined ? input.cuttingKarigarId : (existing?.cuttingKarigarId ?? null);
  if (!karigarId) return { cuttingKarigarId: null, cuttingRateType: null, cuttingRate: null, cuttingTotal: null };

  if (karigarId !== existing?.cuttingKarigarId) {
    const karigar = await prisma.karigar.findFirst({ where: { id: karigarId, organizationId, deletedAt: null } });
    if (!karigar) throw notFound('Cutting karigar not found');
    if (!karigar.isActive) throw badRequest(`${karigar.fullName} is inactive — turn them on in Karigar Master first`);
    if (karigar.salaryType !== 'VARIABLE') {
      throw badRequest(`${karigar.fullName} is on a fixed salary — only a Variable (per piece) karigar can be paid for cutting. Change it in Karigar Master first.`);
    }
  }

  const type: CuttingRateType =
    input.cuttingRateType ?? (existing?.cuttingRateType as CuttingRateType | null) ?? (input.isOnline ? 'ONLINE' : 'OFFLINE');
  const keep = existing?.cuttingRate != null && existing.cuttingRateType === type;
  const rate = keep ? Number(existing!.cuttingRate) : rateFor(await getCuttingRates(organizationId), type);
  return { cuttingKarigarId: karigarId, cuttingRateType: type, cuttingRate: rate, cuttingTotal: round2(totalQuantity * rate) };
};

// Who can be picked as a lot's cutting karigar: active Variable karigars (plus the lot's current one).
export const listCuttingKarigarOptions = (organizationId: string) =>
  prisma.karigar.findMany({
    where: { organizationId, deletedAt: null, isActive: true, salaryType: 'VARIABLE' },
    select: { id: true, code: true, fullName: true, workType: { select: { name: true } } },
    orderBy: { fullName: 'asc' },
  });
