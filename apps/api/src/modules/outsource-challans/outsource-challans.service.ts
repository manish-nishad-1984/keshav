import type { Prisma } from '@prisma/client';
import { badRequest, notFound } from '../../lib/httpError';
import { prisma } from '../../lib/prisma';
import { findOrganizationHeader } from '../deliveries/deliveries.repository';
import type { CreateOutsourceInput, ListOutsourceQuery, UpdateOutsourceInput } from './outsource-challans.schema';

// Goods made outside (cutting, stitching, print — none of it here) and sent to a party: only the
// challan is recorded. Never linked to a lot, so no lot, stock or karigar figure is touched.

const include = {
  party: { select: { id: true, name: true, mobile: true, address: true } },
  quantities: { include: { color: true, size: true } },
} as const;

type Filters = Pick<ListOutsourceQuery, 'bookId' | 'partyId' | 'search' | 'gst'>;

const buildWhere = (organizationId: string, f: Filters): Prisma.OutsourceChallanWhereInput => {
  const search = f.search?.trim();
  // "OS-12" or just "12".
  const number = search?.match(/^(?:os-?)?(\d{1,9})$/i)?.[1];
  const has = { contains: search, mode: 'insensitive' as const };
  return {
    organizationId,
    ...(f.bookId ? { bookId: f.bookId } : {}),
    ...(f.partyId ? { partyId: f.partyId } : {}),
    ...(f.gst ? { gstBillNumber: f.gst === 'ADDED' ? { not: null } : null } : {}),
    ...(search
      ? {
          OR: [
            { designName: has },
            { madeBy: has },
            { gstBillNumber: has },
            { party: { name: has } },
            ...(number ? [{ challanNumber: Number(number) }] : []),
          ],
        }
      : {}),
  };
};

export const list = async (organizationId: string, query: ListOutsourceQuery) => {
  const where = buildWhere(organizationId, query);
  const [items, total] = await Promise.all([
    prisma.outsourceChallan.findMany({
      where,
      include,
      orderBy: [{ date: 'desc' }, { challanNumber: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.outsourceChallan.count({ where }),
  ]);
  return { items, total };
};

// The separate account: challans and pieces, and the GST bill filter's counts.
export const summary = async (organizationId: string, filters: Omit<Filters, 'gst'>) => {
  const [all, added] = await Promise.all([
    prisma.outsourceChallan.aggregate({ where: buildWhere(organizationId, filters), _count: true, _sum: { totalQuantity: true } }),
    prisma.outsourceChallan.count({ where: buildWhere(organizationId, { ...filters, gst: 'ADDED' }) }),
  ]);
  return { all: all._count, pieces: all._sum.totalQuantity ?? 0, added, pending: all._count - added };
};

export const get = async (organizationId: string, id: string) => {
  const challan = await prisma.outsourceChallan.findFirst({ where: { id, organizationId }, include });
  if (!challan) throw notFound('Challan not found');
  return challan;
};

export const getChallan = async (organizationId: string, id: string) => {
  const [challan, company] = await Promise.all([get(organizationId, id), findOrganizationHeader(organizationId)]);
  return { challan, company };
};

// Party, colours and sizes must be this company's own.
const checkReferences = async (organizationId: string, input: UpdateOutsourceInput) => {
  const cells = input.quantities.filter((c) => c.quantity > 0);
  const colorIds = [...new Set(cells.map((c) => c.colorId))];
  const sizeIds = [...new Set(cells.map((c) => c.sizeId))];
  const [party, colors, sizes] = await Promise.all([
    prisma.party.findFirst({ where: { id: input.partyId, organizationId }, select: { id: true } }),
    prisma.color.count({ where: { id: { in: colorIds }, organizationId } }),
    prisma.size.count({ where: { id: { in: sizeIds }, organizationId } }),
  ]);
  if (!party) throw badRequest('Party not found');
  if (colors !== colorIds.length) throw badRequest('Colour not found');
  if (sizes !== sizeIds.length) throw badRequest('Size not found');
  return { cells, totalQuantity: cells.reduce((s, c) => s + c.quantity, 0) };
};

export const create = async (organizationId: string, input: CreateOutsourceInput, actorId: string | null) => {
  const { quantities: _quantities, ...header } = input;
  const { cells, totalQuantity } = await checkReferences(organizationId, input);
  const book = await prisma.book.findFirst({ where: { id: input.bookId, organizationId }, select: { id: true } });
  if (!book) throw badRequest('Book not found');
  return prisma.$transaction(async (tx) => {
    // One at a time per company, so two saves never take the same number.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('outsource-challan:' || ${organizationId}))`;
    const last = await tx.outsourceChallan.aggregate({ where: { organizationId }, _max: { challanNumber: true } });
    return tx.outsourceChallan.create({
      data: {
        ...header,
        organizationId,
        challanNumber: (last._max.challanNumber ?? 0) + 1,
        totalQuantity,
        createdById: actorId ?? undefined,
        quantities: { create: cells },
      },
      include,
    });
  });
};

export const update = async (organizationId: string, id: string, input: UpdateOutsourceInput, actorId: string | null) => {
  await get(organizationId, id);
  const { quantities: _quantities, ...header } = input;
  const { cells, totalQuantity } = await checkReferences(organizationId, input);
  return prisma.$transaction(async (tx) => {
    await tx.outsourceChallanQuantity.deleteMany({ where: { challanId: id } });
    return tx.outsourceChallan.update({
      where: { id },
      data: { ...header, totalQuantity, updatedById: actorId ?? undefined, quantities: { create: cells } },
      include,
    });
  });
};

export const setGstBill = async (organizationId: string, id: string, gstBillNumber: string | null, actorId: string | null) => {
  await get(organizationId, id);
  return prisma.outsourceChallan.update({ where: { id }, data: { gstBillNumber, updatedById: actorId ?? undefined }, include });
};

export const remove = async (organizationId: string, id: string) => {
  await get(organizationId, id);
  await prisma.outsourceChallan.delete({ where: { id } });
};
