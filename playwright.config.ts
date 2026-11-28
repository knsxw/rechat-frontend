import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests",
  use: {
    baseURL: "http://127.0.0.1:5181",
    launchOptions: {
      executablePath:
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    },
  },
  webServer: [
    {
      command: "node ../rechat-backend/src/server.js",
      env: {
        PORT: "3002",
        HOST: "127.0.0.1",
        DATABASE_PATH: ":memory:",
        ALLOWED_ORIGINS: "http://127.0.0.1:5181",
        COOKIE_SECURE: "false",
        TRUST_PROXY: "false",
      },
      url: "http://127.0.0.1:3002/api/health",
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --port 5181 --strictPort",
      env: { API_PROXY_TARGET: "http://127.0.0.1:3002" },
      url: "http://127.0.0.1:5181",
      reuseExistingServer: false,
    },
  ],
});
