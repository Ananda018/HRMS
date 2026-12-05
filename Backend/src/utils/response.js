const sendSuccess = (res, data = null, message = 'OK', statusCode = 200) => {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
};

const sendCreated = (res, data = null, message = 'Created') => {
  return sendSuccess(res, data, message, 201);
};

module.exports = {
  sendSuccess,
  sendCreated,
};
