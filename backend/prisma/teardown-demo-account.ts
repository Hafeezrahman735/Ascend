/**
 * Removes everything prisma/seed-demo-account.ts created: the main account
 * (matched by its login email and name together), every account on
 * @ascend.invalid, all they own, and any reactions they left on real posts.
 *
 * Run:  npm run teardown:demo-account
 * Env:  DEMO_ACCOUNT_EMAIL  the main account's login email
 *       DEMO_SEED_HOST      the database host, required for any remote DB
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { teardownDemoAccount } from '../src/lib/demoAccount/seed';
import { checkDemoTarget } from '../src/lib/demoAccount/target';

async function main(): Promise<void> {
  const target = checkDemoTarget(process.env.DATABASE_URL, process.env.DEMO_SEED_HOST);
  if (!target.ok) throw new Error(target.reason);

  const email = process.env.DEMO_ACCOUNT_EMAIL;
  if (!email) throw new Error('Set DEMO_ACCOUNT_EMAIL to the demo account\'s login email — see backend/README.md.');

  const prisma = new PrismaClient();
  try {
    const removed = await teardownDemoAccount(prisma, email);
    console.log(removed.length === 0
      ? `No demo accounts on ${target.host}. Nothing to remove.`
      : `Removed ${removed.length} demo accounts from ${target.host}: ${removed.join(', ')}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`\nDemo teardown failed: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
});
