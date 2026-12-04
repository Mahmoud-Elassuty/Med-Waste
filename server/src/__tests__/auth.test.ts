import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';

describe('B2 authentication boundaries', () => {
  const app = createApp({ requireDatabase: false });

  it('requires a bearer token for account and dashboard routes', async () => {
    for (const path of ['/api/auth/me', '/api/admin/overview', '/api/me/profile']) {
      const response = await request(app).get(path).expect(401);
      expect(response.body.code).toBe('UNAUTHORIZED');
    }
  });

  it('rejects malformed registration before contacting Supabase', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'bad' })
      .expect(422);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('does not accept cookie actions from an untrusted browser origin', async () => {
    const response = await request(app)
      .post('/api/auth/refresh')
      .set('Origin', 'https://untrusted.example')
      .expect(403);
    expect(response.body.code).toBe('FORBIDDEN');
  });

  it('does not provide a session without a refresh cookie', async () => {
    const response = await request(app).post('/api/auth/refresh').expect(401);
    expect(response.body.code).toBe('UNAUTHORIZED');
  });

  it('redirects repeated Google sign-in attempts to a readable login error', async () => {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await request(app).get('/api/auth/google/callback?error=access_denied').expect(303);
    }
    const response = await request(app).get('/api/auth/google/callback?error=access_denied').expect(303);
    expect(response.headers.location).toContain('/login?google_error=rate_limited');
    expect(response.body).not.toMatchObject({ code: 'RATE_LIMITED' });
  });
});
