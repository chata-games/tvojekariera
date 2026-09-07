import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 180000,
  workers: 3,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:4178/tvojekariera/",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: "iphone",
      use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" },
    },
    {
      name: "android",
      use: { ...devices["Pixel 7"], defaultBrowserType: "chromium" },
    },
    {
      name: "tablet",
      use: { ...devices["iPad (gen 7)"], defaultBrowserType: "chromium" },
    },
    {
      name: "landscape",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 844, height: 390 },
        hasTouch: true,
      },
    },
    {
      name: "webkit",
      use: {
        ...devices["iPhone 13"],
        browserName: "webkit",
        launchOptions: process.env.TK_WEBKIT_EXEC
          ? { executablePath: process.env.TK_WEBKIT_EXEC }
          : {},
      },
    },
    {
      name: "firefox",
      use: {
        ...devices["Desktop Firefox"],
        viewport: { width: 1366, height: 900 },
      },
    },
  ],
  webServer: {
    command: "python3 -m http.server 4178 --bind 0.0.0.0 --directory ..",
    url: "http://localhost:4178/tvojekariera/",
    reuseExistingServer: true,
  },
});
