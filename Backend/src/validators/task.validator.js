const { z } = require('zod');

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const validDate = z
  .string()
  .regex(dateRegex)
  .refine((value) => {
    const d = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }, 'Choose a valid calendar date');
const timeRegex = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const createTaskSchema = z.object({
  completionImageRequired: z.boolean().optional().default(false),
  projectId: z.coerce.number().int().positive().nullable().optional(),
  projectTaskId: z.coerce.number().int().positive().nullable().optional(),
  startEarly: z.boolean().optional().default(false),
  taskDate: validDate.optional(),
  title: z.string().trim().min(1, 'Enter a task title').max(500),
  details: z.string().trim().max(3000).optional().or(z.literal('')),
  assigneeIds: z.array(z.coerce.number().int().positive()).min(1, 'Choose at least one employee'),
  dueDate: validDate,
  dueTime: z
    .string()
    .trim()
    .regex(timeRegex, 'Choose a valid due time (HH:MM)')
    .optional()
    .or(z.literal('')),
  estimateMinutes: z.coerce.number().int().min(0).max(59940).optional().default(0),
  priority: z.coerce
    .number()
    .int()
    .refine((v) => v === 1 || v === 2 || v === 3, 'Invalid priority')
    .optional()
    .default(2),
  approvalMode: z.enum(['none', 'any', 'specific']).optional().default('none'),
  approvalUserId: z.coerce.number().int().positive().nullable().optional(),
  repeatDays: z.coerce.number().int().min(1).max(10).nullable().optional(),
  repeatType: z
    .enum(['none', 'daily', 'weekdays', 'biweekly', 'monthly', 'quarterly', 'yearly'])
    .optional()
    .default('none'),
  repeatUntil: validDate.optional().or(z.literal('')),
  repeatWeekday: z.coerce.number().int().min(1).max(7).optional().default(1),
  repeatWeekdays: z.array(z.coerce.number().int().min(1).max(7)).optional().default([]),
  repeatMonthDay: z.coerce.number().int().min(1).max(31).optional(),
});

const updateTaskSchema = z.object({
  projectId: z.coerce.number().int().positive().nullable().optional(),
  projectTaskId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1, 'Enter a task title').max(500).optional(),
  details: z.string().trim().max(3000).optional().or(z.literal('')),
  estimateMinutes: z.coerce.number().int().min(0).max(59940).optional(),
  priority: z.coerce
    .number()
    .int()
    .refine((v) => v === 1 || v === 2 || v === 3, 'Invalid priority')
    .optional(),
});

const completeTaskSchema = z.object({
  note: z.string().trim().max(2000).optional().or(z.literal('')),
  actualMinutes: z.coerce.number().int().min(0).max(59940).optional().default(0),
});

const reviewTaskSchema = z
  .object({
    rescheduleDate: validDate.optional(),
    decision: z.enum(['approve', 'reject']),
    note: z.string().trim().max(1000).optional().or(z.literal('')),
  })
  .refine((data) => data.decision !== 'reject' || !!data.rescheduleDate, {
    message: 'Choose a reschedule date',
    path: ['rescheduleDate'],
  });

const closeTaskSchema = z.object({
  reason: z.string().trim().min(1, 'Enter a close reason').max(500),
});

const bulkDeleteSchema = z.object({
  taskIds: z.array(z.coerce.number().int().positive()).min(1).max(300),
});

const addCommentSchema = z.object({
  comment: z.string().trim().min(1, 'Write a comment').max(2000),
});

module.exports = {
  createTaskSchema,
  updateTaskSchema,
  completeTaskSchema,
  reviewTaskSchema,
  closeTaskSchema,
  bulkDeleteSchema,
  addCommentSchema,
};
