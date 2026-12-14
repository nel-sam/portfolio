const { test, expect } = require("@playwright/test");

test("each recommendation shows an excerpt and expands to the full text", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator("recommendation-card");
  await expect(cards).toHaveCount(6);

  for (const card of await cards.all()) {
    const preview = card.locator(".recommendation-preview");
    const fullText = card.locator(".recommendation-text");
    const toggle = card.getByRole("button");

    await expect(preview).toBeVisible();
    await expect(fullText).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveText("Read less");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(fullText).toBeVisible();
    await expect(preview).toBeHidden();

    await toggle.click();
    await expect(toggle).toHaveText("Read more");
    await expect(preview).toBeVisible();
    await expect(fullText).toBeHidden();
  }
});

test("the recommendations section links to LinkedIn", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.locator("#recommendations").getByRole("link", { name: "linkedin.com/in/nelsonsamayoa" }),
  ).toHaveAttribute("href", "https://linkedin.com/in/nelsonsamayoa");
});
