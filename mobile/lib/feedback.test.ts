import { describe, expect, it } from 'vitest';
import { feedbackBody, feedbackMailto } from './feedback';

const ctx = { appVersion: '2.1.0', platform: 'ios', osVersion: '26.1' };

describe('feedbackBody', () => {
  it('leaves room to write, then names the build and the phone', () => {
    expect(feedbackBody(ctx)).toBe('\n\n---\nAscend 2.1.0\nios 26.1');
  });

  it('takes an Android API level as a number', () => {
    expect(feedbackBody({ ...ctx, platform: 'android', osVersion: 35 })).toContain('android 35');
  });
});

describe('feedbackMailto', () => {
  it('encodes the subject and body', () => {
    const url = feedbackMailto('help@example.test', ctx);
    expect(url.startsWith('mailto:help@example.test?subject=Ascend%20feedback&body=')).toBe(true);
    const body = decodeURIComponent(url.split('&body=')[1]);
    expect(body).toBe(feedbackBody(ctx));
  });
});
