import { test, expect } from "./fixtures";
import {
  createGroupAndOpen,
  createInviteLink,
  joinViaInvite,
  openGroup,
  pageAs,
  uniqueGroupName,
} from "./helpers";

test.describe("itemized split", () => {
  test("items become shares, the tip is split proportionally and items are restored on edit", async ({
    browser,
  }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("masa");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();

    await owner.getByLabel("Açıklama", { exact: true }).fill("Akşam yemeği");

    await owner.getByLabel("Tutar", { exact: true }).fill("330");
    await owner.getByLabel("Nasıl bölünecek?").selectOption("ITEMIZED");

    const itemRow = (n: number) =>
      owner.getByRole("listitem").filter({ has: owner.getByLabel(`Kalem ${n}`, { exact: true }) });

    await owner.getByLabel("Kalem 1", { exact: true }).fill("Pizza");
    await owner.getByLabel("Tutar 1", { exact: true }).fill("200");
    await itemRow(1).getByRole("checkbox", { name: "testuser1" }).check();
    await itemRow(1).getByRole("checkbox", { name: "testuser2" }).check();

    await owner.getByRole("button", { name: "Kalem ekle" }).click();
    await owner.getByLabel("Kalem 2", { exact: true }).fill("Tatlı");
    await owner.getByLabel("Tutar 2", { exact: true }).fill("100");
    await itemRow(2).getByRole("checkbox", { name: "testuser2" }).check();

    await expect(owner.getByText("Kalem toplamı")).toBeVisible();
    await expect(owner.getByText("Bahşiş / servis")).toBeVisible();

    const preview = owner.locator('[data-slot="split-preview"]');
    await expect(preview.locator("li").filter({ hasText: "testuser1" })).toContainText(
      "110,00",
    );
    await expect(preview.locator("li").filter({ hasText: "testuser2" })).toContainText(
      "220,00",
    );

    await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();
    await owner.waitForURL(/\/groups\/[0-9a-f-]+/);

    await expect(owner.getByText("Akşam yemeği")).toBeVisible();

    await openGroup(member, groupName);
    await expect(member.getByText("Bu tutarı borçlusun")).toBeVisible();

    await expect(
      member.getByRole("paragraph").filter({ hasText: "−220,00 ₺" }),
    ).toBeVisible();

    await expect(member.getByText(/senin payın 220,00/)).toBeVisible();

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Düzenle" }).first().click();
    await owner.waitForURL(/\/edit$/);

    await expect(owner.getByLabel("Kalem 1", { exact: true })).toHaveValue("Pizza");

    await expect(owner.getByLabel("Tutar 1", { exact: true })).toHaveValue("200");
    await expect(owner.getByLabel("Kalem 2", { exact: true })).toHaveValue("Tatlı");

    const editedSecond = owner
      .getByRole("listitem")
      .filter({ has: owner.getByLabel("Kalem 2", { exact: true }) });
    await expect(editedSecond.getByRole("checkbox", { name: "testuser2" })).toBeChecked();
    await expect(editedSecond.getByRole("checkbox", { name: "testuser1" })).not.toBeChecked();
  });

  test("the total follows the items until it is typed manually", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    await createGroupAndOpen(owner, uniqueGroupName("takip"));
    await owner.getByRole("link", { name: "Harcama ekle" }).click();

    const amount = owner.getByLabel("Tutar", { exact: true });
    await owner.getByLabel("Nasıl bölünecek?").selectOption("ITEMIZED");

    await owner.getByLabel("Tutar 1", { exact: true }).fill("100");
    await expect(amount).toHaveValue("100");

    await owner.getByRole("button", { name: "Kalem ekle" }).click();
    await expect(amount).toHaveValue("100");
    await owner.getByLabel("Tutar 2", { exact: true }).fill("200");
    await expect(amount).toHaveValue("300");

    await amount.fill("330");
    await owner.getByLabel("Tutar 2", { exact: true }).fill("210");
    await expect(amount).toHaveValue("330");
    await expect(owner.getByText("Bahşiş / servis")).toBeVisible();

    await amount.fill("");
    await amount.blur();
    await expect(amount).toHaveValue("310");
  });
});
