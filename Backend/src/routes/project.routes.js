const express = require('express');
const projectController = require('../controllers/project.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  createProjectSchema,
  updateProjectSchema,
  createProjectTaskSchema,
  updateProjectTaskSchema,
} = require('../validators/project.validator');

const router = express.Router();

router.use(authenticate);

// Project Task Board (read-only across projects)
router.get('/task-board', authorize('project_tasks', 'view'), projectController.getTaskBoard);

// Update / Delete individual project backlog item
router.patch(
  '/tasks/:taskId',
  authorize('project_tasks', 'edit'),
  validate(updateProjectTaskSchema),
  projectController.updateProjectTask
);
router.delete('/tasks/:taskId', authorize('project_tasks', 'delete'), projectController.deleteProjectTask);

// Project CRUD
router.get('/', authorize('projects', 'view'), projectController.listProjects);
router.post('/', authorize('projects', 'create'), validate(createProjectSchema), projectController.createProject);
router.get('/:id/booking-info', projectController.getProjectBookingInfo);
router.get('/:id', authorize('projects', 'view'), projectController.getProject);
router.patch('/:id', authorize('projects', 'edit'), validate(updateProjectSchema), projectController.updateProject);
router.delete('/:id', authorize('projects', 'delete'), projectController.deleteProject);

// Project Task List per project (plus Task Assign dropdown API)
router.get('/:projectId/tasks/for-dropdown', projectController.getProjectTasksForDropdown);
router.get('/:projectId/tasks', authorize('project_tasks', 'view'), projectController.listProjectTasks);
router.post(
  '/:projectId/tasks',
  authorize('project_tasks', 'create'),
  validate(createProjectTaskSchema),
  projectController.createProjectTask
);

module.exports = router;
