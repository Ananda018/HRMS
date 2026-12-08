const { z } = require('zod');

const checkDistanceSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

const markAttendanceSchema = z.object({
  punch_type: z.coerce.number().int().refine((v) => v === 1 || v === 2, 'punch_type must be 1 or 2'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().max(500).optional(),
});

const saveNoteSchema = z.object({
  note_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  note: z.string().trim().max(1000),
});

const updateAttendanceSettingsSchema = z.object({
  shiftName: z.string().trim().min(1).max(120).optional(),
  shiftInTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format').optional(),
  shiftOutTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format').optional(),
  graceMinutes: z.coerce.number().int().min(0).max(180).optional(),
  fullDayMinutes: z.coerce.number().int().min(60).max(1440).optional(),
  halfDayMinutes: z.coerce.number().int().min(30).max(720).optional(),
  geofenceEnabled: z.boolean().optional(),
  officeLatitude: z.coerce.number().min(-90).max(90).nullable().optional(),
  officeLongitude: z.coerce.number().min(-180).max(180).nullable().optional(),
  geofenceRadiusM: z.coerce.number().int().min(20).max(10000).optional(),
  weeklyOffDays: z.array(z.coerce.number().int().min(0).max(6)).optional(),
  allowUserWeekoffApply: z.boolean().optional(),
});

const shiftBaseSchema = {
  shiftName: z.string().trim().min(1, 'Shift name is required').max(120),
  shiftInTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  shiftOutTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  graceMinutes: z.coerce.number().int().min(0).max(1440),
  halfDayMinutes: z.coerce.number().int().min(1).max(1440),
  fullDayMinutes: z.coerce.number().int().min(1).max(1440),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

const createShiftSchema = z.object(shiftBaseSchema);

const updateShiftSchema = z.object({
  shiftName: shiftBaseSchema.shiftName.optional(),
  shiftInTime: shiftBaseSchema.shiftInTime.optional(),
  shiftOutTime: shiftBaseSchema.shiftOutTime.optional(),
  graceMinutes: shiftBaseSchema.graceMinutes.optional(),
  halfDayMinutes: shiftBaseSchema.halfDayMinutes.optional(),
  fullDayMinutes: shiftBaseSchema.fullDayMinutes.optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const weekoffRulesSchema = z.record(
  z.enum(['0', '1', '2', '3', '4', '5', '6']),
  z.record(z.enum(['1', '2', '3', '4', '5']), z.enum(['none', 'full', 'half']))
);

const createWeekoffPolicySchema = z.object({
  policyName: z.string().trim().min(1, 'Week-off calendar name is required').max(120),
  rules: weekoffRulesSchema.optional().default({}),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const updateWeekoffPolicySchema = z.object({
  policyName: z.string().trim().min(1).max(120).optional(),
  rules: weekoffRulesSchema.optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const assignWeekoffPolicySchema = z.object({
  policyId: z.coerce.number().int().positive().nullable(),
  userIds: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one employee'),
});

module.exports = {
  checkDistanceSchema,
  markAttendanceSchema,
  saveNoteSchema,
  updateAttendanceSettingsSchema,
  createShiftSchema,
  updateShiftSchema,
  createWeekoffPolicySchema,
  updateWeekoffPolicySchema,
  assignWeekoffPolicySchema,
};
