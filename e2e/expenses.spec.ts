import { readFileSync } from "node:fs";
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

test.describe("expenses", () => {
  test("an equally split expense shows up in the list and the balance", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("harcama"));

    await addEqualExpense(page, { description: "Market alisverisi", amount: "120,50" });

    await expect(page.getByText("Market alisverisi")).toBeVisible();
    await expect(page.getByText("120,50 ₺").first()).toBeVisible();

    await expect(page.getByText("Ödeştin")).toBeVisible();
  });

  test("the split preview is shown before saving", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("onizleme"));

    await page.getByRole("link", { name: "Harcama ekle" }).click();
    await page.getByLabel("Açıklama").fill("Onizleme testi");
    await page.getByLabel("Tutar").fill("100");

    await expect(page.getByText("Bölüşüm önizlemesi")).toBeVisible();
    await expect(page.getByText("100,00 ₺").first()).toBeVisible();
  });

  test("an invalid amount shows a warning", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("gecersiz-tutar"));

    await page.getByRole("link", { name: "Harcama ekle" }).click();
    await page.getByLabel("Açıklama").fill("Bozuk tutar");
    await page.getByLabel("Tutar").fill("abc");

    await expect(page.getByText("Tutarı anlayamadım")).toBeVisible();
  });

  test("an EXACT split shows an error when shares do not add up", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("exact-hata"));

    await page.getByRole("link", { name: "Harcama ekle" }).click();
    await page.getByLabel("Açıklama").fill("Eksik pay");
    await page.getByLabel("Tutar").fill("150");
    await page.getByLabel("Nasıl bölünecek?").selectOption("EXACT");

    await page.locator('input[aria-label$="tutarı"]').first().fill("100");

    await expect(page.getByText(/toplamı .* eşit değil/)).toBeVisible();
  });

  test("deleting an expense closes the confirmation and removes it from the list", async ({
    browser,
  }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("silme"));

    await addEqualExpense(page, { description: "Silinecek harcama", amount: "80" });
    await expect(page.getByText("Silinecek harcama")).toBeVisible();

    await page.getByRole("button", { name: "Sil", exact: true }).click();

    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Sil", exact: true }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText("Silinecek harcama")).toBeHidden();
  });

  test("an edited expense shows its new amount", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("duzenleme"));

    await addEqualExpense(page, { description: "Duzenlenecek", amount: "50" });

    await page.getByRole("link", { name: "Düzenle" }).click();
    await page.getByLabel("Tutar").fill("75");
    await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();

    await expect(page.getByText("75,00 ₺").first()).toBeVisible();
  });

  test("percentages are preserved when a percentage split is edited", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("yuzde-duzenleme");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();
    await owner.getByLabel("Açıklama").fill("Yuzdeli harcama");
    await owner.getByLabel("Tutar").fill("100");
    await owner.getByLabel("Nasıl bölünecek?").selectOption("PERCENTAGE");

    const percentageInputs = owner.locator('input[aria-label$="yüzdesi"]');
    await percentageInputs.nth(0).fill("30");
    await percentageInputs.nth(1).fill("70");
    await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();

    await expect(owner.getByText("Yuzdeli harcama")).toBeVisible();

    await owner.getByRole("link", { name: "Düzenle" }).first().click();

    await expect(owner.locator('input[aria-label$="yüzdesi"]').nth(0)).toHaveValue("30");
    await expect(owner.locator('input[aria-label$="yüzdesi"]').nth(1)).toHaveValue("70");

    await owner.getByLabel("Açıklama").fill("Yuzdeli harcama (aciklama degisti)");
    await owner.getByRole("button", { name: "Değişiklikleri kaydet" }).click();

    await expect(owner.getByText("Yuzdeli harcama (aciklama degisti)")).toBeVisible();

    await owner.getByRole("link", { name: "Düzenle" }).first().click();
    await expect(owner.locator('input[aria-label$="yüzdesi"]').nth(0)).toHaveValue("30");
    await expect(owner.locator('input[aria-label$="yüzdesi"]').nth(1)).toHaveValue("70");
  });

  test("the summary and month headings show correct totals without horizontal overflow", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("ozet"));

    async function addExpense(input: {
      description: string;
      amount: string;
      date: string;
      category: string;
    }) {
      await page.getByRole("link", { name: "Harcama ekle" }).click();
      await page.getByLabel("Açıklama").fill(input.description);
      await page.getByLabel("Tutar").fill(input.amount);
      await page.getByLabel("Kategori").selectOption({ label: input.category });
      await page.getByLabel("Tarih").fill(input.date);
      await page.getByRole("button", { name: "Harcamayı kaydet" }).click();
      await expect(page.getByText(input.description)).toBeVisible();
    }

    await addExpense({
      description: "Villa kirasi",
      amount: "3000",
      date: "2026-08-10",
      category: "Konaklama",
    });
    await addExpense({
      description: "Aksam yemegi",
      amount: "1000",
      date: "2026-07-15",
      category: "Yemek",
    });

    await expect(page.getByText("4.000,00 ₺").first()).toBeVisible();
    await expect(page.getByText("3.000,00 ₺ · %75")).toBeVisible();
    await expect(page.getByText("1.000,00 ₺ · %25")).toBeVisible();

    await expect(page.locator(".cap", { hasText: "Ağustos 2026" })).toBeVisible();
    await expect(page.locator(".cap", { hasText: "Temmuz 2026" })).toBeVisible();

    const monthTotals = page
      .locator("div", { has: page.locator(".cap", { hasText: "1 harcama" }) })
      .filter({ hasText: "harcama" });
    await expect(monthTotals.filter({ hasText: "3.000,00 ₺" }).last()).toBeVisible();
    await expect(monthTotals.filter({ hasText: "1.000,00 ₺" }).last()).toBeVisible();

    await expect(page.locator(".cap", { hasText: "Ödediğin" })).toBeVisible();
    await expect(page.locator(".cap", { hasText: "Payın" })).toBeVisible();

    for (const width of [390, 768]) {
      await page.setViewportSize({ width, height: 800 });
      const overflows = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflows, `${width}px: page scrolls horizontally`).toBe(false);
    }
  });

  test("search and filters narrow the list", async ({ browser }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("filtre");

    await createGroupAndOpen(owner, groupName);
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);

    async function addExpense(input: {
      description: string;
      amount: string;
      category: string;

      unselectPayer?: boolean;
    }) {
      await owner.getByRole("link", { name: "Harcama ekle" }).click();
      await owner.getByLabel("Açıklama").fill(input.description);
      await owner.getByLabel("Tutar").fill(input.amount);
      await owner.getByLabel("Kategori").selectOption({ label: input.category });
      if (input.unselectPayer) {
        const payerName = await owner
          .getByLabel("Kim ödedi?")
          .locator("option:checked")
          .innerText();
        await owner.getByRole("checkbox", { name: payerName.trim() }).uncheck();
      }
      await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();
      await expect(owner.getByText(input.description)).toBeVisible();
    }

    await addExpense({ description: "Market alisverisi", amount: "100", category: "Alışveriş" });

    await addExpense({
      description: "Havaalani taksisi",
      amount: "200",
      category: "Ulaşım",
      unselectPayer: true,
    });

    const search = owner.getByLabel("Harcama ara");

    await search.fill("market");
    await expect(owner.getByText("Havaalani taksisi")).toBeHidden();
    await expect(owner.getByText("Market alisverisi")).toBeVisible();
    await expect(owner.getByText("1 sonuç · 100,00 ₺")).toBeVisible();

    await search.fill("");
    await owner.getByLabel("Kategori").selectOption({ label: "Ulaşım" });
    await expect(owner.getByText("Market alisverisi")).toBeHidden();
    await expect(owner.getByText("Havaalani taksisi")).toBeVisible();
    await expect(owner.getByText("1 sonuç · 200,00 ₺")).toBeVisible();

    await owner.getByLabel("Kategori").selectOption({ label: "Tüm kategoriler" });
    await owner.getByLabel("Yalnızca beni ilgilendirenler").check();
    await expect(owner.getByText("Havaalani taksisi")).toBeHidden();
    await expect(owner.getByText("Market alisverisi")).toBeVisible();

    await owner.getByLabel("Yalnızca beni ilgilendirenler").uncheck();
    await expect(owner.getByText("Havaalani taksisi")).toBeVisible();

    const monthTotal = owner
      .locator("div", { has: owner.locator(".cap", { hasText: "2 harcama" }) })
      .last();
    await expect(monthTotal).toContainText("300,00 ₺");
  });

  test("search handles Turkish dotted and dotless i", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("katlama"));

    async function addExpense(description: string, amount: string) {
      await page.getByRole("link", { name: "Harcama ekle" }).click();
      await page.getByLabel("Açıklama").fill(description);
      await page.getByLabel("Tutar").fill(amount);
      await page.getByRole("button", { name: "Harcamayı kaydet" }).click();
      await expect(page.getByText(description)).toBeVisible();
    }

    await addExpense("Isik faturasi", "100");
    await addExpense("Çay ocagi", "50");

    const search = page.getByLabel("Harcama ara");

    await search.fill("ışık");
    await expect(page.getByText("Isik faturasi")).toBeVisible();
    await expect(page.getByText("Çay ocagi")).toBeHidden();

    await search.fill("ISIK");
    await expect(page.getByText("Isik faturasi")).toBeVisible();

    await search.fill("cay");
    await expect(page.getByText("Çay ocagi")).toBeVisible();
    await expect(page.getByText("Isik faturasi")).toBeHidden();
  });

  test("a deleted expense can be shown and restored", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("geri-al"));

    await page.getByRole("link", { name: "Harcama ekle" }).click();
    await page.getByLabel("Açıklama").fill("Geri alinacak harcama");
    await page.getByLabel("Tutar").fill("300");
    await page.getByRole("button", { name: "Harcamayı kaydet" }).click();
    await expect(page.getByText("Geri alinacak harcama")).toBeVisible();

    await page.getByRole("button", { name: "Sil", exact: true }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Sil", exact: true }).click();

    await expect(page.getByText("Geri alinacak harcama")).toBeHidden();

    await page.getByLabel("Silinenleri de göster").check();
    await expect(page.getByText("Geri alinacak harcama")).toBeVisible();

    await expect(page.getByText("silindi", { exact: false }).first()).toBeVisible();

    await page.getByRole("button", { name: "Geri al" }).click();
    await expect(page.getByText("Harcama geri alındı")).toBeVisible();

    await page.getByLabel("Silinenleri de göster").uncheck();
    await expect(page.getByText("Geri alinacak harcama")).toBeVisible();
  });

  test("CSV export is Excel-friendly and respects the active filter", async ({
    browser,
  }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("csv"));

    async function addExpense(description: string, amount: string) {
      await page.getByRole("link", { name: "Harcama ekle" }).click();
      await page.getByLabel("Açıklama").fill(description);
      await page.getByLabel("Tutar").fill(amount);
      await page.getByRole("button", { name: "Harcamayı kaydet" }).click();
      await expect(page.getByText(description)).toBeVisible();
    }

    await addExpense("Market; alisveris", "120,50");
    await addExpense("Taksi", "200");

    async function downloadCsv() {
      const downloadPromise = page.waitForEvent("download");
      await page.getByRole("link", { name: "Dışa aktar" }).click();
      const download = await downloadPromise;
      const path = await download.path();
      return { text: readFileSync(path, "utf8"), name: download.suggestedFilename() };
    }

    const all = await downloadCsv();

    expect(all.text.startsWith("\uFEFF")).toBe(true);
    expect(all.name).toMatch(/\.csv$/);

    const lines = all.text.replace("\uFEFF", "").split("\r\n");
    expect(lines[0]).toBe("Tarih;Açıklama;Kategori;Ödeyen;Tutar (TRY);Payın (TRY)");

    expect(all.text).toContain('"Market; alisveris"');

    expect(all.text).toContain(";120,50;120,50");
    expect(all.text).toContain(";200;200");
    expect(lines).toHaveLength(3);

    await page.getByLabel("Harcama ara").fill("taksi");
    await expect(page.getByText("1 sonuç · 200,00 ₺")).toBeVisible();

    const filtered = await downloadCsv();
    const filteredLines = filtered.text.replace("\uFEFF", "").split("\r\n");

    expect(filteredLines).toHaveLength(2);
    expect(filtered.text).toContain("Taksi");
    expect(filtered.text).not.toContain("Market");
  });

  test("inline entry adds an expense without leaving the page", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("satirici"));

    await expect(page.getByText("Eşit bölünür")).toBeHidden();

    await page.getByLabel("Ne aldın?").fill("Satir ici market");
    await page.getByLabel("Ne kadar?").fill("480,50");

    await expect(page.getByText("Eşit bölünür · sen ödedin · bugün")).toBeVisible();

    await page.getByRole("button", { name: "Ekle" }).click();

    await expect(page.getByText("Satir ici market")).toBeVisible();
    await expect(page.getByText("480,50 ₺").first()).toBeVisible();

    await expect(page.getByLabel("Ne aldın?")).toHaveValue("");
    await expect(page.getByText("Eşit bölünür")).toBeHidden();
  });

  test("inline entry shows the new row when the month is already open", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("satirici-ay"));

    const thisMonth = new Date().toISOString().slice(0, 7);
    await page.goto(`${page.url().split("?")[0]}?month=${thisMonth}`);

    await page.getByLabel("Ne aldın?").fill("Ayni ay satiri");
    await page.getByLabel("Ne kadar?").fill("75,00");
    await page.getByRole("button", { name: "Ekle" }).click();

    await expect(page.getByText("Ayni ay satiri")).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`month=${thisMonth}$`));
  });

  test("inline entry rejects an invalid amount and keeps the input", async ({ browser }) => {
    const page = await pageAs(browser, "owner");
    await createGroupAndOpen(page, uniqueGroupName("satirici-hata"));

    await page.getByLabel("Ne aldın?").fill("Bozuk tutar");
    await page.getByLabel("Ne kadar?").fill("abc");
    await page.getByRole("button", { name: "Ekle" }).click();

    await expect(page.getByText("Tutarı anlayamadım")).toBeVisible();

    await expect(page.getByLabel("Ne aldın?")).toHaveValue("Bozuk tutar");
    await expect(page.getByLabel("Ne kadar?")).toHaveValue("abc");
  });

  test("a two-payer expense is balanced correctly and a legacy API request cannot overwrite it", async ({
    browser,
  }) => {
    const owner = await pageAs(browser, "owner");
    const member = await pageAs(browser, "member");
    const groupName = uniqueGroupName("iki-odeyen");

    await createGroupAndOpen(owner, groupName);
    const groupId = new URL(owner.url()).pathname.split("/")[2];
    const inviteLink = await createInviteLink(owner, groupName);
    await joinViaInvite(member, inviteLink, groupName);

    await openGroup(owner, groupName);
    await owner.getByRole("link", { name: "Harcama ekle" }).click();
    await owner.getByLabel("Açıklama").fill("Iki odeyenli yemek");
    await owner.getByLabel("Tutar").fill("100");

    const repeat = owner.getByRole("checkbox", { name: "Bunu tekrarla" });
    await expect(repeat).toBeVisible();

    await owner.getByRole("button", { name: "Başka ödeyen ekle" }).click();
    await owner.getByLabel("testuser2 ödediği tutar").fill("70");

    await expect(owner.locator('[data-slot="payer-rest"]')).toHaveText("30,00 ₺");

    await expect(repeat).toBeHidden();

    await owner.getByRole("button", { name: "Harcamayı kaydet" }).click();
    await expect(owner.getByText("Iki odeyenli yemek")).toBeVisible();

    await expect(owner.getByText("Bu tutarı borçlusun")).toBeVisible();
    await expect(owner.getByText("20,00 ₺").first()).toBeVisible();

    await expect(owner.getByText(/testuser2 ve testuser1 ödedi/)).toBeVisible();

    await openGroup(member, groupName);
    await expect(member.getByText("Bu tutar sana borçlu")).toBeVisible();

    await owner.getByRole("link", { name: "Düzenle" }).first().click();

    await expect(owner.getByLabel("testuser1 ödediği tutar")).toHaveValue("30");
    await expect(owner.locator('[data-slot="payer-rest"]')).toHaveText("70,00 ₺");

    const list = await owner.request.get(`/api/v1/groups/${groupId}/expenses`);
    const { expenses } = (await list.json()) as {
      expenses: {
        id: string;
        description: string;
        paidById: string;
        version: number;
        payers: { userId: string; amount: number }[];
        participants: { userId: string }[];
      }[];
    };
    const expense = expenses.find((item) => item.description === "Iki odeyenli yemek");
    expect(expense).toBeTruthy();
    expect(expense!.payers.map((payer) => payer.amount).sort((a, b) => a - b)).toEqual([
      3000, 7000,
    ]);

    const legacy = await owner.request.put(`/api/v1/groups/${groupId}/expenses/${expense!.id}`, {
      data: {
        splitType: "EQUAL",
        description: "Iki odeyenli yemek",
        amount: 10000,
        paidById: expense!.paidById,
        participantUserIds: expense!.participants.map((participant) => participant.userId),
        version: expense!.version,
      },
    });
    expect(legacy.status()).toBe(409);
    expect(await legacy.json()).toMatchObject({ ok: false, code: "expense.multiple_payers" });

    await openGroup(owner, groupName);
    await expect(owner.getByText("Bu tutarı borçlusun")).toBeVisible();
    await expect(owner.getByText("20,00 ₺").first()).toBeVisible();
  });
});
