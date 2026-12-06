const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const clientService = require('../services/client.service');

const listClients = asyncHandler(async (req, res) => {
  const clients = await clientService.listClients(req.user.companyId);
  return sendSuccess(res, { clients });
});

const createClient = asyncHandler(async (req, res) => {
  const client = await clientService.createClient(req.user.companyId, req.user.id, req.body);
  return sendCreated(res, { client }, 'Client created.');
});

const updateClient = asyncHandler(async (req, res) => {
  const client = await clientService.updateClient(req.user.companyId, req.params.id, req.body);
  return sendSuccess(res, { client }, 'Client updated.');
});

const deleteClient = asyncHandler(async (req, res) => {
  const data = await clientService.deleteClient(req.user.companyId, req.params.id);
  return sendSuccess(res, data, 'Client removed.');
});

module.exports = {
  listClients,
  createClient,
  updateClient,
  deleteClient,
};
