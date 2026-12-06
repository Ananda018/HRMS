const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendCreated } = require('../utils/response');
const effortService = require('../services/effort.service');

const listEfforts = asyncHandler(async (req, res) => {
  const data = await effortService.listEfforts(req.user.companyId, req.user, req.query);
  return sendSuccess(res, data);
});

const bookEffort = asyncHandler(async (req, res) => {
  const result = await effortService.bookEffort(req.user.companyId, req.user, req.body);
  return sendCreated(res, result, 'Effort booked successfully.');
});

module.exports = {
  listEfforts,
  bookEffort,
};
