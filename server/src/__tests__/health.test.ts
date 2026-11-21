import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';

describe('API foundation', () => {
  it('reports health without a database', async () => {
    const response = await request(app).get('/api/v1/health').expect(200);
    expect(response.body.data).toMatchObject({ status: 'ok', db: 'unconfigured' });
    expect(response.body.data.time).toBeTruthy();
  });
  it('uses the documented 404 error envelope', async () => {
    const response = await request(app).get('/api/v1/missing').expect(404);
    expect(response.body).toEqual({ error: { code: 'NOT_FOUND', message: 'The requested resource was not found.' } });
  });
  it('uses the documented error envelope for malformed JSON', async () => {
    const response = await request(app).post('/api/v1/health').set('Content-Type', 'application/json').send('{').expect(400);
    expect(response.body.error).toMatchObject({ code: 'BAD_REQUEST', message: 'The request could not be processed.' });
  });
});
