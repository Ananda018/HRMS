const express = require('express');
const departmentController = require('../controllers/department.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  createDepartmentSchema,
  updateDepartmentSchema,
} = require('../validators/department.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('departments', 'view'), departmentController.listDepartments);
router.post(
  '/',
  authorize('departments', 'create'),
  validate(createDepartmentSchema),
  departmentController.createDepartment
);
router.patch(
  '/:id',
  authorize('departments', 'edit'),
  validate(updateDepartmentSchema),
  departmentController.updateDepartment
);
router.put(
  '/:id',
  authorize('departments', 'edit'),
  validate(updateDepartmentSchema),
  departmentController.updateDepartment
);
router.delete('/:id', authorize('departments', 'edit'), departmentController.deleteDepartment);

module.exports = router;
