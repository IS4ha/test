import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const pages = [
  "/", "/fleet", "/fleet/supercars", "/fleet/luxury-suvs", "/fleet/luxury-saloons", "/experiences",
  "/experiences/airport-transfers", "/experiences/corporate-travel", "/experiences/weddings",
  "/experiences/special-occasions", "/experiences/hourly-hire", "/experiences/long-journeys",
  "/about", "/contact", "/reserve", "/reserve/example", "/login", "/privacy", "/terms",
];
const widths = [375, 390, 430, 768, 1024, 1440];
const nextYear = `${new Date().getUTCFullYear() + 1}-07-01`;

async function fill(page: Page, prefix: string, passengers = "1") {
  await page.locator(`#${prefix}-pickup`).fill("Test Street, Cardiff");
  await page.locator(`#${prefix}-destination`).fill("Test Hotel, Tenby");
  await page.locator(`#${prefix}-date`).fill(nextYear);
  await page.locator(`#${prefix}-time`).fill("14:30");
  await page.locator(`#${prefix}-passengers`).selectOption(passengers);
}

for (const width of widths) {
  test(`no sideways scrolling, broken pictures or errors at ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    for (const path of pages) {
      await page.goto(path);
      await expect(page.locator("h1")).toHaveCount(1);
      // The page clips overflow as a safety net. Remove it, so the test sees the real width.
      await page.addStyleTag({ content: "body { overflow-x: visible !important }" });
      const sizes = await page.evaluate(() => {
        const root = document.documentElement;
        return [root.scrollWidth, document.body.scrollWidth, root.clientWidth];
      });
      expect(Math.max(sizes[0]!, sizes[1]!), `${path} at ${width}`).toBeLessThanOrEqual(sizes[2]!);
      const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src));
      expect(broken, path).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

for (const width of [390, 1440]) {
  test(`accessibility checks pass at ${width}px`, async ({ browser }) => {
    test.setTimeout(90_000); // visits every page
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    for (const path of pages) {
      await page.goto(path);
      // Bring every section into view so its text is visible to the checker.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(1000);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
      expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
    }
  });
}

test("the header is clear over the opening scene and dark after scrolling", async ({ page }) => {
  await page.goto("/");
  const header = page.locator("header").first();
  await expect(header).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await page.mouse.wheel(0, 600);
  await expect(header).toHaveAttribute("data-scrolled", "true");
  await expect(header).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
});

test("the phone menu opens, closes with Escape, returns focus and navigates", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const open = page.getByRole("button", { name: "Open menu" });
  await open.click();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(open).toBeFocused();
  await open.click();
  await menu.getByRole("link", { name: "Our Fleet" }).click();
  await expect(page).toHaveURL(/\/fleet$/);
  await expect(menu).toBeHidden();
});

test("the booking bar explains missing answers, then carries the journey to the Reserve page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  const form = page.getByRole("form", { name: "Plan your journey" });
  await form.getByRole("button", { name: "Continue" }).click();
  await expect(form.getByText("Enter where we should collect you")).toBeVisible();
  await expect(page.locator("#bar-pickup")).toBeFocused();
  await fill(page, "bar");
  await form.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/reserve$/); // no personal details in the address
  await expect(page.locator("#reserve-pickup")).toHaveValue("Test Street, Cardiff");
});

const next = (page: Page) => page.locator("main form").getByRole("button", { name: "Continue" }).click();
const heading = (page: Page) => page.getByRole("heading", { level: 1 });

test("all five booking steps work, and nothing is ever sent", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/reserve");

  await next(page);
  await expect(page.getByText("Enter where we should collect you")).toBeVisible();
  await expect(page.locator("#reserve-pickup")).toBeFocused();
  await fill(page, "reserve", "2");
  await page.getByRole("button", { name: "Add a stop" }).click();
  await next(page);
  await expect(page.getByText("Enter the stop, or remove it")).toBeVisible();
  await page.locator('[id="reserve-stops.0"]').fill("Test Stop, Swansea");
  await next(page);

  await expect(heading(page)).toHaveText("Choose your car");
  await expect(page.getByText("Carries 1 passenger, and you are 2")).toBeVisible();
  await expect(page.locator('input[value="supercars"]')).toBeDisabled();
  await next(page);
  await expect(page.getByText("Choose a car, or ask us to suggest one.")).toBeVisible();
  await page.getByText("Luxury SUVs").first().click();
  await next(page);

  await page.getByText("A child seat").click();
  await page.locator("#reserve-notes").fill("Test note");
  await next(page);

  await page.locator("#reserve-name").fill("Test Person");
  await page.locator("#reserve-email").fill("test@");
  await page.locator("#reserve-phone").fill("029 2000 0000");
  await expect(page.getByText("Enter an email address like")).toBeVisible(); // on leaving the field
  await page.locator("#reserve-email").fill("test@example.com");
  await next(page);

  await expect(heading(page)).toHaveText("Check your request");
  for (const text of ["Test Stop, Swansea", "Luxury SUVs", "A child seat", "Test note", "test@example.com"]) {
    await expect(page.locator("form").getByText(text)).toBeVisible();
  }
  await expect(page.getByText("nothing has been sent")).toBeVisible();
  const stored = await page.evaluate(() => JSON.stringify({ ...sessionStorage, ...localStorage }));
  for (const secret of ["test@example.com", "Test Person", "2000 0000", "Test note"]) expect(stored).not.toContain(secret);

  await page.getByRole("link", { name: "See what happens next" }).click();
  await expect(page.getByText("Example screen. This is not a real booking.")).toBeVisible();
  expect(sent).toEqual([]);
});

test("the browser's Back button goes back one step and keeps the answers", async ({ page }) => {
  await page.goto("/reserve");
  await fill(page, "reserve");
  await next(page);
  await page.getByText("Luxury Saloons").first().click();
  await next(page);
  await expect(heading(page)).toHaveText("Anything to arrange?");
  await page.goBack();
  await expect(heading(page)).toHaveText("Choose your car");
  await expect(page.locator('input[value="luxury-saloons"]')).toBeChecked();
  await page.goBack();
  await expect(page.locator("#reserve-pickup")).toHaveValue("Test Street, Cardiff");
  await page.reload();
  await expect(page.locator("#reserve-pickup")).toHaveValue("Test Street, Cardiff");
});

test("starting from a vehicle or an occasion carries the choice into the form", async ({ page }) => {
  await page.goto("/experiences/weddings");
  await page.locator("main").getByRole("link", { name: "Reserve a Vehicle" }).first().click();
  await expect(page.locator("#reserve-journeyType")).toHaveValue("wedding");
  await page.goto("/fleet/luxury-suvs");
  await page.locator("main").getByRole("link", { name: "Reserve a Vehicle" }).first().click();
  await fill(page, "reserve");
  await next(page);
  await expect(page.locator('input[value="luxury-suvs"]')).toBeChecked();
});

test("hourly hire and return journeys ask only what they need", async ({ page }) => {
  await page.goto("/reserve");
  await page.locator("#reserve-journeyType").selectOption("hourly");
  await expect(page.locator("#reserve-hours")).toBeVisible();
  await expect(page.getByText("I need a return journey")).toBeHidden();
  await page.locator("#reserve-journeyType").selectOption("airport");
  await expect(page.locator("#reserve-flight")).toBeVisible();
  await page.getByText("I need a return journey").click();
  await expect(page.locator("#reserve-returnDate")).toBeVisible();
});

test("example status screens are always labelled as examples", async ({ page }) => {
  await page.goto("/reserve/example");
  for (const tab of await page.getByRole("tab").all()) {
    await tab.click();
    await expect(page.getByRole("tabpanel")).toContainText("Example screen. This is not a real booking.");
  }
});

test("fleet categories work with the arrow keys", async ({ page }) => {
  await page.goto("/fleet");
  await page.getByRole("tab", { name: "Supercars" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Luxury SUVs" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tabpanel")).toContainText("Up to 4 passengers");
});

test("reduced motion shows the opening scene at once", async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  await page.goto("/");
  await expect(page.locator(".hero-car")).toHaveCSS("animation-name", "none");
  await expect(page.locator(".hero-car")).toHaveCSS("opacity", "1");
  for (const el of await page.locator(".hero .enter, .word > span").all()) await expect(el).toHaveCSS("animation-name", "none");
});

test("moving pictures play in view, stop with one button, and remember it", async ({ page }) => {
  await page.goto("/");
  const film = page.locator("#story").locator("xpath=ancestor::section").locator("video");
  await page.locator("#story").scrollIntoViewIfNeeded();
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => !v.paused && v.muted)).toBe(true);
  await page.getByRole("button", { name: "Pause moving pictures" }).nth(1).click();
  await expect.poll(() => film.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await page.reload();
  await expect(page.getByRole("button", { name: "Play moving pictures" }).first()).toBeVisible();
  await page.locator("#story").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await expect(page.locator("video")).toHaveCount(0);
});

test("films are not downloaded with reduced motion, and one press plays them", async ({ browser }) => {
  const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
  const films: string[] = [];
  page.on("request", (r) => { if (r.url().includes(".mp4")) films.push(r.url()); });
  await page.goto("/");
  await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
  expect(films).toEqual([]);
  await expect(page.locator(".journey-line").last()).toHaveCSS("opacity", "1");
  await page.locator("#story").scrollIntoViewIfNeeded();
  await page.getByRole("button", { name: "Play moving pictures" }).nth(1).click();
  await expect.poll(() => films.length).toBeGreaterThan(0);
});

test("example vehicles are labelled and search engines are kept away", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Example vehicle", { exact: true })).toHaveCount(3);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("an unknown page returns 404", async ({ request }) => {
  expect((await request.get("/fleet/submarines")).status()).toBe(404);
});
