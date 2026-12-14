const { test, expect } = require("@playwright/test");

const SECTIONS = [
  { link: "About Me", id: "aboutme" },
  { link: "My career", id: "career" },
  { link: "Recommendations", id: "recommendations" },
  { link: "Selected work", id: "work" },
  { link: "Services", id: "services" },
  { link: "Get in touch", id: "contact" },
];

const isPhone = (testInfo) => testInfo.project.name === "phone";

for (const { link, id } of SECTIONS) {
  test(`"${link}" lands on its section with one click`, async ({ page }, testInfo) => {
    // Delay images so that any layout shift they cause happens during the scroll.
    await page.route("**/images/**", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 150));
      await route.continue();
    });
    await page.goto("/");

    if (isPhone(testInfo)) await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("navigation", { name: "Main navigation" })
      .getByRole("link", { name: link })
      .click();

    // The section should come to rest just below the sticky header.
    const distanceFromHeader = () =>
      page.evaluate((sectionId) => {
        const header = document.querySelector(".site-header").getBoundingClientRect();
        const section = document.getElementById(sectionId).getBoundingClientRect();
        return Math.abs(section.top - header.bottom);
      }, id);
    await expect.poll(distanceFromHeader).toBeLessThan(30);
  });
}

test("phone menu opens, and closes on Escape or a link tap", async ({ page }, testInfo) => {
  test.skip(!isPhone(testInfo), "The menu button only exists on small screens.");
  await page.goto("/");

  const nav = page.locator("#site-nav");
  const openButton = page.getByRole("button", { name: "Open menu" });
  const closeButton = page.getByRole("button", { name: "Close menu" });
  await expect(nav).toBeHidden();

  await openButton.click();
  await expect(nav).toBeVisible();
  await expect(closeButton).toHaveAttribute("aria-expanded", "true");

  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(openButton).toBeFocused();

  await openButton.click();
  await nav.getByRole("link", { name: "Services" }).click();
  await expect(nav).toBeHidden();
});

test("the page never scrolls sideways", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});
