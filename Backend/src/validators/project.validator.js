const { z } = require('zod');

const isoDateOptional = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)')
  .optional()
  .or(z.literal(''))
  .nullable();

const createProjectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(200),
  description: z.string().trim().max(4000).optional().nullable(),
  statusId: z.coerce.number().int().positive('Project status is required'),
  type: z.enum(['Own', 'Prospect', 'Lost']).optional().default('Own'),
  clientId: z.coerce.number().int().positive().optional().nullable(),
  projectTimeType: z.enum(['Onetime', 'Monthlytime']).optional().default('Onetime'),
  estimatedHours: z.coerce.number().min(0).max(100000).optional().default(0),
  hourMonth: z.coerce.number().min(0).max(10000).optional().default(0),
  startDate: isoDateOptional,
  deadline: isoDateOptional,
  parentId: z.coerce.number().int().positive().optional().nullable(),
  spocId: z.coerce.number().int().positive().optional().nullable(),
  temporaryUrl: z.string().trim().max(500).optional().nullable(),
  permanentUrl: z.string().trim().max(500).optional().nullable(),
  billable: z.coerce.number().int().refine((v) => v === 1 || v === 2, 'Billable must be 1 or 2').optional().default(2),
  active: z.coerce.number().int().refine((v) => v === 0 || v === 1).optional().default(0),
});

const updateProjectSchema = createProjectSchema.partial();

const createProjectTaskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(500),
  description: z.string().trim().max(4000).optional().nullable(),
  startDate: isoDateOptional,
  dueDate: isoDateOptional,
  estimatedHour: z.coerce.number().int().min(0).max(1000).optional().nullable(),
  estimatedMin: z.coerce.number().int().min(0).max(59).optional().nullable(),
  assignedTo: z.coerce.number().int().positive().optional().nullable(),
  isRecurring: z.coerce.boolean().optional().default(false),
  sortOrder: z.coerce.number().int().min(0).max(9999).optional().default(0),
});

const updateProjectTaskSchema = createProjectTaskSchema.partial().extend({
  status: z.coerce.number().int().min(1).max(3).optional(),
});

module.exports = {
  createProjectSchema,
  updateProjectSchema,
  createProjectTaskSchema,
  updateProjectTaskSchema,
};
