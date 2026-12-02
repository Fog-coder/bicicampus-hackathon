import type { ErrorRequestHandler } from 'express';

export class BusinessError extends Error {
  constructor(
    public readonly status: 409 | 422,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// Express 5 exige los 4 parámetros para reconocer un middleware de errores.
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (err instanceof BusinessError) {
    res.status(err.status).json({ code: err.code, message: err.message });
    return;
  }
  next(err);
};
