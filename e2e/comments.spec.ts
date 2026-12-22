import { test, expect } from "./fixtures";
import {
  addEqualExpense,
  createGroupAndOpen,
  createInviteLink,
  joinViaInvite,
  openGroup,
  pageAs,
  uniqueGroupName,
} from "./helpers";

test.describe("expense comments", () => {
  test("two users comment on an expense and only the author can delete a comment", async ({
    browser,
  }) => {
    test.slow();
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("yorum");

    await createGroupAndOpen(owner, groupName);
    await addEqualExpense(owner, { description: "Aksam yemegi", amount: "240" });

    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    const ownerPopup = owner.locator('[data-slot="dialog-content"]');

    await owner.getByRole("button", { name: "Yorum yaz" }).first().click();
    await expect(ownerPopup.getByText("Henüz yorum yok.")).toBeVisible();

    await owner
      .getByPlaceholder("Bu harcama hakkında bir not…")
      .fill("Bahşiş dahil değil, ayrı ekledim.");
    await owner.getByRole("button", { name: "Gönder" }).click();

    await expect(ownerPopup.getByRole("button", { name: "Sil" })).toBeVisible();
    await expect(owner.getByPlaceholder("Bu harcama hakkında bir not…")).toHaveValue("");

    await owner.keyboard.press("Escape");

    await expect(owner.getByRole("button", { name: "1 yorum" })).toBeVisible();

    await openGroup(member, groupName);
    const memberPopup = member.locator('[data-slot="dialog-content"]');

    await expect(member.getByRole("button", { name: "1 yorum" })).toBeVisible();
    await member.getByRole("button", { name: "1 yorum" }).click();
    await expect(memberPopup.getByText("Bahşiş dahil değil, ayrı ekledim.")).toBeVisible();

    await expect(memberPopup.getByRole("button", { name: "Sil" })).toHaveCount(0);

    await member.getByPlaceholder("Bu harcama hakkında bir not…").fill("Anladım, sağ ol.");
    await member.getByRole("button", { name: "Gönder" }).click();

    await expect(memberPopup.getByRole("button", { name: "Sil" })).toHaveCount(1);

    await openGroup(owner, groupName);
    await owner.getByRole("button", { name: "2 yorum" }).click();
    await expect(ownerPopup.getByText("Anladım, sağ ol.")).toBeVisible();
    await ownerPopup.getByRole("button", { name: "Sil" }).click();

    await expect(ownerPopup.getByText("Bahşiş dahil değil, ayrı ekledim.")).toHaveCount(0);
    await expect(ownerPopup.getByText("Anladım, sağ ol.")).toBeVisible();

    await owner.keyboard.press("Escape");
    await expect(owner.getByRole("button", { name: "1 yorum" })).toBeVisible();
  });
});
