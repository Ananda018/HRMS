const { z } = require('zod');

const registerCompanySchema = z.object({
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').max(150),
  name: z.string().trim().min(2, 'Your name must be at least 2 characters').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    dob: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format for date of birth')
      .refine((val) => val <= new Date().toISOString().slice(0, 10), 'Date of birth cannot be in the future')
      .nullable()
      .optional()
      .or(z.literal('').transform(() => null)),
  })
  .strict();

module.exports = {
  registerCompanySchema,
  loginSchema,
  updateProfileSchema,
};
