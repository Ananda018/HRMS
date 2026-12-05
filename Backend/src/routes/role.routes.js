const express = require('express');
const roleController = require('../controllers/role.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createRoleSchema, updateRoleSchema } = require('../validators/role.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('roles', 'view'), roleController.listRoles);
router.post('/', authorize('roles', 'create'), validate(createRoleSchema), roleController.createRole);
router.patch('/:id', authorize('roles', 'edit'), validate(updateRoleSchema), roleController.updateRole);
router.delete('/:id', authorize('roles', 'delete'), roleController.deleteRole);

module.exports = router;
