import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../../index';
import { createUser, authed } from '../../test/factories';

/**
 * PATCH /auth/me/profile: the avatar emoji and, since beta Phase 3b, the daily
 * focus target, kept with the account. GET /auth/me returns the target so a
 * reinstall or a second phone reads it back.
 */
describe('PATCH /auth/me/profile', () => {
  it('still changes only the avatar', async () => {
    const user = await createUser();
    const res = await authed(user).patch('/auth/me/profile').send({ avatarEmoji: '🦊' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ avatarEmoji: '🦊', dailyFocusMinutes: null });
  });

  it('saves the daily target alone, and GET /auth/me reads it back', async () => {
    const user = await createUser();
    const res = await authed(user).patch('/auth/me/profile').send({ dailyFocusMinutes: 180 });
    expect(res.status).toBe(200);
    expect(res.body.data.dailyFocusMinutes).toBe(180);

    const me = await authed(user).get('/auth/me');
    expect(me.body.data.dailyFocusMinutes).toBe(180);
  });

  it('saves both at once, at the bounds', async () => {
    const user = await createUser();
    const low = await authed(user).patch('/auth/me/profile').send({ avatarEmoji: '🐢', dailyFocusMinutes: 15 });
    expect(low.body.data).toEqual({ avatarEmoji: '🐢', dailyFocusMinutes: 15 });
    const high = await authed(user).patch('/auth/me/profile').send({ dailyFocusMinutes: 480 });
    expect(high.body.data).toEqual({ avatarEmoji: '🐢', dailyFocusMinutes: 480 });
  });

  it('refuses an empty body', async () => {
    const user = await createUser();
    const res = await authed(user).patch('/auth/me/profile').send({});
    expect(res.status).toBe(400);
  });

  it('refuses a target out of range, with its code', async () => {
    const user = await createUser();
    for (const minutes of [14, 481, 0, -30]) {
      const res = await authed(user).patch('/auth/me/profile').send({ dailyFocusMinutes: minutes });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('DAILY_TARGET_OUT_OF_RANGE');
    }
  });

  it('refuses a target that is not a whole number, with its code', async () => {
    const user = await createUser();
    for (const minutes of [90.5, '120', null, true]) {
      const res = await authed(user).patch('/auth/me/profile').send({ dailyFocusMinutes: minutes });
      expect(res.status).toBe(400);
      expect(res.body.code).toBe('DAILY_TARGET_INVALID');
    }
    // Nothing was saved by any of them.
    expect((await authed(user).get('/auth/me')).body.data.dailyFocusMinutes).toBeNull();
  });

  it('keeps each account to its own target', async () => {
    const a = await createUser();
    const b = await createUser();
    await authed(b).patch('/auth/me/profile').send({ dailyFocusMinutes: 60 });
    await authed(a).patch('/auth/me/profile').send({ dailyFocusMinutes: 300 });

    expect((await authed(b).get('/auth/me')).body.data.dailyFocusMinutes).toBe(60);
    expect((await authed(a).get('/auth/me')).body.data.dailyFocusMinutes).toBe(300);
  });

  it('needs a signed-in user', async () => {
    const res = await request(app).patch('/auth/me/profile').send({ dailyFocusMinutes: 120 });
    expect(res.status).toBe(401);
  });
});
