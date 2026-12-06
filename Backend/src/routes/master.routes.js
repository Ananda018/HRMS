const express = require('express');
const masterController = require('../controllers/master.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  createProjectStatusSchema,
  updateProjectStatusSchema,
  createEffortTypeSchema,
  updateEffortTypeSchema,
  createWorkStatusSchema,
  updateWorkStatusSchema,
} = require('../validators/master.validator');

const router = express.Router();

router.use(authenticate);

// Shared dropdown bootstrap available to any authenticated user (tasks, projects, efforts)
router.get('/bootstrap', masterController.getDropdownBootstrap);

router.get('/project-statuses', authorize('masters', 'view'), masterController.listProjectStatuses);
router.post(
  '/project-statuses',
  authorize('masters', 'manage'),
  validate(createProjectStatusSchema),
  masterController.createProjectStatus
);
router.patch(
  '/project-statuses/:id',
  authorize('masters', 'manage'),
  validate(updateProjectStatusSchema),
  masterController.updateProjectStatus
);
router.delete(
  '/project-statuses/:id',
  authorize('masters', 'manage'),
  masterController.deleteProjectStatus
);

router.get('/effort-types', authorize('masters', 'view'), masterController.listEffortTypes);
router.post(
  '/effort-types',
  authorize('masters', 'manage'),
  validate(createEffortTypeSchema),
  masterController.createEffortType
);
router.patch(
  '/effort-types/:id',
  authorize('masters', 'manage'),
  validate(updateEffortTypeSchema),
  masterController.updateEffortType
);
router.delete(
  '/effort-types/:id',
  authorize('masters', 'manage'),
  masterController.deleteEffortType
);

router.get('/work-statuses', authorize('masters', 'view'), masterController.listWorkStatuses);
router.post(
  '/work-statuses',
  authorize('masters', 'manage'),
  validate(createWorkStatusSchema),
  masterController.createWorkStatus
);
router.patch(
  '/work-statuses/:id',
  authorize('masters', 'manage'),
  validate(updateWorkStatusSchema),
  masterController.updateWorkStatus
);
router.delete(
  '/work-statuses/:id',
  authorize('masters', 'manage'),
  masterController.deleteWorkStatus
);

module.exports = router;
