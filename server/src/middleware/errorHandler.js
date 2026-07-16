export function errorHandler(fastify) {
  fastify.setErrorHandler((err, request, reply) => {
    const status = err.statusCode || 500;

    if (status >= 500) {
      console.error('Internal error:', {
        err: err.message,
        stack: err.stack,
        url: request.url,
        method: request.method,
        user: request.user?.id,
      });
    }

    if (err.code === '23505') {
      return reply.code(409).send({
        error: 'Resource already exists',
        details: err.detail,
      });
    }

    if (err.code === '23503') {
      return reply.code(400).send({
        error: 'Referenced resource not found',
        details: err.detail,
      });
    }

    if (err.code === '22P02') {
      return reply.code(400).send({
        error: 'Invalid input format',
      });
    }

    const message = status >= 500 && !config?.isDev
      ? 'Internal server error'
      : err.message;

    reply.code(status).send({
      error: message,
      ...(config?.isDev && { stack: err.stack }),
    });
  });
}

let config;
export function setConfig(c) { config = c; }
