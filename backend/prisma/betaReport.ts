/**
 * CLI for the read-only beta report (beta plan, Phase 2).
 *
 *   npx tsx prisma/betaReport.ts --env staging --since 2026-12-01
 *   npx tsx prisma/betaReport.ts --env production --since 2026-12-01 --users <id>,<id> --json
 *
 * --env must name the database DATABASE_URL points at; staging and production
 * are checked against BETA_REPORT_STAGING_HOST / BETA_REPORT_PRODUCTION_HOST,
 * and the run refuses when they do not match or are unset. Production runs
 * only with the founder's approval, each time.
 *
 * The logic and the definitions live in src/lib/betaReport.ts, which is tested
 * against a real database; this file is only arguments and output.
 *
 * Exit codes: 0 done, 1 failed, 2 bad arguments, 3 wrong or unnamed database.
 */

import { prisma } from '../src/lib/prisma';
import { betaReport, checkReportHost, formatReportTable, parseReportArgs } from '../src/lib/betaReport';

async function main(): Promise<number> {
  const args = parseReportArgs(process.argv.slice(2));
  if ('error' in args) {
    console.error(`beta report: ${args.error}`);
    console.error('usage: betaReport.ts --env local|staging|production --since YYYY-MM-DD [--users id,id] [--json]');
    return 2;
  }

  const host = checkReportHost(args.env, process.env.DATABASE_URL, {
    staging: process.env.BETA_REPORT_STAGING_HOST,
    production: process.env.BETA_REPORT_PRODUCTION_HOST,
  });
  if (!host.ok) {
    console.error(`beta report: ${host.error}`);
    return 3;
  }

  const rows = await betaReport({ since: args.since, userIds: args.userIds });

  if (args.json) {
    console.log(JSON.stringify({ env: args.env, since: args.since, generatedAt: new Date().toISOString(), rows }, null, 2));
    return 0;
  }

  console.log(`Beta report · ${args.env} (${host.host}) · accounts created since ${args.since} (UTC)`);
  console.log('Active = a completed focus session, on its local day. Returned = active on a later day than the first.');
  console.log('Plan met = sessions on a task, on a day that task had a work block. Approx = day inferred or from UTC.\n');
  if (rows.length === 0) {
    console.log('No testers yet: no non-seed accounts in that range.');
    return 0;
  }
  console.log(formatReportTable(rows));
  const activated = rows.filter((r) => r.activated).length;
  const returned = rows.filter((r) => r.returned).length;
  console.log(`\n${rows.length} testers · ${activated} activated · ${returned} returned`);
  return 0;
}

main()
  .then((code) => { process.exitCode = code; })
  .catch((err) => {
    console.error('beta report failed:', err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
