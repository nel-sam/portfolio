const { defineConfig, devices } = require("@playwright/test");

const PORT = 4173;
const isCI = Boolean(process.env.CI);

module.exports = defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 800 } },
    },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  // The site is static, so any file server will do. The tests fake the contact API.
  webServer: {
    command: `python3 -m http.server ${PORT} --bind 127.0.0.1 --directory ..`,
    url: `http://127.0.0.1:${PORT}/index.html`,
    reuseExistingServer: !isCI,
    stdout: "ignore",
    stderr: "ignore",
  },
});
