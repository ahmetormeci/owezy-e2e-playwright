import { test, expect } from "./fixtures";
import { addEqualExpense, createGroup, createGroupAndOpen, openGroup, pageAs, uniqueGroupName } from "./helpers";

test.describe("groups", () => {
  test("a created group appears in the list", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    const name = uniqueGroupName("olusturma");

    await createGroup(page, name);

    await page.reload();
    await expect(page.getByText(name)).toBeVisible();
  });

  test("a group cannot be created without a name", async ({ browser }) => {
    const page = await pageAs(browser, "owner");

    await page.goto("/groups");
    await page.getByRole("button", { name: "Yeni grup", exact: true }).click();
    await page.getByRole("button", { name: "Oluştur", exact: true }).click();

    await expect(page.getByText("Grup adı boş olamaz")).toBeVisible();
  });

  test("the dialog close button has a localized accessible name and closes the dialog", async ({ browser }) => {
    const page = await pageAs(browser, "owner");

    await page.goto("/groups");
    await page.getByRole("button", { name: "Yeni grup", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Grup adı")).toBeVisible();

    await dialog.getByRole("button", { name: "Pencereyi kapat", exact: true }).click();
    await expect(dialog).toBeHidden();
  });

  test("the owner can edit the group name and description", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    const name = uniqueGroupName("duzenleme");
    const updatedName = `${name} guncel`;

    await createGroup(page, name);
    await openGroup(page, name);

    await page.getByRole("button", { name: "Düzenle" }).click();
    await page.getByLabel("Grup adı").fill(updatedName);
    await page.getByLabel("Açıklama").fill("Test aciklamasi");
    await page.getByRole("button", { name: "Kaydet", exact: true }).click();

    await expect(page.getByRole("heading", { name: updatedName })).toBeVisible();
    await expect(page.getByText("Test aciklamasi")).toBeVisible();
  });

  test("the balance card and the receipt are aligned and equally wide", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    const name = uniqueGroupName("genislik");

    await createGroupAndOpen(page, name);
    await addEqualExpense(page, { description: "Market", amount: "1842,60" });

    const card = await page.locator("div.bg-balance-card").first().boundingBox();
    const paper = await page.locator("div.paper").first().boundingBox();

    expect(card).not.toBeNull();
    expect(paper).not.toBeNull();
    expect(Math.round(card!.x)).toBe(Math.round(paper!.x));
    expect(Math.round(card!.width)).toBe(Math.round(paper!.width));
  });
});
