function errorHandler(err, req, res, next) {
  // Avoid leaking internals
  const status = err.statusCode || err.status || 500;
  const message = status === 500 ? 'Internal server error' : (err.message || 'Request failed');
  res.status(status).json({ message });
}

module.exports = { errorHandler };

