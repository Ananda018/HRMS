const { z } = require('zod');
const { PERMISSION_CATALOG } = require('../constants/roles');

const allowedActionsByModule = new Map(
  PERMISSION_CATALOG.map((item) => [item.module, new Set(item.actions.map((a) => a.key))])
);

const permissionsSchema = z
  .record(z.string(), z.array(z.string()))
  .transform((raw) => {
    const clean = {};
    for (const [moduleKey, actions] of Object.entries(raw || {})) {
      const allowed = allowedActionsByModule.get(moduleKey);
      if (!allowed) continue;
      const filtered = [...new Set(actions.filter((action) => allowed.has(action)))];
      if (filtered.length > 0) {
        clean[moduleKey] = filtered;
      }
    }
    return clean;
  });

const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name must be at least 2 characters').max(60),
  permissions: permissionsSchema.optional().default({}),
});

const updateRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name must be at least 2 characters').max(60).optional(),
  permissions: permissionsSchema.optional(),
});

module.exports = {
  createRoleSchema,
  updateRoleSchema,
};
