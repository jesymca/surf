import { defineConfig, devices } from "@playwright/test";

const puerto = Number(process.env.PLAYWRIGHT_PORT ?? 3100);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${puerto}`;
const usarServidorPropio = Boolean(process.env.PLAYWRIGHT_BASE_URL);

/** Configuración E2E de Chromium para validar navegación y accesibilidad responsive. */
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: usarServidorPropio
    ? undefined
    : {
        command: `npm run dev -- --hostname 127.0.0.1 --port ${puerto}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
