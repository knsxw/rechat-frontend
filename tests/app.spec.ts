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
