import { describe, expect, it } from 'vitest';
import request from 'supertest';
import express from 'express';
import { apiErrorSchema, registerInputSchema } from '@medwaste/shared';
import { createApp } from '../app.js';
import { errorHandler } from '../middleware/errors.js';
import { validateBody } from '../middleware/validate.js';

describe('API foundation', () => {
  const app = createApp({ requireDatabase: false });
  it('reports health without a database', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);
    expect(response.body.data).toMatchObject({ status: 'ok', db: 'unconfigured' });
    expect(response.body.data.time).toBeTruthy();
  });
  it('uses the documented 404 error envelope', async () => {
    const response = await request(app).get('/api/v1/missing').expect(404);
    expect(apiErrorSchema.parse(response.body)).toEqual({ code: 'NOT_FOUND', message: 'The requested resource was not found.' });
  });
  it('uses the documented error envelope for malformed JSON', async () => {
    const response = await request(app).post('/api/v1/health').set('Content-Type', 'application/json').send('{').expect(400);
    expect(apiErrorSchema.parse(response.body)).toMatchObject({ code: 'VALIDATION_ERROR', message: 'The request could not be processed.' });
  });
  it('serves the canonical URL and checks the injected database', async () => {
    const connected = createApp({ requireDatabase: true, checkDatabase: async () => {} });
    const response = await request(connected).get('/api/health').expect(200);
    expect(response.body.data).toMatchObject({ status: 'ok', db: 'up' });
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
  it('returns 503 when the configured database fails, without leaking its error', async () => {
    const unavailable = createApp({ requireDatabase: true, checkDatabase: async () => { throw new Error('private database credentials'); } });
    const response = await request(unavailable).get('/api/health').expect(503);
    expect(response.body.data).toMatchObject({ status: 'unavailable', db: 'down' });
    expect(response.text).not.toContain('private');
  });
  it('does not report a production instance healthy without a database', async () => {
    const response = await request(createApp({ requireDatabase: true })).get('/api/health').expect(503);
    expect(response.body.data.db).toBe('unconfigured');
  });
  it('validates input with the existing shared schema and returns field errors', async () => {
    const validationApp = express();
    validationApp.use(express.json());
    validationApp.post('/validate', validateBody(registerInputSchema), (req, res) => res.json({ data: req.body.email }));
    validationApp.use(errorHandler);
    const invalid = await request(validationApp).post('/validate').send({ email: 'invalid' }).expect(422);
    expect(apiErrorSchema.parse(invalid.body).code).toBe('VALIDATION_ERROR');
    expect(invalid.body.details.email).toBeTruthy();
    const valid = await request(validationApp).post('/validate').send({
      facilityName: 'Test Clinic', contactName: 'Test Person', phone: '+201000000123', email: 'TEST@example.com', password: 'SafePassword123!',
    }).expect(200);
    expect(valid.body.data).toBe('test@example.com');
  });
  it('never leaks unexpected exception messages', async () => {
    const failing = express();
    failing.get('/failure', () => { throw new Error('postgresql://private:password@host'); });
    failing.use(errorHandler);
    const response = await request(failing).get('/failure').expect(500);
    expect(apiErrorSchema.parse(response.body).code).toBe('INTERNAL_SERVER_ERROR');
    expect(response.text).not.toContain('postgresql');
  });
});
