const { test, expect } = require("@playwright/test");

const isPhone = (testInfo) => testInfo.project.name === "phone";

test("jobs open and close, and only the latest starts open on desktop", async ({ page }, testInfo) => {
  await page.goto("/");
  const jobs = page.locator(".job");
  await expect(jobs).toHaveCount(7);
  await expect(page.locator(".job[open]")).toHaveCount(isPhone(testInfo) ? 0 : 1);

  const dell = jobs.filter({ has: page.getByRole("heading", { name: "Dell Inc" }) });
  await expect(dell.locator(".job-highlights")).toBeHidden();
  await dell.locator("summary").click();
  await expect(dell.locator(".job-highlights")).toBeVisible();
  await dell.locator("summary").click();
  await expect(dell.locator(".job-highlights")).toBeHidden();
});

test("project demos play in place", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".project-card")).toHaveCount(11);

  const demos = page.getByRole("link", { name: "Watch the demo" });
  await expect(demos).toHaveCount(2);
  await demos.first().click();

  await expect(page.locator(".project-card video")).toBeVisible();
  await expect(page.locator(".project-card video")).toHaveAttribute("src", /ai-chatbot\.mp4$/);
  await expect(demos).toHaveCount(1);
  // A width of 0 means the browser can't show the picture, such as with an HEVC file.
  await expect.poll(() => page.locator("video").evaluate((v) => v.videoWidth)).toBeGreaterThan(0);
});

test("every image loads", async ({ page }) => {
  await page.goto("/");
  for (const image of await page.locator("img").all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((element) => element.naturalWidth)).toBeGreaterThan(0);
  }
});

// The name is sized from its container, so check that it never spills out.
for (const width of [320, 390, 720, 721, 1080, 1081, 1440, 2560]) {
  test(`fits a ${width}px wide screen`, async ({ page }, testInfo) => {
    test.skip(isPhone(testInfo), "The width is set here, so one project is enough.");
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    const { overflow, spill } = await page.evaluate(() => {
      const name = document.querySelector("#hero-title");
      const range = document.createRange();
      range.selectNodeContents(name);
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        spill: range.getBoundingClientRect().right - name.getBoundingClientRect().right,
      };
    });
    expect(overflow).toBe(0);
    expect(spill).toBeLessThanOrEqual(1);
  });
}
