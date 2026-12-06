const { z } = require('zod');

const statusEnum = z.enum(['active', 'inactive']).optional();

const createProjectStatusSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
  status: statusEnum.default('active'),
});

const updateProjectStatusSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100).optional(),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  status: statusEnum,
});

const createEffortTypeSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  status: statusEnum.default('active'),
});

const updateEffortTypeSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120).optional(),
  status: statusEnum,
});

const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{3,8}$/, 'Color must be a valid hex code (e.g. #ecfdf5)');

const createWorkStatusSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  backgroundColor: hexColor.optional().default('#ffffff'),
  borderColor: hexColor.optional().default('#dfe3ee'),
  isSchedule: z.coerce.boolean().optional().default(true),
  isReassign: z.coerce.boolean().optional().default(false),
  status: statusEnum.default('active'),
});

const updateWorkStatusSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120).optional(),
  backgroundColor: hexColor.optional(),
  borderColor: hexColor.optional(),
  isSchedule: z.coerce.boolean().optional(),
  isReassign: z.coerce.boolean().optional(),
  status: statusEnum,
});

module.exports = {
  createProjectStatusSchema,
  updateProjectStatusSchema,
  createEffortTypeSchema,
  updateEffortTypeSchema,
  createWorkStatusSchema,
  updateWorkStatusSchema,
};
