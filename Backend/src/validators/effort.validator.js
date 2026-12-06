const { z } = require('zod');

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const bookEffortSchema = z.object({
  taskId: z.coerce.number().int().positive().optional().nullable(),
  userId: z.coerce.number().int().positive().optional().nullable(),
  projectId: z.coerce.number().int().positive().optional().nullable(),
  projectTaskId: z.coerce.number().int().positive().optional().nullable(),
  effortTypeId: z.coerce.number().int().positive('Please select an Effort Type'),
  workStatusId: z.coerce.number().int().positive('Please select a Work Status'),
  dateAdded: z.string().regex(dateRegex, 'Valid date (YYYY-MM-DD) is required'),
  hour: z.coerce.number().int().min(0, 'Hour must be 0-24').max(24, 'Hour must be 0-24'),
  min: z.coerce.number().int().min(0, 'Minutes must be 0-59').max(59, 'Minutes must be 0-59'),
  description: z.string().trim().min(1, 'Please enter work description').max(4000),
  priority: z.coerce.number().int().min(1).max(3).optional().default(3),
});

module.exports = {
  bookEffortSchema,
};
