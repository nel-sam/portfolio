const { test, expect } = require("@playwright/test");

// Every test fakes the API, so no email is ever sent.
async function fakeApi(page, status, body) {
  const requests = [];
  await page.route("**/api/contact", async (route) => {
    requests.push(route.request().postDataJSON());
    await route.fulfill({ status, json: body });
  });
  return requests;
}

async function fillForm(page) {
  await page.getByLabel("Name", { exact: true }).fill("Ada Lovelace");
  await page.getByLabel("Email", { exact: true }).fill("ada@example.com");
  await page.getByLabel("Message", { exact: true }).fill("Hello there");
}

const sendButton = (page) => page.getByRole("button", { name: "Send message" });

test("every service card preselects its service", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator(".service-card");
  await expect(cards).toHaveCount(4);

  for (const card of await cards.all()) {
    const service = await card.getByRole("heading").textContent();
    await card.click();
    await expect(page.getByLabel("What's it about?")).toHaveValue(service);
  }
});

test("sends the message, confirms it and clears the form", async ({ page }) => {
  const requests = await fakeApi(page, 202, { ok: true });
  await page.goto("/");
  await fillForm(page);
  await page.getByLabel("What's it about?").selectOption("Full-time role");
  await sendButton(page).click();

  await expect(page.locator(".contact-status")).toContainText("Thanks!");
  await expect(page.getByLabel("Message", { exact: true })).toHaveValue("");
  expect(requests).toEqual([
    {
      name: "Ada Lovelace",
      email: "ada@example.com",
      service: "Full-time role",
      message: "Hello there",
      website: "",
    },
  ]);
});

for (const { name, status, error } of [
  { name: "cooldown", status: 429, error: "Please wait 30 seconds and try again." },
  { name: "server error", status: 502, error: "Your message could not be sent." },
]) {
  test(`shows the ${name} message and keeps what was typed`, async ({ page }) => {
    await fakeApi(page, status, { error });
    await page.goto("/");
    await fillForm(page);
    await sendButton(page).click();

    await expect(page.locator(".contact-status")).toHaveText(error);
    await expect(page.getByLabel("Message", { exact: true })).toHaveValue("Hello there");
    await expect(sendButton(page)).toBeEnabled();
  });
}

test("points to direct email when the API can't be reached", async ({ page }) => {
  await page.route("**/api/contact", (route) => route.abort());
  await page.goto("/");
  await fillForm(page);
  await sendButton(page).click();
  await expect(page.locator(".contact-status")).toContainText("email me directly");
});

test("doesn't submit an incomplete form", async ({ page }) => {
  const requests = await fakeApi(page, 202, { ok: true });
  await page.goto("/");
  await sendButton(page).click();
  await expect(page.getByLabel("Name", { exact: true })).toBeFocused();
  expect(requests).toHaveLength(0);
});
