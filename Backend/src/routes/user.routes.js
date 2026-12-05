const express = require('express');
const userController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createUserSchema, updateUserSchema } = require('../validators/user.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('employees', 'view'), userController.listUsers);
router.get('/roles', authorize('employees', 'view'), userController.listRoles);
router.post('/', authorize('employees', 'create'), validate(createUserSchema), userController.createUser);
router.patch('/:id', authorize('employees', 'edit'), validate(updateUserSchema), userController.updateUser);
router.delete('/:id', authorize('employees', 'delete'), userController.deleteUser);

module.exports = router;
