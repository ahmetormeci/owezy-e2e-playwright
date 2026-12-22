import { Client } from "pg";

// Refuses to run unless a dedicated E2E database is configured. Truncating the
// development database by mistake would be the most expensive bug in this suite.
function e2eConnectionString(): string {
  const connectionString = process.env.E2E_DATABASE_URL;
  if (!connectionString) {
    throw new Error("E2E_DATABASE_URL is not set.");
  }
  if (connectionString === process.env.DATABASE_URL) {
    throw new Error("E2E_DATABASE_URL and DATABASE_URL must not be the same database.");
  }
  return connectionString;
}

async function execute(sql: string) {
  const client = new Client({ connectionString: e2eConnectionString() });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

// Runs before the suite, not after it, so a failed run leaves its data behind
// for debugging.
export async function resetE2EDatabase() {
  await execute(
    `TRUNCATE TABLE
       "ExpenseEdit", "ExpenseParticipant", "Expense", "Settlement",
       "Notification", "GroupInvite", "GroupMember", "Group",
       "Session", "Account", "Verification",
       "RateLimit", "ApiRateLimit", "User"
     CASCADE`,
  );
}

// Creating the test users must not use up the rate-limit budget of the tests.
export async function clearRateLimits() {
  await execute(`DELETE FROM "RateLimit"`);
}
