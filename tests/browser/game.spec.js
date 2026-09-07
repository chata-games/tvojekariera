import { test, expect } from "@playwright/test";
async function create(page, position = "ATT") {
  await page.goto("./");
  await page.getByRole("button", { name: "Začít nový příběh" }).click();
  await page.getByLabel("Jméno na dresu").fill("Matěj Černý");
  await page.locator(`[data-position="${position}"]`).click();
  await page.getByRole("button", { name: "Podepsat první smlouvu" }).click();
  await page.getByRole("button", { name: "Jdeme na to" }).click();
}
async function installClock(page) {
  await page.clock.install();
}
async function noOverflow(page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
}
async function dismissResult(page) {
  await page.getByRole("button", { name: "Zpět do šatny" }).click();
}
test("create, train, save, load, compare, simulate, and navigate without overflow", async ({
  page,
}, info) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await create(page);
  await noOverflow(page);
  await page.screenshot({ path: info.outputPath("hub.png"), fullPage: true });
  for (const tab of [
    "training",
    "match",
    "transfers",
    "career",
    "friends",
    "overview",
  ]) {
    await page.locator(`[data-tab="${tab}"]`).click();
    await noOverflow(page);
  }
  await page.locator('[data-tab="training"]').click();
  await page.getByRole("button", { name: "Odpočinout si" }).click();
  await expect(
    page.getByRole("button", { name: "Odpočinout si" }),
  ).toBeDisabled();
  await page.reload();
  await page.locator('[data-action="load"]').first().click();
  await expect(page.locator("h1")).toHaveText("Tvoje cesta začíná na hřišti.");
  await page.locator('[data-tab="friends"]').click();
  await page.getByRole("button", { name: "Vytvořit kód kariéry" }).click();
  const code = await page.locator("#export-code").inputValue();
  expect(code.length).toBeGreaterThan(100);
  await page.locator("#import-code").fill("not-a-save");
  await page.getByRole("button", { name: "Načíst kariéru" }).click();
  await expect(page.locator("#toast")).toContainText("Neplatný kód");
  await page.locator("#import-code").fill(code);
  await page.getByRole("button", { name: "Načíst kariéru" }).click();
  await page
    .getByRole("button", { name: "Přátelské derby", exact: true })
    .click();
  await expect(page.locator("#derby-result")).toContainText("Matěj Černý");
  await page.getByRole("button", { name: "Obnovit do volného slotu" }).click();
  await expect(page.locator("#toast")).toContainText("slotu 2");
  await page.locator('[data-tab="match"]').click();
  await page.getByRole("button", { name: "Simulovat", exact: true }).click();
  await expect(page.locator("dialog")).toContainText("KONEC ZÁPASU");
  await dismissResult(page);
  await noOverflow(page);
  expect(errors).toEqual([]);
});
test("play a complete match with input and pause; keep controls inside the screen", async ({
  page,
}, info) => {
  await create(page);
  await installClock(page);
  await page.getByRole("button", { name: "Odehrát zápas" }).click();
  // Send input before screenshots and layout checks let the defenders advance.
  await page.keyboard.press("Space");
  await page.clock.runFor(180);
  await expect(page.locator("#play-action-count")).toContainText("Střely: 1");
  await noOverflow(page);
  const action = page.locator('[data-action="pitch-action"]');
  const box = await action.boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(
    (page.viewportSize()?.height || 1000) + 2,
  );
  await page.getByRole("button", { name: "Pozastavit hru" }).click();
  await page.screenshot({ path: info.outputPath("match.png"), fullPage: true });
  const time = await page.locator("#play-time").textContent();
  await page.clock.runFor(3000);
  expect(await page.locator("#play-time").textContent()).toBe(time);
  await page.getByRole("button", { name: "Pokračovat ve hře" }).click();
  await page.clock.runFor(1600);
  await expect(page.locator("#play-action-count")).toContainText("Střely: 1");
  await page.clock.runFor(74000);
  await expect(page.locator("dialog")).toContainText("KONEC ZÁPASU");
  await dismissResult(page);
  await expect(page.locator(".top-meta")).toContainText("TÝDEN 2");
});
for (const position of ["MID", "DEF", "GK"])
  test(`position ${position} has working match controls and a complete result`, async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== "desktop",
      "Position mechanics tested once on desktop; device layout covered separately.",
    );
    await create(page, position);
    await installClock(page);
    await page.getByRole("button", { name: "Odehrát zápas" }).click();
    await page.clock.runFor(200);
    if (position === "MID") {
      await page.locator('[data-action="pitch-pass"]').click();
      await page.clock.runFor(1500);
    }
    if (position === "DEF") {
      const b = await page.locator("canvas").boundingBox();
      await page.mouse.click(b.x + b.width * 0.6, b.y + b.height * 0.5);
      await page.clock.runFor(1600);
      await page.locator('[data-action="pitch-action"]').click();
    }
    if (position === "GK") {
      const b = await page.locator("canvas").boundingBox();
      await page.mouse.click(b.x + b.width * 0.5, b.y + b.height * 0.82);
      await page.clock.runFor(3300);
    }
    await page.clock.runFor(74000);
    await expect(page.locator("dialog")).toContainText("KONEC ZÁPASU");
    await dismissResult(page);
    await expect(page.locator(".top-meta")).toContainText("TÝDEN 2");
  });
for (const focus of [
  "rychlost",
  "střelba",
  "přihrávky",
  "obrana",
  "chytání",
  "fyzička",
])
  test(`training ${focus} completes and records progress`, async ({
    page,
  }, info) => {
    test.skip(
      info.project.name !== "desktop",
      "Drill rules covered on desktop.",
    );
    await create(page);
    await page.locator('[data-tab="training"]').click();
    await installClock(page);
    await page.locator(`[data-drill="${focus}"]`).click();
    await page.clock.runFor(200);
    await page.locator('[data-action="pitch-action"]').click();
    await page.clock.runFor(46000);
    await expect(page.locator("dialog")).toContainText("TRÉNINK DOKONČEN");
    await dismissResult(page);
    await expect(
      page.getByRole("button", { name: "Odpočinout si" }),
    ).toBeDisabled();
  });
test("real touch gesture shoots; interrupted game does not consume the week", async ({
  page,
}, info) => {
  test.skip(
    !["iphone", "android", "tablet"].includes(info.project.name),
    "Touch devices only.",
  );
  await create(page);
  await page.getByRole("button", { name: "Odehrát zápas" }).click();
  const canvas = page.locator("canvas");
  const b = await canvas.boundingBox();
  // Use touch events through the browser input protocol, not a call into game state.
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: b.x + b.width * 0.5, y: b.y + b.height * 0.7 }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: b.x + b.width * 0.45, y: b.y + b.height * 0.4 }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect(page.locator("#play-action-count")).toContainText("Střely: 1", {
    timeout: 5000,
  });
  await page.getByRole("button", { name: "Pozastavit hru" }).click();
  await page.getByRole("button", { name: "Opustit rozehranou hru" }).click();
  await page.getByRole("button", { name: "Potvrdit", exact: true }).click();
  await expect(page.locator(".top-meta")).toContainText("TÝDEN 1");
});

test("complete a season, sign a transfer, buy recovery, and retire through the UI", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Career journey tested on desktop.",
  );
  test.setTimeout(120000);
  await create(page);
  for (let week = 1; week <= 30; week++) {
    await page.getByRole("button", { name: "Simulovat", exact: true }).click();
    await dismissResult(page);
    if (await page.locator("dialog").count()) {
      if (await page.locator('[data-action="event"]').count())
        await page.locator('[data-action="event"]').first().click();
      if (await page.locator('[data-action="season-close"]').count())
        await page.locator('[data-action="season-close"]').click();
    }
    if (week === 12) {
      await page.locator('[data-tab="transfers"]').click();
      await page.locator('[data-action="offer"]').first().click();
      await page.getByRole("button", { name: "Potvrdit", exact: true }).click();
      await expect(page.locator(".contract")).not.toContainText("FC Kozlovice");
      await page.locator('[data-tab="overview"]').click();
    }
  }
  await expect(page.locator(".top-meta")).toContainText("SEZÓNA 2");
  await page.locator('[data-tab="career"]').click();
  await expect(page.locator(".history-row")).toHaveCount(1);
  await page.locator('[data-action="buy"]').first().click();
  await expect(page.locator("#toast")).toContainText("Nákup dokončen");
  await page
    .getByRole("button", { name: "Ukončit kariéru", exact: true })
    .click();
  await page.getByRole("button", { name: "Potvrdit", exact: true }).click();
  await expect(page.locator("dialog")).toContainText("SÍŇ SLÁVY");
  await page.getByRole("button", { name: "Zpět k příběhům" }).click();
  await expect(page.locator(".save-card")).toHaveCount(3);
});
test("blocked save storage shows a backup path and permits play", async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== "desktop",
    "Storage errors tested on desktop.",
  );
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    };
  });
  await create(page);
  await expect(page.locator(".card-foot")).toContainText(
    "Uložení není dostupné",
  );
  await page.locator('[data-tab="friends"]').click();
  await page.getByRole("button", { name: "Vytvořit kód kariéry" }).click();
  expect(
    (await page.locator("#export-code").inputValue()).length,
  ).toBeGreaterThan(100);
});
