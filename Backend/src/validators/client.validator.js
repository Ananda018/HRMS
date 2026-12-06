const { z } = require('zod');

const clientBodySchema = z.object({
  name: z.string().trim().min(1, 'Client contact name is required').max(160),
  companyName: z.string().trim().max(180).optional().nullable(),
  email: z.string().trim().email('Invalid email').optional().or(z.literal('')).nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  address: z.string().trim().max(255).optional().nullable(),
  city: z.string().trim().max(100).optional().nullable(),
  state: z.string().trim().max(100).optional().nullable(),
  country: z.string().trim().max(100).optional().nullable(),
  pin: z.string().trim().max(30).optional().nullable(),
  reference: z.string().trim().max(160).optional().nullable(),
  status: z.enum(['active', 'inactive']).optional().default('active'),
});

const updateClientSchema = clientBodySchema.partial();

module.exports = {
  createClientSchema: clientBodySchema,
  updateClientSchema,
};
