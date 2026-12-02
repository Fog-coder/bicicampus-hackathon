import request from 'supertest';
import express from 'express';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';
import { openDb } from './db.js';
import { BusinessError, errorHandler } from './errors.js';

const app = () => createApp(openDb(':memory:'));

// Una app mínima que lanza el error dado, para probar el middleware sin rutas de negocio.
function appQueLanza(err: BusinessError) {
  const a = express();
  a.get('/x', () => {
    throw err;
  });
  a.use(errorHandler);
  return a;
}

describe('api-base', () => {
  it('GET /api/health responde 200', async () => {
    const res = await request(app()).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('BusinessError 409 se convierte en { code, message }', async () => {
    const res = await request(appQueLanza(new BusinessError(409, 'ALGO', 'no se puede'))).get('/x');
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ code: 'ALGO', message: 'no se puede' });
  });

  it('BusinessError 422 se convierte en { code, message }', async () => {
    const res = await request(appQueLanza(new BusinessError(422, 'OTRO', 'no es aceptable'))).get('/x');
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ code: 'OTRO', message: 'no es aceptable' });
  });

  it('una ruta fuera de /api responde 404', async () => {
    const res = await request(app()).get('/health');
    expect(res.status).toBe(404);
  });
});
