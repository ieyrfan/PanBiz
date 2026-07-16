export function validate(schema) {
  return async (request, reply) => {
    try {
      request.body = schema.parse(request.body);
    } catch (err) {
      const issues = err.errors?.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      })) || [{ message: err.message }];
      return reply.code(400).send({
        error: 'Validation failed',
        details: issues,
      });
    }
  };
}

export function validateQuery(schema) {
  return async (request, reply) => {
    try {
      request.query = schema.parse(request.query);
    } catch (err) {
      const issues = err.errors?.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      })) || [{ message: err.message }];
      return reply.code(400).send({
        error: 'Invalid query parameters',
        details: issues,
      });
    }
  };
}

export function validateParams(schema) {
  return async (request, reply) => {
    try {
      request.params = schema.parse(request.params);
    } catch (err) {
      const issues = err.errors?.map(e => ({
        field: e.path.join('.'),
        message: e.message,
      })) || [{ message: err.message }];
      return reply.code(400).send({
        error: 'Invalid path parameters',
        details: issues,
      });
    }
  };
}
