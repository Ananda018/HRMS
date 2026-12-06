const { z } = require('zod');

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)');
const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{3,8}$/, 'Must be valid hex color');

const createLeaveTypeSchema = z.object({
  leaveTypeName: z.string().trim().min(1, 'Leave type name is required').max(100),
  daysAllowed: z.coerce.number().int().min(-1).max(366).default(0),
  isPaid: z.coerce.boolean().default(true),
  description: z.string().trim().max(1000).optional().nullable(),
  colour: hexColor.optional().default('#4154f1'),
  icon: z.string().trim().max(40).optional().default('calendar'),
  status: z.coerce.number().int().refine((v) => v === 0 || v === 1).optional().default(1),
});

const updateLeaveTypeSchema = createLeaveTypeSchema.partial();

const saveFyPolicySchema = z.object({
  financialYearId: z.coerce.number().int().positive(),
  leaveTypeId: z.coerce.number().int().positive(),
  daysAllowed: z.coerce.number().int().min(-1).max(366),
  accrualType: z.enum(['upfront', 'monthly']).default('upfront'),
  prorateForNewJoiners: z.coerce.boolean().default(true),
  carryForwardAllowed: z.coerce.boolean().default(false),
  maxCarryDays: z.coerce.number().int().min(0).max(365).default(0),
  lapseUnused: z.coerce.boolean().default(true),
});

const updateLeaveSettingsSchema = z.object({
  applySandwichRule: z.coerce.boolean().optional(),
  weeklyOffDays: z.array(z.coerce.number().int().min(0).max(6)).optional(),
  allowUserWithdraw: z.coerce.boolean().optional(),
  withdrawMode: z.enum(['direct', 'approval_required']).optional(),
  userWithdrawBeforeDays: z.coerce.number().int().min(0).max(90).optional(),
  adminWithdrawPastDays: z.coerce.number().int().min(0).max(365).optional(),
});

const applyLeaveSchema = z
  .object({
    leaveTypeId: z.coerce.number().int().positive('Please select a leave type'),
    dayType: z.enum(['full', 'half']).default('full'),
    startDate: isoDate,
    endDate: isoDate,
    reason: z.string().trim().min(1, 'Leave reason is required').max(2000),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  });

const rejectLeaveSchema = z.object({
  reason: z.string().trim().min(1, 'Rejection reason is required').max(1000),
});

const withdrawLeaveSchema = z.object({
  reason: z.string().trim().min(1, 'Withdraw reason is required').max(1000),
});

const bulkLeaveActionSchema = z
  .object({
    action: z.enum(['approve', 'reject', 'cancel']),
    ids: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one leave request'),
    rejectionReason: z.string().trim().max(1000).optional().default(''),
  })
  .refine((d) => d.action !== 'reject' || d.rejectionReason.length > 0, {
    message: 'Rejection reason is required when rejecting requests',
    path: ['rejectionReason'],
  });

const adjustBalanceSchema = z.object({
  financialYearId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive(),
  leaveTypeId: z.coerce.number().int().positive(),
  totalDays: z.coerce.number().min(-1).max(366),
  usedDays: z.coerce.number().min(0).max(366),
  reason: z.string().trim().min(1, 'Reason is mandatory for manual balance adjustment').max(500),
});

const bulkAdjustBalancesSchema = z.object({
  financialYearId: z.coerce.number().int().positive(),
  reason: z.string().trim().min(1, 'Reason is mandatory for bulk adjustment').max(500),
  adjustments: z
    .array(
      z.object({
        userId: z.coerce.number().int().positive(),
        leaveTypeId: z.coerce.number().int().positive(),
        totalDays: z.coerce.number().min(-1).max(366),
        usedDays: z.coerce.number().min(0).max(366),
      })
    )
    .min(1),
});

const createHolidaySchema = z
  .object({
    title: z.string().trim().min(1, 'Holiday title is required').max(180),
    startDate: isoDate,
    endDate: isoDate,
    bgColor: hexColor.optional().default('#fef3c7'),
    textColor: hexColor.optional().default('#92400e'),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'End date cannot be before start date',
    path: ['endDate'],
  });

const updateHolidaySchema = z.object({
  title: z.string().trim().min(1).max(180).optional(),
  startDate: isoDate.optional(),
  endDate: isoDate.optional(),
  bgColor: hexColor.optional(),
  textColor: hexColor.optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

module.exports = {
  createLeaveTypeSchema,
  updateLeaveTypeSchema,
  saveFyPolicySchema,
  updateLeaveSettingsSchema,
  applyLeaveSchema,
  rejectLeaveSchema,
  withdrawLeaveSchema,
  bulkLeaveActionSchema,
  adjustBalanceSchema,
  bulkAdjustBalancesSchema,
  createHolidaySchema,
  updateHolidaySchema,
};
