const express = require('express');
const taskController = require('../controllers/task.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const {
  createTaskSchema,
  updateTaskSchema,
  completeTaskSchema,
  reviewTaskSchema,
  closeTaskSchema,
  bulkDeleteSchema,
  addCommentSchema,
} = require('../validators/task.validator');

const taskUpload = require('../middlewares/taskUpload.middleware');
const router = express.Router();

router.use(authenticate);

router.get('/', authorize('tasks', 'view'), taskController.listWorkspace);
router.get('/daily-board', authorize('tasks', 'view'), taskController.getDailyBoard);
router.get('/old-pending', authorize('tasks', 'view'), taskController.getOldPending);
router.get('/board', authorize('tasks', 'view'), taskController.getBoard);
router.get('/calendar', authorize('tasks', 'view'), taskController.getCalendar);
router.post(
  '/',
  authorize('tasks', 'create'),
  taskUpload,
  validate(createTaskSchema),
  taskController.createTasks
);
router.patch(
  '/:id',
  authorize('tasks', 'view'),
  validate(updateTaskSchema),
  taskController.updateTask
);
router.post(
  '/bulk-delete',
  authorize('tasks', 'view'),
  validate(bulkDeleteSchema),
  taskController.bulkDeleteTasks
);

router.post(
  '/:id/complete',
  authorize('tasks', 'view'),
  taskUpload,
  validate(completeTaskSchema),
  taskController.completeTask
);
router.post(
  '/:id/review',
  authorize('tasks', 'view'),
  validate(reviewTaskSchema),
  taskController.reviewTask
);
router.post(
  '/:id/close',
  authorize('tasks', 'view'),
  validate(closeTaskSchema),
  taskController.closeTask
);
router.delete('/:id', authorize('tasks', 'view'), taskController.deleteTask);

router.get('/:id/images', authorize('tasks', 'view'), taskController.listImages);
router.get('/:id/comments', authorize('tasks', 'view'), taskController.listComments);
router.post(
  '/:id/comments',
  authorize('tasks', 'view'),
  validate(addCommentSchema),
  taskController.addComment
);

module.exports = router;
