const express = require('express');
const effortController = require('../controllers/effort.controller');
const { authenticate } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { bookEffortSchema } = require('../validators/effort.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', effortController.listEfforts);
router.post('/book', validate(bookEffortSchema), effortController.bookEffort);

module.exports = router;
