import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// Only the outbound send is replaced; the route, the database and the token
// rows are real. passwordReset.integration.test.ts covers the route with the
// real (unconfigured) mailer; this file pins what the email itself says.
const sendEmail = vi.hoisted(() => vi.fn().mockResolvedValue(true));
vi.mock('../../lib/email', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/email')>()),
  sendEmail,
}));

import app from '../../index';
import { createUser } from '../../test/factories';
import { prisma } from '../../lib/prisma';

beforeEach(() => sendEmail.mockClear());

describe('POST /auth/forgot-password — the email it sends', () => {
  it('names the product Azen and links to the reset screen', async () => {
    const user = await createUser();
    const res = await request(app).post('/auth/forgot-password').send({ email: user.email });
    expect(res.status).toBe(200);

    expect(sendEmail).toHaveBeenCalledTimes(1);
    const mail = sendEmail.mock.calls[0][0];
    expect(mail.to).toBe(user.email);
    expect(mail.subject).toBe('Reset your Azen password');
    expect(mail.subject).not.toMatch(/ascend/i);
    // The link keeps the ascend:// scheme until APP_DEEP_LINK_SCHEME is
    // switched, because builds already installed only understand that one.
    expect(mail.text).toMatch(/ascend:\/\/reset-password\?token=/);

    // And it is a real token: one hashed row exists for this user.
    expect(await prisma.passwordResetToken.count({ where: { userId: user.id } })).toBe(1);
  });

  it('sends nothing for an address with no account', async () => {
    const res = await request(app).post('/auth/forgot-password').send({ email: 'ghost@example.test' });
    expect(res.status).toBe(200);
    expect(sendEmail).not.toHaveBeenCalled();
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });
});
