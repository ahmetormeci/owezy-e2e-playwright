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

test.describe("notifications", () => {
  test("an expense participant receives a notification", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("bildirim");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await addEqualExpense(owner, { description: "Bildirim testi", amount: "100" });

    await member.goto("/groups");
    await member.getByRole("button", { name: /Bildirimler/ }).click();

    const popover = member.locator('[data-slot="popover-content"]');
    const item = popover.locator("li", { hasText: "Bildirim testi" });

    await expect(item.getByText(/yeni bir harcama ekledi/)).toBeVisible();
    await expect(item.getByText(groupName)).toBeVisible();
    await expect(item.getByText("az önce")).toBeVisible();
  });

  test("users are not notified about their own actions", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const groupName = uniqueGroupName("kendi-islemi");

    await createGroupAndOpen(owner, groupName);
    await addEqualExpense(owner, { description: "Kendi harcamam", amount: "40" });

    await owner.goto("/groups");
    await owner.getByRole("button", { name: /Bildirimler/ }).click();

    await expect(owner.getByText("Kendi harcamam")).toHaveCount(0);
  });

  test("opening the bell marks notifications as read", async ({
    browser,
  }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("okundu");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await addEqualExpense(owner, { description: "Okundu testi", amount: "60" });

    await member.goto("/groups");

    await member.getByRole("button", { name: /Bildirimler \(\d+ okunmamış\)/ }).click();

    await expect(member.getByText("Okundu testi")).toBeVisible();
    await expect(
      member.getByRole("button", { name: "Bildirimler", exact: true }),
    ).toBeVisible();

    await member.reload();
    await expect(
      member.getByRole("button", { name: "Bildirimler", exact: true }),
    ).toBeVisible();
  });
});
