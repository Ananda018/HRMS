const express = require('express');
const departmentController = require('../controllers/department.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createDepartmentSchema } = require('../validators/department.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('departments', 'view'), departmentController.listDepartments);
router.post('/', authorize('departments', 'create'), validate(createDepartmentSchema), departmentController.createDepartment);

module.exports = router;
