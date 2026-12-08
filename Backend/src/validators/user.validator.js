const { z } = require('zod');

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Employee name is required').max(120),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  employeeCode: z.string().trim().max(40).optional().or(z.literal('')),
  roleId: z.coerce.number().int().positive('Role is required'),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  managerId: z.coerce.number().int().positive().nullable().optional(),
  doj: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  isScreenshotUser: z.boolean().optional(),
  workMode: z.enum(['WFO', 'WFH', 'HYBRID']).optional(),
  isMobileAttendanceEnabled: z.boolean().optional(),
  shiftId: z.coerce.number().int().positive().nullable().optional(),
  weekoffPolicyId: z.coerce.number().int().positive().nullable().optional(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Employee name is required').max(120).optional(),
  email: z.string().trim().toLowerCase().email('Enter a valid email address').optional(),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(100)
    .optional()
    .or(z.literal('').transform(() => undefined)),
  employeeCode: z
    .string()
    .trim()
    .max(40)
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  roleId: z.coerce.number().int().positive().optional(),
  departmentId: z.coerce.number().int().positive().nullable().optional(),
  managerId: z.coerce.number().int().positive().nullable().optional(),
  doj: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  status: z.enum(['active', 'inactive']).optional(),
  isScreenshotUser: z.boolean().optional(),
  workMode: z.enum(['WFO', 'WFH', 'HYBRID']).optional(),
  isMobileAttendanceEnabled: z.boolean().optional(),
  shiftId: z.coerce.number().int().positive().nullable().optional(),
  weekoffPolicyId: z.coerce.number().int().positive().nullable().optional(),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
};
