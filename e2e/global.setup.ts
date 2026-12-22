import { test as setup, expect, request, type APIRequestContext } from "@playwright/test";
import { clearRateLimits, resetE2EDatabase } from "./db-cleanup";
import { E2E_USERS, type E2EUser } from "./users";

const BASE_URL = "http://localhost:3100";

setup("reset data left by previous runs", async () => {
  await resetE2EDatabase();
});

setup("create test users and save their sessions", async ({ browser }) => {
  for (const user of E2E_USERS) {
    await createUser(user);

    await clearRateLimits();

    const context = await browser.newContext();
    const page = await context.newPage();

    // Sign in through the real form, so setup also proves that sign-in works.
    await page.goto("/sign-in");
    await page.getByRole("button", { name: "Parolayla gir" }).click();
    await page.getByLabel("E-posta").fill(user.email);
    await page.getByLabel("Parola").fill(user.password);
    await page.getByRole("button", { name: "Giriş yap", exact: true }).click();

    await expect(page.getByRole("heading", { name: "Gruplarım" })).toBeVisible();

    await context.storageState({ path: user.storageStatePath });
    await context.close();
  }
});

async function createUser(user: E2EUser) {
  const api: APIRequestContext = await request.newContext({ baseURL: BASE_URL });
  try {
    const response = await api.post("/api/auth/sign-up/email", {
      data: { name: user.displayName, email: user.email, password: user.password },
    });
    if (!response.ok()) {
      throw new Error(`${user.email} could not be created: ${response.status()} ${await response.text()}`);
    }
  } finally {
    await api.dispose();
  }
}
