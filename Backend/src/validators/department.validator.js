const { z } = require('zod');

const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name must be at least 2 characters').max(120),
});

module.exports = {
  createDepartmentSchema,
};
