import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import app from '../../index';

/**
 * GET /app/requirements: the minimum app version, against the real app. It
 * touches no table, but runs through the real middleware stack (public, before
 * the auth middleware, behind the general rate limit).
 */

const KEYS = ['MIN_APP_VERSION', 'APP_STORE_URL', 'PLAY_STORE_URL'] as const;
const saved = Object.fromEntries(KEYS.map((k) => [k, process.env[k]]));

afterEach(() => {
  for (const k of KEYS) {
    if (saved[k] === undefined) delete process.env[k];
    else process.env[k] = saved[k];
  }
});

describe('GET /app/requirements', () => {
  it('answers without signing in, with no minimum when none is set', async () => {
    for (const k of KEYS) delete process.env[k];

    const res = await request(app).get('/app/requirements');

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({ success: true, data: { minVersion: null, iosStoreUrl: null, androidStoreUrl: null } });
  });

  it('returns the minimum and the store pages from the environment', async () => {
    process.env.MIN_APP_VERSION = ' 2.1.0 ';
    process.env.APP_STORE_URL = 'https://apps.apple.com/app/id123';
    process.env.PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.example';

    const res = await request(app).get('/app/requirements');

    expect(res.body.data).toEqual({
      minVersion: '2.1.0',
      iosStoreUrl: 'https://apps.apple.com/app/id123',
      androidStoreUrl: 'https://play.google.com/store/apps/details?id=com.example',
    });
  });

  it('enforces nothing for a malformed minimum, and drops a non-https store link', async () => {
    process.env.MIN_APP_VERSION = '2.1';
    process.env.APP_STORE_URL = 'javascript:alert(1)';

    const res = await request(app).get('/app/requirements');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ minVersion: null, iosStoreUrl: null });
  });

  it('ignores a token that is not valid, since the route is public', async () => {
    const res = await request(app).get('/app/requirements').set('Authorization', 'Bearer not-a-token');
    expect(res.status).toBe(200);
  });
});
