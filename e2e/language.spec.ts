import { test, expect } from "./fixtures";
import { userByKey } from "./users";

test.describe("language switching", () => {
  test("the language changes on the landing page and survives a reload", async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    await page.goto("/");

    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByRole("link", { name: "Giriş yap" })).toBeVisible();

    await expect(page.getByText("360,00 ₺")).toBeVisible();

    await page.getByRole("button", { name: "İngilizceye geç" }).click();

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

    await expect(page.getByText("₺360.00")).toBeVisible();

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "Sign in" })).toBeVisible();

    await page.getByRole("button", { name: "Switch to Turkish" }).click();

    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByRole("link", { name: "Giriş yap" })).toBeVisible();

    await context.close();
  });

  test("a signed-out visitor can switch language without an account request", async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();

    const accountWrites: string[] = [];
    context.on("request", (request) => {
      if (request.method() === "PATCH" && new URL(request.url()).pathname === "/api/v1/me") {
        accountWrites.push(request.url());
      }
    });

    await page.goto("/");
    await page.getByRole("button", { name: "İngilizceye geç" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.goto("/sign-in");
    await page.getByRole("button", { name: "Switch to Turkish" }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");

    expect(accountWrites).toEqual([]);

    await context.close();
  });

  test("an invalid language cookie does not break the page", async ({ browser }) => {
    const context = await browser.newContext();
    await context.addCookies([
      { name: "locale", value: "zz-ZZ", url: "http://localhost:3100" },
    ]);
    const page = await context.newPage();

    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");
    await expect(page.getByRole("link", { name: "Giriş yap" })).toBeVisible();

    await context.close();
  });

  test("the language preference is saved to the account and used when the cookie is gone", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: userByKey("outsider").storageStatePath,
    });
    const page = await context.newPage();

    await page.goto("/groups");
    await expect(page.getByRole("heading", { name: "Gruplarım" })).toBeVisible();

    await page.getByRole("button", { name: "İngilizceye geç" }).click();
    await expect
      .poll(async () => {
        const response = await context.request.get("/api/v1/me");
        return (await response.json()).user.locale;
      })
      .toBe("en");

    await expect(page.getByRole("heading", { name: "My groups" })).toBeVisible();

    await context.clearCookies({ name: "locale" });
    await page.reload();

    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("heading", { name: "My groups" })).toBeVisible();

    await page.getByRole("button", { name: "Switch to Turkish" }).click();
    await expect
      .poll(async () => {
        const response = await context.request.get("/api/v1/me");
        return (await response.json()).user.locale;
      })
      .toBe("tr");
    await expect(page.getByRole("heading", { name: "Gruplarım" })).toBeVisible();

    await context.close();
  });

  test("a signed-in user's language change on a public page is saved to the account", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      storageState: userByKey("outsider").storageStatePath,
    });
    const page = await context.newPage();

    await page.goto("/privacy");

    await page.getByRole("button", { name: "İngilizceye geç" }).click();
    await expect
      .poll(async () => {
        const response = await context.request.get("/api/v1/me");
        return (await response.json()).user.locale;
      })
      .toBe("en");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");

    await page.getByRole("button", { name: "Switch to Turkish" }).click();
    await expect
      .poll(async () => {
        const response = await context.request.get("/api/v1/me");
        return (await response.json()).user.locale;
      })
      .toBe("tr");
    await expect(page.locator("html")).toHaveAttribute("lang", "tr");

    await context.close();
  });
});
