const express = require('express');
const clientController = require('../controllers/client.controller');
const { authenticate, authorize } = require('../middlewares/auth.middleware');
const validate = require('../middlewares/validate.middleware');
const { createClientSchema, updateClientSchema } = require('../validators/client.validator');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize('clients', 'view'), clientController.listClients);
router.post('/', authorize('clients', 'create'), validate(createClientSchema), clientController.createClient);
router.patch('/:id', authorize('clients', 'edit'), validate(updateClientSchema), clientController.updateClient);
router.delete('/:id', authorize('clients', 'delete'), clientController.deleteClient);

module.exports = router;
