import { z } from 'zod';

export const saveWhatsappConfigSchema = z.object({
  enabled: z.boolean(),
  apiUrl: z.string().trim().url().max(200),
  // Empty / missing keeps the token already saved.
  token: z.string().trim().max(200).optional(),
  device: z.string().trim().max(100).optional(),
});
export type SaveWhatsappConfigInput = z.infer<typeof saveWhatsappConfigSchema>;

const eventSettingSchema = z.object({
  enabled: z.boolean(),
  recipients: z.array(z.string().max(30)).max(10),
  // Extra numbers, comma or line separated (owner, manager).
  extraNumbers: z.string().trim().max(500).default(''),
  template: z.string().trim().min(1, 'Message text is required').max(1500),
});

export const saveEventSettingsSchema = z
  .object({
    DISTRIBUTION: eventSettingSchema,
    PRODUCTION: eventSettingSchema,
    ACCESSORY_ISSUE: eventSettingSchema,
    ACCESSORY_RETURN: eventSettingSchema,
    DELIVERY: eventSettingSchema,
    PAYMENT: eventSettingSchema,
    KARIGAR_STATEMENT: eventSettingSchema,
    PRESS: eventSettingSchema,
    CUTTING: eventSettingSchema,
    OUTSOURCE_CHALLAN: eventSettingSchema,
  })
  .partial();

export const testMessageSchema = z.object({
  to: z.string().trim().min(8).max(20),
  message: z.string().trim().min(1).max(1000).optional(),
});

export const listMessagesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['PENDING', 'SENT', 'DELIVERED', 'READ', 'FAILED']).optional(),
});

export const shareEventSchema = z.enum(['DISTRIBUTION', 'PRODUCTION', 'ACCESSORY_ISSUE', 'ACCESSORY_RETURN', 'DELIVERY', 'PAYMENT', 'KARIGAR_STATEMENT', 'PRESS', 'CUTTING', 'OUTSOURCE_CHALLAN']);

export const shareSchema = z.object({
  // Receivers ticked in the dialog (PlannedMessage.key); missing = everyone.
  keys: z.array(z.string().max(100)).max(50).optional(),
  // A file uploaded just before (the challan PDF): /uploads/<name>.
  fileUrl: z
    .string()
    .regex(/^\/uploads\/[\w-]+\.(pdf|jpe?g|png|webp)$/i)
    .optional(),
});

// The period of a karigar report card (query on the preview, body on the send).
export const shareParamsSchema = z.object({
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});
