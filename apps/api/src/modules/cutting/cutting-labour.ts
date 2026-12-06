import { randomUUID } from 'node:crypto';
import { badRequest, notFound } from '../../lib/httpError';
import { prisma } from '../../lib/prisma';

// Cutting labour of a VARIABLE cutting karigar (any of them, not one person): lot pieces × rate of the
// lot's rate type. The rate types are a list the client keeps in Settings → Cutting rates. Offline and
// Online are always there (picked automatically from the lot's Online/Offline); the client adds others
// (e.g. "T-shirt + Pant set") with their own rate, renames or removes them.
export const AUTO_TYPE_IDS = ['OFFLINE', 'ONLINE'] as const;

export interface CuttingRateTypeDef {
  id: string;
  name: string;
  rate: number;
}

// Until rates are saved in Settings (the client's rates, Dec 2026).
const DEFAULT_TYPES: CuttingRateTypeDef[] = [
  { id: 'OFFLINE', name: 'Offline', rate: 4.25 },
  { id: 'ONLINE', name: 'Online', rate: 3 },
  { id: 'SET_TSHIRT_PANT', name: 'Co-ord set: T-shirt + Pant', rate: 7 },
  { id: 'SET_SHIRT_PANT', name: 'Co-ord set: Shirt + Pant', rate: 7 },
  { id: 'SET_SHORTS', name: 'Shorts set: Round + Pant', rate: 7 },
];
const KEY = { scope: 'cutting', key: 'rates' } as const;

const round2 = (n: number) => Math.round(n * 100) / 100;

export const getCuttingRateTypes = async (organizationId: string): Promise<CuttingRateTypeDef[]> => {
  const row = await prisma.companySetting.findUnique({ where: { organizationId_scope_key: { organizationId, ...KEY } } });
  const saved = (row?.value as { types?: unknown } | null)?.types;
  if (!Array.isArray(saved)) return DEFAULT_TYPES;
  const types = saved
    .map((t) => t as Partial<CuttingRateTypeDef>)
    .filter((t): t is CuttingRateTypeDef => typeof t.id === 'string' && typeof t.name === 'string' && Number(t.rate) > 0)
    .map((t) => ({ id: t.id, name: t.name, rate: Number(t.rate) }));
  // Offline / Online can never go missing — every lot falls back to one of them.
  for (const def of DEFAULT_TYPES.filter((d) => (AUTO_TYPE_IDS as readonly string[]).includes(d.id))) {
    if (!types.some((t) => t.id === def.id)) types.unshift(def);
  }
  return types;
};

export const saveCuttingRateTypes = async (organizationId: string, input: { id?: string; name: string; rate: number }[]) => {
  const seen = new Set<string>();
  const types: CuttingRateTypeDef[] = [];
  for (const t of input) {
    const name = t.name.trim();
    if (!name) throw badRequest('Every rate type needs a name');
    const lower = name.toLowerCase();
    if (seen.has(lower)) throw badRequest(`"${name}" is listed twice`);
    seen.add(lower);
    types.push({ id: t.id?.trim() || randomUUID().slice(0, 8), name, rate: round2(t.rate) });
  }
  for (const id of AUTO_TYPE_IDS) {
    if (!types.some((t) => t.id === id)) throw badRequest('Offline and Online rates cannot be removed');
  }
  const value = { types: types.map((t) => ({ ...t })) };
  await prisma.companySetting.upsert({
    where: { organizationId_scope_key: { organizationId, ...KEY } },
    create: { organizationId, ...KEY, value },
    update: { value },
  });
  return getCuttingRateTypes(organizationId);
};

export interface CuttingLabour {
  cuttingKarigarId: string | null;
  cuttingRateType: string | null;
  cuttingRateLabel: string | null;
  cuttingRate: number | null;
  cuttingTotal: number | null;
}

interface Existing {
  cuttingKarigarId: string | null;
  cuttingRateType: string | null;
  cuttingRateLabel?: string | null;
  cuttingRate: unknown;
}

const NONE: CuttingLabour = { cuttingKarigarId: null, cuttingRateType: null, cuttingRateLabel: null, cuttingRate: null, cuttingTotal: null };

// Works out the labour columns of a lot on every save. `input` fields left undefined keep what the lot
// has. A saved rate (and its type name) is kept while the rate type stays the same, so changing or
// removing a rate in Settings later never changes an old lot; only its pieces (and so the total) can.
export const resolveCuttingLabour = async (
  organizationId: string,
  input: { cuttingKarigarId?: string | null; cuttingRateType?: string | null; isOnline?: boolean },
  totalQuantity: number,
  existing?: Existing,
): Promise<CuttingLabour> => {
  const karigarId = input.cuttingKarigarId !== undefined ? input.cuttingKarigarId : (existing?.cuttingKarigarId ?? null);
  if (!karigarId) return NONE;

  if (karigarId !== existing?.cuttingKarigarId) {
    const karigar = await prisma.karigar.findFirst({ where: { id: karigarId, organizationId, deletedAt: null } });
    if (!karigar) throw notFound('Cutting karigar not found');
    if (!karigar.isActive) throw badRequest(`${karigar.fullName} is inactive — turn them on in Karigar Master first`);
    if (karigar.salaryType !== 'VARIABLE') {
      throw badRequest(`${karigar.fullName} is on a fixed salary — only a Variable (per piece) karigar can be paid for cutting. Change it in Karigar Master first.`);
    }
  }

  const typeId = input.cuttingRateType ?? existing?.cuttingRateType ?? (input.isOnline ? 'ONLINE' : 'OFFLINE');
  if (existing?.cuttingRate != null && existing.cuttingRateType === typeId) {
    const rate = Number(existing.cuttingRate);
    return { cuttingKarigarId: karigarId, cuttingRateType: typeId, cuttingRateLabel: existing.cuttingRateLabel ?? null, cuttingRate: rate, cuttingTotal: round2(totalQuantity * rate) };
  }
  const def = (await getCuttingRateTypes(organizationId)).find((t) => t.id === typeId);
  if (!def) throw badRequest('That cutting rate type no longer exists — pick another one');
  return { cuttingKarigarId: karigarId, cuttingRateType: def.id, cuttingRateLabel: def.name, cuttingRate: def.rate, cuttingTotal: round2(totalQuantity * def.rate) };
};

// Who can be picked as a lot's cutting karigar: every active Variable karigar.
export const listCuttingKarigarOptions = (organizationId: string) =>
  prisma.karigar.findMany({
    where: { organizationId, deletedAt: null, isActive: true, salaryType: 'VARIABLE' },
    select: { id: true, code: true, fullName: true, workType: { select: { name: true } } },
    orderBy: { fullName: 'asc' },
  });
