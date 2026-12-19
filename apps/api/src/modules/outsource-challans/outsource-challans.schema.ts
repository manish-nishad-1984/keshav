import { z } from 'zod';
import { gstBillNumberSchema } from '../deliveries/deliveries.schema';

export const listOutsourceQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  bookId: z.string().uuid().optional(),
  partyId: z.string().uuid().optional(),
  search: z.string().optional(),
  gst: z.enum(['ADDED', 'PENDING']).optional(),
});
export type ListOutsourceQuery = z.infer<typeof listOutsourceQuerySchema>;

export const outsourceSummaryQuerySchema = listOutsourceQuerySchema.pick({ bookId: true, partyId: true, search: true });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null));

// The whole challan is sent on create and on edit; only its number and book never change.
const fields = {
  partyId: z.string().uuid(),
  designName: z.string().trim().min(1, 'Design is required').max(100),
  madeBy: optionalText(100),
  gstBillNumber: gstBillNumberSchema.optional(),
  date: z.coerce.date(),
  entryTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Time must be HH:mm')
    .nullable()
    .optional(),
  remarks: optionalText(500),
  quantities: z
    .array(z.object({ colorId: z.string().uuid(), sizeId: z.string().uuid(), quantity: z.coerce.number().int().min(0).max(1_000_000) }))
    .refine((cells) => cells.some((c) => c.quantity > 0), { message: 'Enter pieces in at least one size' })
    .refine((cells) => new Set(cells.map((c) => `${c.colorId}:${c.sizeId}`)).size === cells.length, {
      message: 'A colour and size can appear only once',
    }),
};
export const createOutsourceSchema = z.object({ bookId: z.string().uuid(), ...fields });
export const updateOutsourceSchema = z.object(fields);
export type CreateOutsourceInput = z.infer<typeof createOutsourceSchema>;
export type UpdateOutsourceInput = z.infer<typeof updateOutsourceSchema>;
