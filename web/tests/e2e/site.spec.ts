import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const pages = [
  "/", "/fleet", "/fleet/supercars", "/fleet/luxury-suvs", "/fleet/luxury-saloons", "/experiences",
  "/experiences/airport-transfers", "/experiences/corporate-travel", "/experiences/weddings",
  "/experiences/special-occasions", "/experiences/hourly-hire", "/experiences/long-journeys",
  "/about", "/contact", "/reserve", "/login", "/privacy", "/terms",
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

test("a request can be reviewed but never claims to be sent", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/reserve");
  await fill(page, "reserve", "2");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choose your car");
  await expect(page.getByText("Carries 1 passenger, and you are 2")).toBeVisible();
  await expect(page.locator('input[value="supercars"]')).toBeDisabled();
  await page.getByText("Luxury SUVs").click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("nothing has been sent", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /Send request/ })).toBeDisabled();
  await expect(page.getByText(/request (sent|received)|booking confirmed/i)).toHaveCount(0);
  expect(sent).toEqual([]);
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
});

test("example vehicles are labelled and search engines are kept away", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Example vehicle", { exact: true })).toHaveCount(3);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("an unknown page returns 404", async ({ request }) => {
  expect((await request.get("/fleet/submarines")).status()).toBe(404);
});
