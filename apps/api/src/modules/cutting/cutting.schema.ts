import { z } from 'zod';

export const listCuttingEntriesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  bookId: z.string().uuid().optional(),
  search: z.string().optional(),
  itemId: z.string().uuid().optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});
export type ListCuttingEntriesQuery = z.infer<typeof listCuttingEntriesQuerySchema>;

export const lotLookupQuerySchema = z.object({ bookId: z.string().uuid() });

// One colour row of the size grid. Zero quantities are allowed in the payload (empty cells) and
// dropped by the service; a row needs at least one size with pieces.
const cuttingRowSchema = z
  .object({
    colorId: z.string().uuid(),
    photoUrl: z.string().min(1).nullable().optional(),
    quantities: z.array(
      z.object({
        sizeId: z.string().uuid(),
        quantity: z.coerce.number().int().min(0),
      }),
    ),
  })
  .refine((row) => row.quantities.some((q) => q.quantity > 0), {
    message: 'Each colour row needs pieces in at least one size',
  })
  .refine((row) => new Set(row.quantities.map((q) => q.sizeId)).size === row.quantities.length, {
    message: 'A size can appear only once per colour row',
  });

// "HH:mm", 24-hour.
const entryTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')
  .nullable()
  .optional();

// No lotNumber: it is generated server-side as the next number in the chosen book.
// PCs: a positive number with at most two decimals (e.g. 2.5).
const pcsSchema = z.coerce
  .number()
  .positive()
  .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6, { message: 'PCs can have at most two decimals' });

export const createCuttingEntrySchema = z.object({
  bookId: z.string().uuid(),
  date: z.coerce.date(),
  entryTime: entryTimeSchema,
  patternTypeId: z.string().uuid(),
  isOnline: z.boolean(),
  itemId: z.string().uuid(),
  partyId: z.string().uuid(),
  pieces: pcsSchema,
  averageValue: z.coerce.number().positive(),
  averageUnit: z.enum(['KILOGRAM', 'METER']),
  remainingFabric: z.coerce.number().min(0).nullable().optional(),
  rows: z.array(cuttingRowSchema).min(1),
  // Optional: the Variable karigar who cut the lot (paid pieces × rate of the rate type).
  cuttingKarigarId: z.string().uuid().nullable().optional(),
  cuttingRateType: z.string().trim().min(1).max(40).nullable().optional(),
});
export type CreateCuttingEntryInput = z.infer<typeof createCuttingEntrySchema>;

export const updateCuttingEntrySchema = z.object({
  date: z.coerce.date().optional(),
  entryTime: entryTimeSchema,
  patternTypeId: z.string().uuid().optional(),
  isOnline: z.boolean().optional(),
  itemId: z.string().uuid().optional(),
  partyId: z.string().uuid().optional(),
  pieces: pcsSchema.optional(),
  averageValue: z.coerce.number().positive().optional(),
  averageUnit: z.enum(['KILOGRAM', 'METER']).optional(),
  remainingFabric: z.coerce.number().min(0).nullable().optional(),
  rows: z.array(cuttingRowSchema).min(1).optional(),
  cuttingKarigarId: z.string().uuid().nullable().optional(),
  cuttingRateType: z.string().trim().min(1).max(40).nullable().optional(),
});

// Settings → Cutting rates: the whole list of rate types (Offline and Online must stay in it).
export const cuttingRatesSchema = z.object({
  types: z
    .array(
      z.object({
        id: z.string().trim().max(40).optional(),
        name: z.string().trim().min(1).max(60),
        rate: z.coerce.number().positive().max(10000),
      }),
    )
    .min(2)
    .max(50),
});
export type UpdateCuttingEntryInput = z.infer<typeof updateCuttingEntrySchema>;

// Closing a lot: why the undelivered pieces are missing (required only when there are any).
export const closeLotSchema = z.object({
  reason: z.enum(['DAMAGED', 'SHORTAGE', 'RETURNED_BY_PARTY']).optional(),
  note: z.string().trim().max(500).nullable().optional(),
});
