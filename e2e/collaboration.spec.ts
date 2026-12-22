import { test, expect } from "./fixtures";
import { userByKey } from "./users";
import {
  addEqualExpense,
  createGroupAndOpen,
  createInviteLink,
  joinViaInvite,
  openGroup,
  pageAs,
  uniqueGroupName,
} from "./helpers";

test.describe("multi-user flows", () => {
  test("a signed-out user signs in from an invite link and joins the group", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const groupName = uniqueGroupName("cikisli-davet");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);

    const context = await browser.newContext();
    const guest = await context.newPage();
    const outsider = userByKey("outsider");

    await guest.goto(inviteLink);
    await guest.getByRole("link", { name: "Giriş yap" }).click();

    await expect(guest).toHaveURL(/redirect_url=/);

    await guest.getByRole("button", { name: "Parolayla gir" }).click();
    await guest.getByLabel("E-posta").fill(outsider.email);
    await guest.getByLabel("Parola").fill(outsider.password);
    await guest.getByRole("button", { name: "Giriş yap", exact: true }).click();

    await expect(guest).toHaveURL(new RegExp(inviteLink.replace(/^https?:\/\/[^/]+/, "") + "$"));
    await guest.getByRole("button", { name: "Gruba katıl" }).click();

    await expect(guest).toHaveURL(/\/groups\/[0-9a-f-]{36}/);
    await expect(guest.getByRole("heading", { name: groupName })).toBeVisible();

    await context.close();
  });

  test("joining by invite link works and the debt appears in both balances", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("davet");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);

    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();
    await owner.getByLabel("Açıklama").fill("Ortak yemek");
    await owner.getByLabel("Tutar").fill("100");
    await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();

    await expect(owner.getByText("Bu tutar sana borçlu")).toBeVisible();
    await expect(owner.getByText("50,00 ₺").first()).toBeVisible();

    await openGroup(member, groupName);
    await expect(member.getByText("Bu tutarı borçlusun")).toBeVisible();
  });

  test("recording a payment settles both balances", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("odeme");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();
    await owner.getByLabel("Açıklama").fill("Tasi tasi");
    await owner.getByLabel("Tutar").fill("100");
    await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();
    await expect(owner.getByText("Bu tutar sana borçlu")).toBeVisible();

    await openGroup(member, groupName);
    await member.getByRole("button", { name: "Ödeme kaydet" }).click();
    await member.getByLabel("İşlem yönü").selectOption("outgoing");
    await member.getByText(/Önerilen tutarı kullan/).click();
    await member.getByRole("button", { name: "Kaydet", exact: true }).click();

    await expect(member.getByText("Ödeştin")).toBeVisible();

    await openGroup(owner, groupName);
    await expect(owner.getByText("Ödeştin")).toBeVisible();
  });

  test("the leftover cent is distributed in a three-way split", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const outsider = await pageAs(browser, "outsider");
    const groupName = uniqueGroupName("uc-kisi");

    await createGroupAndOpen(owner, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Üyeleri yönet" }).click();
    await owner.getByLabel("Kaç kişi kullanabilsin?").selectOption("5");
    await owner.getByRole("button", { name: "Davet linki oluştur" }).click();
    const inviteLink = await owner.locator("input[readonly]").inputValue();

    await joinViaInvite(member, inviteLink, groupName);
    await joinViaInvite(outsider, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();
    await owner.getByLabel("Açıklama").fill("Uce bolunen");
    await owner.getByLabel("Tutar").fill("100");

    await expect(owner.getByText("33,34 ₺")).toBeVisible();
    await expect(owner.getByText("33,33 ₺").first()).toBeVisible();
  });

  test("a member sees no edit or delete controls on someone else's expense", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("yetki");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();
    await owner.getByLabel("Açıklama").fill("Owner harcamasi");
    await owner.getByLabel("Tutar").fill("60");
    await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();
    await expect(owner.getByText("Owner harcamasi")).toBeVisible();

    await openGroup(member, groupName);
    await expect(member.getByText("Owner harcamasi")).toBeVisible();
    await expect(member.getByRole("link", { name: "Düzenle" })).toHaveCount(0);
    await expect(member.getByRole("button", { name: "Sil", exact: true })).toHaveCount(0);
  });

  test("a non-member cannot see a group page", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const outsider = await pageAs(browser, "outsider");
    const groupName = uniqueGroupName("erisim");

    await createGroupAndOpen(owner, groupName);
    const groupUrl = owner.url();

    await outsider.goto(groupUrl);

    await expect(outsider.getByRole("heading", { name: groupName })).toHaveCount(0);
  });

  test("a regular member does not see the group edit button", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("owner-yetki");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(member, groupName);
    await expect(member.getByRole("button", { name: "Düzenle" })).toHaveCount(0);
  });

  test("a revoked invite link cannot be used", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const outsider = await pageAs(browser, "outsider");
    const groupName = uniqueGroupName("iptal");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);

    await owner.getByRole("button", { name: "İptal et" }).click();
    await expect(owner.getByText("Aktif bir davet linki yok")).toBeVisible();

    await outsider.goto(inviteLink);

    await expect(outsider.getByRole("heading", { name: "Davet kullanılamıyor" })).toBeVisible();
    await expect(outsider.getByText("Bu davet iptal edilmiş")).toBeVisible();
  });

  test("editing the same expense on two devices reports the conflict", async ({
    browser,
  }) => {
    const laptop = await pageAs(browser, "owner");
    const phone = await pageAs(browser, "owner");
    const groupName = uniqueGroupName("cakisma");

    await createGroupAndOpen(laptop, groupName);
    await addEqualExpense(laptop, { description: "Kira", amount: "100" });

    await laptop.getByRole("link", { name: "Düzenle" }).click();
    await openGroup(phone, groupName);
    await phone.getByRole("link", { name: "Düzenle" }).click();

    await laptop.getByLabel("Tutar").fill("500");
    await laptop.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await expect(laptop.getByText("500,00 ₺").first()).toBeVisible();

    await phone.getByLabel("Açıklama").fill("Kira (Agustos)");
    await phone.getByRole("button", { name: "Değişiklikleri kaydet" }).click();

    await expect(phone.getByText("Bu harcama sen düzenlerken değişti")).toBeVisible();

    await expect(phone.getByText("Tutar: 100,00 ₺ → 500,00 ₺")).toBeVisible();

    await expect(phone.getByLabel("Açıklama")).toHaveValue("Kira (Agustos)");

    await phone.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
    await expect(phone.getByText("Kira (Agustos)")).toBeVisible();

    await expect(phone.getByText("100,00 ₺").first()).toBeVisible();
  });
});
