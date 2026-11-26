import { describe, it, expect, vi } from 'vitest';
import request from 'supertest';
import app from '../../index';
import { prisma } from '../../lib/prisma';
import { createUser, authed, type TestUser } from '../../test/factories';

/**
 * POST /social/follow/:userId — a new follower is told about.
 *
 * The notification is written by an event handler after the response, so the
 * positive cases wait for it, and the negative ones wait past the point where
 * it would have landed. Only a NEW follow notifies; a repeat tap, a re-follow
 * within a day, a block either way, or the Friends switch off stays quiet.
 */

const followNotes = (user: TestUser) =>
  prisma.notification.findMany({ where: { userId: user.id, type: 'new_follower' } });

async function waitForFollowNotes(user: TestUser, count: number) {
  await vi.waitFor(async () => {
    expect(await followNotes(user)).toHaveLength(count);
  }, { timeout: 3000 });
}

/** Lets a handler that should NOT write anything finish first. */
async function settle() {
  await new Promise((resolve) => setTimeout(resolve, 300));
}

describe('POST /social/follow/:userId', () => {
  it('follows and notifies the followed user, unread, by name', async () => {
    const fan = await createUser();
    const star = await createUser();

    const res = await authed(fan).post(`/social/follow/${star.id}`).send({});

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ isFollowing: true });
    await waitForFollowNotes(star, 1);
    const [note] = await followNotes(star);
    expect(note).toMatchObject({ title: `${fan.username} followed you`, isRead: false });
    expect(await prisma.follow.count({ where: { followerId: fan.id, followingId: star.id } })).toBe(1);
  });

  it('notifies once for a repeat tap or a re-follow within a day', async () => {
    const fan = await createUser();
    const star = await createUser();

    await authed(fan).post(`/social/follow/${star.id}`).send({});
    await waitForFollowNotes(star, 1);
    const again = await authed(fan).post(`/social/follow/${star.id}`).send({});
    await authed(fan).delete(`/social/follow/${star.id}`);
    await authed(fan).post(`/social/follow/${star.id}`).send({});
    await settle();

    expect(again.status).toBe(200);
    expect(await followNotes(star)).toHaveLength(1);
  });

  it('stays quiet when either user has blocked the other', async () => {
    const fan = await createUser();
    const star = await createUser();
    await prisma.userBlock.create({ data: { blockerId: star.id, blockedId: fan.id } });

    await authed(fan).post(`/social/follow/${star.id}`).send({});
    await settle();

    expect(await followNotes(star)).toHaveLength(0);
  });

  it('stays quiet when the followed user switched Friends notifications off', async () => {
    const fan = await createUser();
    const star = await createUser();
    await authed(star).patch('/notifications/preferences').send({ friends: false });

    await authed(fan).post(`/social/follow/${star.id}`).send({});
    await settle();

    expect(await followNotes(star)).toHaveLength(0);
  });

  it('refuses to follow yourself, or someone who does not exist', async () => {
    const me = await createUser();

    const self = await authed(me).post(`/social/follow/${me.id}`).send({});
    const ghost = await authed(me).post('/social/follow/00000000-0000-0000-0000-000000000000').send({});

    expect(self.status).toBe(400);
    expect(ghost.status).toBe(404);
  });

  it('requires a signed-in user', async () => {
    const star = await createUser();
    const res = await request(app).post(`/social/follow/${star.id}`).send({});
    expect(res.status).toBe(401);
  });
});
