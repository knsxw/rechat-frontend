import { test, expect } from "@playwright/test";
test("mock service answers, source, feedback and reset", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(
    page.getByText("RELY provides premium transportation", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "RELY · View source" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Back to conversation" }).click();
  await page.getByRole("button", { name: "Helpful", exact: true }).click();
  await expect(
    page.getByText("Your feedback is saved", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "New conversation", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "How can we help",
  );
});
test("voice transcription is reviewed before sending; cancel aborts", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as any).speechLog = [];
    class Recognition {
      lang = "";
      onstart: any;
      onresult: any;
      onerror: any;
      onend: any;
      start() {
        (window as any).speechLog.push(this.lang);
        setTimeout(() => {
          this.onstart?.();
          this.onresult?.({
            results: [
              Object.assign([{ transcript: "What is ReConnect?" }], {
                isFinal: true,
              }),
            ],
          });
        }, 30);
      }
      stop() {
        setTimeout(() => this.onend?.(), 20);
      }
      abort() {
        (window as any).speechLog.push("abort");
      }
    }
    (window as any).SpeechRecognition = Recognition;
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Speak a question", exact: true })
    .click();
  await page.getByLabel("Spoken language").selectOption("th-TH");
  await page
    .getByRole("button", { name: "Start microphone", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "Listening…" })).toBeVisible();
  await page.getByRole("button", { name: "Stop recording" }).click();
  await expect(
    page.getByLabel("Review your question", { exact: true }),
  ).toHaveValue("What is ReConnect?");
  await page
    .getByLabel("Review your question", { exact: true })
    .fill("What is RELY?");
  await page.getByRole("button", { name: "Use transcript" }).click();
  await expect(page.getByLabel("Type or speak your question…")).toHaveValue(
    "What is RELY?",
  );
  await expect(page.getByText("Sample answer", { exact: true })).toHaveCount(0);
  await page
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await expect(
    page.getByText("RELY provides premium transportation", { exact: false }),
  ).toBeVisible();
  expect(await page.evaluate(() => (window as any).speechLog)).toContain(
    "th-TH",
  );
  await page
    .getByRole("button", { name: "Speak a question", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start microphone", exact: true })
    .click();
  await page.getByRole("button", { name: "Continue typing" }).click();
  expect(await page.evaluate(() => (window as any).speechLog)).toContain(
    "abort",
  );
});
test("permission denial keeps typed input available", async ({ page }) => {
  await page.addInitScript(() => {
    class R {
      onerror: any;
      start() {
        setTimeout(() => this.onerror?.({ error: "not-allowed" }), 10);
      }
      abort() {}
    }
    (window as any).SpeechRecognition = R;
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Speak a question", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start microphone", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("denied");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Type or speak your question…").fill("hello");
});
test("mobile Thai layout and unsupported speech fallback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    (window as any).SpeechRecognition = undefined;
    (window as any).webkitSpeechRecognition = undefined;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "th");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "พูดคำถาม", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("ไม่รองรับ");
  await expect(
    page.getByRole("button", { name: "เปิดไมโครโฟน" }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.screenshot({ path: "test-results/mobile.png", fullPage: true });
});

for (const viewport of [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`only conversation scrolls at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    for (let i = 0; i < 6; i++) {
      await page.locator("#question").fill(`What is RELY? ${i}`);
      await page
        .getByRole("button", { name: "Send question", exact: true })
        .click();
      await expect(
        page.getByText("Sample answer", { exact: true }),
      ).toHaveCount(i + 1);
    }
    const log = page.getByRole("log");
    const header = page.locator(".topbar");
    const composer = page.locator(".composer");
    const before = {
      header: await header.boundingBox(),
      composer: await composer.boundingBox(),
    };
    expect(before.header!.y).toBe(0);
    expect(before.composer!.y + before.composer!.height).toBeLessThanOrEqual(
      viewport.height,
    );
    expect(await log.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(
      true,
    );
    expect(await log.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await log.evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
    await log.hover();
    await page.mouse.wheel(0, 250);
    await expect
      .poll(() => log.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0);
    expect(await header.boundingBox()).toEqual(before.header);
    expect(await composer.boundingBox()).toEqual(before.composer);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight),
    ).toBeLessThanOrEqual(viewport.height);
    await page.screenshot({
      path: `test-results/chat-scroll-${viewport.width}.png`,
    });
    if (viewport.width === 390) {
      // Approximate the reduced viewport when a mobile keyboard is open.
      await page.setViewportSize({ width: 390, height: 500 });
      const field = await composer.boundingBox();
      expect(field!.y + field!.height).toBeLessThanOrEqual(500);
      expect(await log.evaluate((el) => el.clientHeight)).toBeGreaterThan(0);
    }
  });
}

test("dark mode and reading size persist across reloads", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Text size", exact: true }).click();
  await page.getByRole("slider").fill("24");
  await expect(page.locator("output")).toHaveText("24px");
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(page.getByText("Sample answer", { exact: true })).toHaveCount(1);
  await expect(page.locator(".assistant .message-content > p")).toHaveCSS(
    "font-size",
    "24px",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "test-results/dark-mobile.png" });
});

test("guests stay unsaved; demo sign in saves, restores and deletes history", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(page.getByText("Sample answer", { exact: true })).toHaveCount(1);
  expect(
    await page.evaluate(() => localStorage.getItem("rechat-demo-history-v1")),
  ).toBeNull();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email for your demo profile").fill("demo@example.com");
  await page
    .getByRole("button", { name: "Continue with demo account" })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Saved chats" })
      .getByRole("button", { name: "What is RELY?", exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("region", { name: "Saved chats" })
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(page.getByText("Sample answer", { exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Sample answer", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByLabel("Email for your demo profile").fill("demo@example.com");
  await page
    .getByRole("button", { name: "Continue with demo account" })
    .click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Delete What is RELY?", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Delete What is RELY?", exact: true }),
  ).toHaveCount(0);
});
