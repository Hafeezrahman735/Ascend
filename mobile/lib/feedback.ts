/**
 * The "Send feedback" mail (beta plan, Phase 1).
 *
 * A prefilled mail rather than an in-app form: testers already have Mail, the
 * reply lands in the support inbox, and nothing new is stored or sent by the
 * app. The body carries the version and platform so a report says which build
 * it is about without the tester having to look it up.
 *
 * Pure, so it is unit-tested without react-native.
 */

import { BRAND } from '../constants/brand';

export const FEEDBACK_SUBJECT = `${BRAND.name} feedback`;

export interface FeedbackContext {
  appVersion: string;
  /** 'ios' | 'android' | … as Platform.OS reports it. */
  platform: string;
  /** Platform.Version: a string on iOS, an API level number on Android. */
  osVersion: string | number;
}

export function feedbackBody(ctx: FeedbackContext): string {
  return [
    '',
    '',
    '---',
    `${BRAND.name} ${ctx.appVersion}`,
    `${ctx.platform} ${ctx.osVersion}`,
  ].join('\n');
}

/** A mailto: link with the subject and body encoded. */
export function feedbackMailto(to: string, ctx: FeedbackContext): string {
  const subject = encodeURIComponent(FEEDBACK_SUBJECT);
  const body = encodeURIComponent(feedbackBody(ctx));
  return `mailto:${to}?subject=${subject}&body=${body}`;
}
