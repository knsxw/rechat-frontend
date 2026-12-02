import { test, expect } from "@playwright/test";
test.beforeEach(async ({page}) => {
 await page.route("**/api/answers", async route => {
  const body=route.request().postDataJSON();
  await route.fulfill({json:{text:body.language === "th" ? "RELY ให้บริการรถรับส่งส่วนตัวสำหรับผู้สูงอายุ พร้อมผู้ดูแล" : "RELY offers private transportation for older adults with caregiver support.",topic:"rely",mode:"approved",status:"answer",sources:[{id:"RELY-01",title:"Service overview",url:"https://relyride.com/",text:"RELY offers private transportation for older adults with caregiver support."}]}});
 });
});
test("approved service answers, source, feedback and reset", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(
    page.getByText("RELY offers private transportation", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "RELY · View source" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("link", {name:"RELY website · Service information"})).toHaveAttribute("href", "https://relyride.com/");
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
  await expect(page.locator(".answer-label")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await expect(
    page.getByText("RELY offers private transportation", { exact: false }),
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
        page.locator(".answer-label"),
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
  await expect(page.locator(".answer-label")).toHaveCount(1);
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

test("real accounts save guest chats and restore them in another browser session", async ({
  page,
  browser,
}) => {
  const email = `student-${Date.now()}@example.com`;
  const password = "a-private-test-password-123";
  await page.goto("/");
  await page
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(page.locator(".answer-label")).toHaveCount(1);
  expect((await page.request.get("/api/chats")).status()).toBe(401);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "New here? Create an account", exact: true })
    .click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.locator(".save-status")).toHaveText(
    "Chat history saved to your account",
  );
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
  await expect(page.locator(".answer-label")).toHaveCount(1);
  await expect(page.locator(".save-status")).toHaveText(
    "Chat history saved to your account",
  );
  await page.screenshot({ path: "test-results/account-desktop.png" });
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  expect((await page.request.get("/api/chats")).status()).toBe(401);
  const context = await browser.newContext();
  try {
    const second = await context.newPage();
    await second.goto("http://127.0.0.1:5181");
    await second.getByRole("button", { name: "Sign in", exact: true }).click();
    await second.getByLabel("Email", { exact: true }).fill(email);
    await second
      .getByLabel("Password", { exact: true })
      .fill("incorrect-password-123");
    await second
      .getByRole("dialog")
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await expect(second.getByRole("alert")).toHaveText(
      "Email or password is incorrect.",
    );
    await second.getByLabel("Password", { exact: true }).fill(password);
    await second
      .getByRole("dialog")
      .getByRole("button", { name: "Sign in", exact: true })
      .click();
    await second
      .getByRole("region", { name: "Saved chats" })
      .getByRole("button", { name: "What is RELY?", exact: true })
      .click();
    await expect(
      second.locator(".answer-label"),
    ).toHaveCount(1);
    await expect(second.locator(".save-status")).toHaveText(
      "Chat history saved to your account",
    );
    await second
      .getByRole("button", { name: "Delete What is RELY?", exact: true })
      .click();
    const confirmation = second.getByRole("dialog", {
      name: "Delete conversation?",
      exact: true,
    });
    await expect(confirmation).toBeVisible();
    await confirmation
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await expect(
      second.getByRole("button", { name: "Delete What is RELY?", exact: true }),
    ).toBeVisible();
    await second
      .getByRole("button", { name: "Delete What is RELY?", exact: true })
      .click();
    await second.keyboard.press("Escape");
    await expect(confirmation).toHaveCount(0);
    await second
      .getByRole("button", { name: "Delete What is RELY?", exact: true })
      .click();
    await second.route("**/api/chats/*", (route) =>
      route.request().method() === "DELETE"
        ? route.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({
              error: { message: "Please retry deletion." },
            }),
          })
        : route.continue(),
    );
    await confirmation
      .getByRole("button", { name: "Delete conversation", exact: true })
      .click();
    await expect(confirmation.getByRole("alert")).toHaveText(
      "Please retry deletion.",
    );
    await second.unroute("**/api/chats/*");
    await confirmation
      .getByRole("button", { name: "Delete conversation", exact: true })
      .click();
    await expect(
      second.getByRole("button", { name: "Delete What is RELY?", exact: true }),
    ).toHaveCount(0);
    expect(
      (await (await second.request.get("/api/chats")).json()).chats,
    ).toHaveLength(0);
  } finally {
    await context.close();
  }
});

test("answer failures preserve the question for retry", async ({ page }) => {
  await page.goto("/");
  await page.route("**/api/answers", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "UNAVAILABLE", message: "Please try again shortly." },
      }),
    }),
  );
  await page.locator("#question").fill("What is RELY?");
  await page
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await expect(page.getByRole("alert")).toHaveText("Please try again shortly.");
  await expect(page.locator("#question")).toHaveValue("What is RELY?");
  await page.unroute("**/api/answers");
  await page
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await expect(page.locator(".answer-label")).toHaveCount(1);
});

test("signed-in history saves a question only with its reply", async ({
  page,
}) => {
  const registration = await page.request.post("/api/auth/register", {
    headers: { "X-Rechat-Request": "1" },
    data: {
      email: `answer-retry-${Date.now()}@example.com`,
      password: "a-long-test-password-123",
    },
  });
  expect(registration.status()).toBe(201);
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toBeVisible();

  const savedRoles: string[][] = [];
  page.on("request", (request) => {
    if (request.method() !== "PUT" || !request.url().includes("/api/chats/"))
      return;
    const snapshot = request.postDataJSON() as { messages: { role: string }[] };
    savedRoles.push(snapshot.messages.map((message) => message.role));
  });
  let failAnswer!: () => void;
  const answerDelay = new Promise<void>((resolve) => {
    failAnswer = resolve;
  });
  await page.route(
    "**/api/answers",
    async (route) => {
      await answerDelay;
      await route.fulfill({
        status: 503,
        json: { error: { message: "Please try again shortly." } },
      });
    },
    { times: 1 },
  );

  const question = "What is RELY?";
  const composer = page.locator("#question");
  const sendButton = page.getByRole("button", {
    name: "Send question",
    exact: true,
  });
  await composer.fill(question);
  await sendButton.click();
  try {
    await expect(
      page.getByRole("log").getByText(question, { exact: true }),
    ).toBeVisible();
    expect(savedRoles).toEqual([]);
  } finally {
    failAnswer();
  }
  await expect(page.getByRole("alert")).toHaveText("Please try again shortly.");
  await expect(composer).toHaveValue(question);
  const history = await page.request.get("/api/chats");
  expect((await history.json()).chats).toHaveLength(0);

  await sendButton.click();
  await expect(
    page.getByRole("region", { name: "Saved chats" })
      .getByRole("button", { name: question, exact: true }),
  ).toBeVisible();
  expect(savedRoles).toEqual([["user", "assistant"]]);
});

test("failed history saves are visible and can be retried", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: "What is RELY?", exact: true })
    .click();
  await expect(page.locator(".answer-label")).toHaveCount(1);
  await page.route("**/api/chats/*", (route) =>
    route.request().method() === "PUT"
      ? route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({
            error: {
              code: "UNAVAILABLE",
              message: "Storage temporarily unavailable.",
            },
          }),
        })
      : route.continue(),
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page
    .getByRole("button", { name: "New here? Create an account", exact: true })
    .click();
  await page
    .getByLabel("Email", { exact: true })
    .fill(`retry-${Date.now()}@example.com`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("a-long-test-password-123");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.locator(".save-status")).toContainText(
    "Chat not saved: Storage temporarily unavailable.",
  );
  await page.unroute("**/api/chats/*");
  await page.getByRole("button", { name: "Retry save", exact: true }).click();
  await expect(page.locator(".save-status")).toHaveText(
    "Chat history saved to your account",
  );
  const response = await page.request.get("/api/chats");
  expect((await response.json()).chats).toHaveLength(1);
});

test("opening history preserves order; only sending a message moves it first", async ({
  page,
}) => {
  await page.goto("/");
  const headers = { "X-Rechat-Request": "1" };
  const registered = await page.request.post("/api/auth/register", {
    headers,
    data: {
      email: `order-${Date.now()}@example.com`,
      password: "history-test-password-123",
    },
  });
  expect(registered.status()).toBe(201);
  const ids = [
    "11111111-1111-4111-8111-111111111111",
    "22222222-2222-4222-8222-222222222222",
  ];
  for (const [index, id] of ids.entries()) {
    const saved = await page.request.put(`/api/chats/${id}`, {
      headers,
      data: {
        revision: 0,
        messages: [
          {
            id: 1,
            role: "user",
            text: index === 0 ? "Older RELY chat" : "Newer ReConnect chat",
          },
          { id: 2, role: "assistant", text: "Sample response" },
        ],
      },
    });
    expect(saved.status()).toBe(201);
  }
  await page.reload();
  const titles = page.locator(".history-row > button:first-child");
  await expect(titles).toHaveText(["Newer ReConnect chat", "Older RELY chat"]);
  const before = (await (await page.request.get(`/api/chats/${ids[0]}`)).json())
    .chat;
  const writes: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().includes("/api/chats/"))
      writes.push(request.url());
  });
  await page
    .getByRole("region", { name: "Saved chats" })
    .getByRole("button", { name: "Older RELY chat", exact: true })
    .click();
  await expect(page.locator(".answer-label")).toHaveCount(1);
  await page.waitForLoadState("networkidle");
  expect(writes).toHaveLength(0);
  await expect(titles).toHaveText(["Newer ReConnect chat", "Older RELY chat"]);
  const after = (await (await page.request.get(`/api/chats/${ids[0]}`)).json())
    .chat;
  expect(after.revision).toBe(before.revision);
  expect(after.updated).toBe(before.updated);
  await page.getByRole("button", { name: "Helpful", exact: true }).click();
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`/api/chats/${ids[0]}`)).json()).chat
          .messages[1].feedback,
    )
    .toBe(true);
  await expect(titles).toHaveText(["Newer ReConnect chat", "Older RELY chat"]);
  await page.locator("#question").fill("Tell me more about RELY");
  await page
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await expect(page.locator(".answer-label")).toHaveCount(2);
  await expect(titles).toHaveText(["Older RELY chat", "Newer ReConnect chat"]);
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`/api/chats/${ids[0]}`)).json()).chat
          .messages.length,
    )
    .toBe(4);
  await page.reload();
  await expect(titles).toHaveText(["Older RELY chat", "Newer ReConnect chat"]);
  await page
    .getByRole("region", { name: "Saved chats" })
    .getByRole("button", { name: "Newer ReConnect chat", exact: true })
    .click();
  await page.waitForLoadState("networkidle");
  await expect(titles).toHaveText(["Older RELY chat", "Newer ReConnect chat"]);
});

test("OpenAI recording uploads selected language and reviews before sending", async ({
  page,
}) => {
  await page.route("**/api/transcriptions/config", (r) =>
    r.fulfill({ json: { enabled: true, provider: "openai", maxSeconds: 60 } }),
  );
  let uploads = 0;
  await page.route("**/api/transcriptions?*", (r) => {
    uploads++;
    expect(r.request().url()).toContain("language=th");
    expect(r.request().headers()["content-type"]).toContain("audio/webm");
    return r.fulfill({ json: { text: "RELY คืออะไร" } });
  });
  await page.addInitScript(() => {
    (window as any).stoppedTracks = 0;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: async () => ({
        getTracks: () => [
          {
            stop: () => {
              (window as any).stoppedTracks++;
            },
          },
        ],
      }),
    });
    class Recorder {
      static isTypeSupported() {
        return true;
      }
      state = "inactive";
      mimeType = "audio/webm";
      onstop: any;
      ondataavailable: any;
      onerror: any;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({
          data: new Blob(["test recording"], { type: this.mimeType }),
        });
        this.onstop?.();
      }
    }
    (window as any).MediaRecorder = Recorder;
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Speak a question", exact: true })
    .click();
  await expect(
    page.getByText("OpenAI · Transcribes after recording"),
  ).toBeVisible();
  await page.getByLabel("Spoken language").selectOption("th-TH");
  await page
    .getByRole("button", { name: "Start microphone", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Stop recording", exact: true })
    .click();
  await expect(page.locator("#transcript")).toHaveValue("RELY คืออะไร");
  expect(uploads).toBe(1);
  expect(
    await page.evaluate(() => (window as any).stoppedTracks),
  ).toBeGreaterThan(0);
  await page.locator("#transcript").fill("What is RELY?");
  await page
    .getByRole("button", { name: "Use transcript", exact: true })
    .click();
  await expect(page.locator("#question")).toHaveValue("What is RELY?");
  await expect(page.getByRole("log")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Speak a question", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Start microphone", exact: true })
    .click();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  expect(uploads).toBe(1);
  await page
    .getByRole("button", { name: "Send question", exact: true })
    .click();
  await expect(page.locator(".answer-label")).toHaveCount(1);
});

test("cancelling pending microphone permission releases a late stream without uploading", async ({
  page,
}) => {
  await page.route("**/api/transcriptions/config", (r) =>
    r.fulfill({ json: { enabled: true } }),
  );
  let uploads = 0;
  await page.route("**/api/transcriptions?*", (r) => {
    uploads++;
    return r.abort();
  });
  await page.addInitScript(() => {
    (window as any).lateTracksStopped = 0;
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: () =>
        new Promise((resolve) => {
          (window as any).grantMicrophone = () =>
            resolve({
              getTracks: () => [
                {
                  stop: () => {
                    (window as any).lateTracksStopped++;
                  },
                },
              ],
            });
        }),
    });
  });
  await page.goto("/");
  await page
    .getByRole("button", { name: "Speak a question", exact: true })
    .click();
  await expect(
    page.getByText("OpenAI · Transcribes after recording"),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start microphone", exact: true })
    .click();
  await expect(
    page.getByText("Waiting for microphone permission…", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.evaluate(() => (window as any).grantMicrophone());
  await expect
    .poll(() => page.evaluate(() => (window as any).lateTracksStopped))
    .toBe(1);
  expect(uploads).toBe(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});


test("welcome uses available suggestions and keeps ReConnect disabled", async ({page}) => {
 await page.setViewportSize({width:390,height:844});
 await page.goto("/");
 await expect(page.getByRole("button",{name:/ReConnect.*Information coming soon/})).toBeDisabled();
 await expect(page.getByRole("button",{name:"What is ReConnect?",exact:true})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"How can caregivers help?",exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"How do I book RELY?",exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("sign-in password visibility and registration guidance", async ({page}) => {
 await page.goto("/");await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.getByText("Use 12–128 characters.",{exact:true})).toHaveCount(0);
 await page.getByLabel("Password",{exact:true}).fill("private-test-only");
 await page.getByRole("button",{name:"Show password",exact:true}).click();
 await expect(page.getByLabel("Password",{exact:true})).toHaveAttribute("type","text");
 await page.getByRole("button",{name:"Hide password",exact:true}).click();
 await expect(page.getByLabel("Password",{exact:true})).toHaveAttribute("type","password");
 await page.getByRole("button",{name:"New here? Create an account",exact:true}).click();
 await expect(page.getByText("Use 12–128 characters.",{exact:true})).toBeVisible();
});

test("caretaker sees government scope and dated official sources", async ({page}) => {
 await page.route("**/api/auth/me",route=>route.fulfill({json:{user:{id:"test",email:"caretaker@example.com",role:"caretaker"}}}));
 await page.route("**/api/chats",route=>route.fulfill({json:{chats:[]}}));
 await page.route("**/api/chats/**",route=>route.fulfill({json:{chat:{revision:1}}}));
 await page.route("**/api/answers",route=>route.fulfill({json:{text:"Published elderly allowance rates.",topic:"government",sources:[{id:"GOV-01",title:"Department of Older Persons",url:"https://www.dop.go.th/th/faq/view=967",text:"Published elderly allowance rates.",reviewedAt:"2026-12-02",expiresAt:"2027-03-02"}]}}));
 await page.goto("/");
 await expect(page.getByText("Ask about RE services and Thai government support for elders.")).toBeVisible();
 await page.screenshot({path:"/tmp/rechat-caretaker-welcome.png",fullPage:true});
 await page.getByRole("button",{name:"Elderly allowance information",exact:true}).click();
 await page.getByRole("button",{name:"Thai elder support · View source"}).click();
 await expect(page.getByRole("link",{name:/Department of Older Persons/})).toHaveAttribute("href","https://www.dop.go.th/th/faq/view=967");
 await expect(page.getByText(/Source reviewed: 2026-12-02/)).toBeVisible();
});

test("normal account does not expose caretaker prompts", async ({page}) => {
 await page.route("**/api/auth/me",route=>route.fulfill({json:{user:{id:"test",email:"normal@example.com",role:"normal"}}}));
 await page.route("**/api/chats",route=>route.fulfill({json:{chats:[]}}));
 await page.goto("/");
 await expect(page.getByRole("button",{name:"What is RELY?",exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"Elderly allowance information",exact:true})).toHaveCount(0);
});
