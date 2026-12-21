const { ApiError } = require('../utils/ApiError');

// Validates req[source] against a zod schema and replaces it with the parsed value
const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(new ApiError(400, 'Validation failed', details));
  }
  // req.query is a getter in Express 5, so store parsed query separately
  if (source === 'query') req.validatedQuery = result.data;
  else req[source] = result.data;
  next();
};

module.exports = validate;
