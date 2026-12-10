import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3200",
    browserName: "chromium",
    headless: true,
    launchOptions: { executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] },
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1440, height: 1000 } } },
    { name: "mobile", grep: /responsive/, use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command:
      "NEXT_PUBLIC_REGISTRY_ADDRESS= NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK=0 npm run build && NEXT_PUBLIC_REGISTRY_ADDRESS= NEXT_PUBLIC_REGISTRY_DEPLOYMENT_BLOCK=0 npm run start -- --hostname 127.0.0.1 --port 3200",
    url: "http://127.0.0.1:3200",
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
