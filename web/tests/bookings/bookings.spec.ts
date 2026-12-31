import { createHmac } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { ports, staff } from "../support/stack-info";

const services = `http://localhost:${ports.services}`;
const year = new Date().getUTCFullYear() + 1;
const state = async () => await (await fetch(`${services}/test/state`)).json() as { emails: { to: string[]; subject: string; text: string; key: string }[]; refunds: string[] };
const sql = async (text: string) => await (await fetch(`${services}/test/sql`, { method: "POST", body: text })).json() as Record<string, string>[];
const tell = async (id: string, change = {}, sign?: string, type?: string) => (await (await fetch(`${services}/test/tell`, { method: "POST", body: JSON.stringify({ id, change, sign, type }) })).json() as { status: number }).status;
const emailsTo = async (who: string) => (await state()).emails.filter((e) => e.to.includes(who));

/** The six numbers an authenticator app would show. */
function code(secret: string) {
  const bits = [...secret.replace(/=+$/, "")].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const mac = createHmac("sha1", key).update(counter).digest();
  return String((mac.readUInt32BE(mac[19]! & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

async function send(browser: Browser, email: string, day: string, note = "") {
  // Each made-up customer has their own network address, so the limits see different people.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-real-ip": email } });
  const page = await context.newPage();
  await page.goto("/reserve");
  await page.locator("#reserve-pickup").fill("Test Street, Cardiff");
  await page.locator("#reserve-destination").fill("Test Hotel, Tenby");
  await page.locator("#reserve-date").fill(`${year}-07-${day}`);
  await page.locator("#reserve-time").fill("14:30");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Luxury SUVs", { exact: true }).first().click();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#reserve-notes").fill(note);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#reserve-name").fill("Test Person");
  await page.locator("#reserve-email").fill(email);
  await page.locator("#reserve-phone").fill("029 2000 0000");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We have your request");
  const reference = new URL(page.url()).pathname.split("/").pop()!;
  const [row] = await sql(`select id from public.bookings where reference = '${reference}'`);
  return { page, reference, id: row!.id! };
}

async function signIn(page: Page, who: { email: string; password: string }) {
  await page.goto("/staff");
  await expect(page).toHaveURL(/sign-in/);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password").fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  const secret = (await page.getByTestId("secret").textContent())!;
  await page.getByLabel("6-number code").fill(code(secret));
  await page.getByRole("button", { name: "Continue" }).click();
}

async function offer(page: Page, id: string) {
  await page.goto(`/staff/bookings/${id}`);
  await page.locator("#vehicle").selectOption({ label: "Test SUV" });
  await page.getByLabel("Full price").fill("400");
  await page.getByLabel("To pay now").fill("100.50");
  await page.locator("#busyTime").fill("17:00");
  await page.getByRole("button", { name: "Send the offer" }).click();
}

async function sound(page: Page) {
  await page.addStyleTag({ content: "body { overflow-x: visible !important }" });
  for (const width of [375, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth), `${page.url()} at ${width}`).toBeLessThanOrEqual(0);
  }
  await page.waitForTimeout(300);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${page.url()} ${v.id}: ${v.nodes.map((n) => n.html).join(" | ")}`)).toEqual([]);
}

test.describe.configure({ mode: "serial" });
let office: Page;
test.beforeAll(async ({ browser }) => {
  office = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "office" } })).newPage();
});

test("staff pages open only with a password, a code and a role", async ({ browser }) => {
  const stranger = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "stranger" } })).newPage();
  await signIn(stranger, staff.nobody);
  await expect(stranger.getByText("not set up for staff")).toBeVisible();
  await stranger.goto("/staff/vehicles");
  await expect(stranger).toHaveURL(/sign-in/);

  const half = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": "half" } })).newPage();
  await half.goto("/staff/sign-in");
  await half.getByLabel("Email").fill(staff.dispatcher.email);
  await half.getByLabel("Password").fill("wrong");
  await half.getByRole("button", { name: "Sign in" }).click();
  await expect(half.getByText("did not match")).toBeVisible();
  await half.getByLabel("Password").fill(staff.dispatcher.password);
  await half.getByRole("button", { name: "Sign in" }).click();
  await expect(half.getByRole("heading", { level: 1, name: "One more step" })).toBeVisible();
  await half.goto("/staff"); // a password alone is not enough
  await expect(half).toHaveURL(/verify/);

  await signIn(office, staff.admin);
  await expect(office.getByRole("heading", { level: 1 })).toHaveText("Nothing to answer");
});

test("an administrator adds a car, and an example car cannot be offered", async () => {
  await office.goto("/staff/vehicles");
  for (const [name, demo] of [["Test SUV", false], ["Example SUV", true]] as const) {
    const form = office.getByRole("form", { name: "Add a car" });
    await form.getByLabel("Name customers will see").fill(name);
    await form.getByLabel("Type").selectOption("luxury-suvs");
    await form.getByLabel("State").selectOption("published");
    await form.getByLabel("Passengers").fill("4");
    await form.getByLabel("Large cases").fill("4");
    await form.getByLabel("Council vehicle licence number").fill("PH-TEST-1");
    await form.getByLabel("Licence ends").fill(`${year + 1}-12-31`);
    await form.getByLabel("Insurance ends").fill(`${year + 1}-12-31`);
    await form.getByLabel("Example only").setChecked(demo);
    await form.getByRole("button", { name: "Save" }).click();
    await expect(office.locator("li").filter({ hasText: name }).first()).toBeVisible();
  }
  await sound(office);
});

test("a request is priced, paid and booked", async ({ browser }) => {
  const { page, reference, id } = await send(browser, "one@example.com", "01", "<b>Hello</b>");
  await sound(page);
  await expect.poll(async () => (await emailsTo("one@example.com")).length).toBe(1);
  expect(await emailsTo("staff@example.com")).toHaveLength(1);

  await office.goto("/staff");
  await expect(office.getByRole("heading", { level: 1 })).toHaveText("1 request to answer");
  await sound(office);
  await office.goto(`/staff/bookings/${id}`);
  await expect(office.locator("#vehicle option", { hasText: "Example SUV" })).toHaveCount(0);
  await sound(office);
  await office.locator("#vehicle").selectOption({ label: "Test SUV" });
  await office.getByLabel("Full price").fill("100");
  await office.getByLabel("To pay now").fill("200");
  await office.locator("#busyTime").fill("17:00");
  await office.getByRole("button", { name: "Send the offer" }).click();
  await expect(office.getByText("cannot be more than the full price")).toBeVisible();
  await expect(office.getByLabel("Full price")).toHaveValue("100"); // nothing typed is lost
  await offer(office, id);
  await expect(office.getByText("Waiting for payment").first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByText("£400")).not.toHaveCount(0);
  await sound(page);
  await page.getByRole("button", { name: "Pay deposit of £100.50" }).click();
  await expect(page.getByRole("heading")).toHaveText("10050"); // the amount Stripe was told, in pence
  const session = page.url().split("/").pop()!;

  // Coming back proves nothing until Stripe has told us.
  await page.goto(`${services}/pay/${session}/done?quiet`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Checking your payment");
  expect(await tell(session, {}, "whsec_wrong")).toBe(400);
  expect(await tell(session, { payment_status: "unpaid" })).toBe(200);
  expect((await sql(`select status from public.bookings where id = '${id}'`))[0]!.status).toBe("awaiting_payment");
  expect(await tell(session)).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You are booked", { timeout: 10_000 }); // by itself
  await sound(page);
  expect(await tell(session)).toBe(200); // Stripe repeats itself
  await expect.poll(async () => (await emailsTo("one@example.com")).map((e) => e.subject)).toEqual([
    `We have your request ${reference}`, `Your car is ready to book, ${reference}`, `You are booked, ${reference}`]);
  expect((await state()).refunds).toEqual([]);
});

test("two people cannot get the same car, and a late payment goes back", async ({ browser }) => {
  const a = await send(browser, "two@example.com", "02");
  const b = await send(browser, "three@example.com", "02");
  await offer(office, a.id);
  await expect(office.getByText("Waiting for payment").first()).toBeVisible();
  await offer(office, b.id);
  await expect(office.getByText("already has a journey or an offer")).toBeVisible();

  // The first customer opens the payment page, then lets the time run out.
  await a.page.reload();
  await a.page.getByRole("button", { name: /Pay deposit/ }).click();
  await expect(a.page).toHaveURL(/\/pay\//);
  await sql(`update public.bookings set offer_expires_at = now() - interval '1 hour' where id = '${a.id}'; update public.vehicle_blocks set held_until = now() - interval '1 minute' where booking_id = '${a.id}'`);
  await offer(office, b.id);
  await expect(office.getByText("Waiting for payment").first()).toBeVisible();

  await a.page.getByRole("link", { name: "Pay" }).click();
  await expect(a.page.getByRole("heading", { level: 1 })).toHaveText("Your payment came too late");
  await expect(a.page.getByText("being sent back to your card")).toBeVisible();
  expect((await state()).refunds).toHaveLength(1);
  // The customer hears "returned" only when Stripe has finished, and staff hear if it fails after all.
  const [owed] = await sql(`select id, refund_id, status from public.payments where booking_id = '${a.id}'`);
  expect(owed!.status).toBe("refund_due");
  const refund = { id: owed!.refund_id, object: "refund", metadata: { payment_id: owed!.id } };
  expect((await emailsTo("two@example.com")).some((e) => e.subject.includes("sent money back"))).toBe(false);
  expect(await tell("x", { ...refund, status: "succeeded" }, undefined, "refund.updated")).toBe(200);
  await expect.poll(async () => (await emailsTo("two@example.com")).some((e) => e.subject.includes("sent money back"))).toBe(true);
  expect(await tell("x", { ...refund, status: "failed" }, undefined, "refund.failed")).toBe(200);
  await expect.poll(async () => (await emailsTo("staff@example.com")).some((e) => e.subject.includes("Refund failed"))).toBe(true);
  await b.page.reload();
  await b.page.getByRole("button", { name: /Pay deposit/ }).click();
  await b.page.getByRole("link", { name: "Pay" }).click();
  await expect(b.page.getByRole("heading", { level: 1 })).toHaveText("You are booked");
});

test("a booking opens only with its own private link", async ({ browser }) => {
  const { page, reference } = await send(browser, "four@example.com", "03");
  const other = await (await browser.newContext()).newPage();
  await other.goto(`/booking/${reference}`);
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("Open the link in your email");
  await expect(other.getByText("Test Street")).toHaveCount(0);
  await expect.poll(async () => (await emailsTo("four@example.com")).length).toBe(1);
  const link = /http\S+/.exec((await emailsTo("four@example.com"))[0]!.text)![0];
  const [, , , , , token] = link.split("/");
  await other.goto(link.replace(token!, `A${token!.slice(1)}`));
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("Open the link in your email");
  await other.goto(link);
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("We have your request");
  expect(other.url()).toBe(`http://localhost:${ports.site}/booking/${reference}`); // the key has left the address bar

  await page.getByText("Cancel this request").click();
  await page.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This request is cancelled");
});

test("a declined customer is told, with the message", async ({ browser }) => {
  const { page, id } = await send(browser, "five@example.com", "04");
  await office.goto(`/staff/bookings/${id}`);
  await office.getByText("Decline this request").click();
  await office.locator("#decline-message").fill("We are closed that day.");
  await office.getByRole("button", { name: "Decline and tell" }).click();
  await expect(office.getByText("Declined").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("We cannot take this journey");
  await expect(page.getByText("We are closed that day.")).toBeVisible();
  await sound(page);
});

/** Opens the one-time link in an email, chooses a password and sets up the phone code. */
async function accept(browser: Browser, email: string) {
  await expect.poll(async () => (await emailsTo(email)).length).toBeGreaterThan(0);
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-real-ip": email } })).newPage();
  const link = /http\S+/.exec((await emailsTo(email)).find((e) => e.subject.includes("work account"))!.text)![0];
  await page.goto(link);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.locator("#password").fill("made-up-words-for-tests-1");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.getByRole("button", { name: "Set up two-step sign-in" }).click();
  await page.getByLabel("6-number code").fill(code((await page.getByTestId("secret").textContent())!));
  await page.getByRole("button", { name: "Continue" }).click();
  // The link has been used, so it cannot open the account again.
  const again = await (await browser.newContext({ extraHTTPHeaders: { "x-real-ip": `again-${email}` } })).newPage();
  await again.goto(link);
  await again.getByRole("button", { name: "Continue" }).click();
  await expect(again.getByText("has been used or has ended")).toBeVisible();
  return page;
}

test("a chauffeur and a partner join, and each sees only their own work", async ({ browser }) => {
  test.setTimeout(120_000);
  await office.goto("/staff/partners");
  await office.locator("#new-name").fill("Test Partner");
  await office.getByLabel("Their share").fill("72.5");
  await office.getByRole("button", { name: "Save" }).click();
  await expect(office.getByText("Earns 72.5%")).toBeVisible();
  await sound(office);

  await office.goto("/staff/vehicles");
  const car = office.locator("li").filter({ hasText: "Test SUV" }).first();
  await car.getByText("Change Test SUV").click();
  await car.getByLabel("Owned by").selectOption({ label: "Test Partner" });
  await car.getByLabel("Registration").fill("te57 car");
  await car.getByRole("form", { name: "Change Test SUV" }).getByRole("button", { name: "Save" }).click();
  await expect(office.getByText("from Test Partner")).toBeVisible();

  await office.goto("/staff/chauffeurs");
  const form = office.getByRole("form", { name: "Add a chauffeur" });
  await form.getByLabel("Name customers will see").fill("Test Chauffeur");
  await form.getByLabel("Phone").fill("029 2000 0001");
  await form.getByLabel("Email").fill("chauffeur@example.com");
  await form.getByLabel("Council driver licence number").fill("D-TEST-1");
  await form.getByLabel("Licence ends").fill(`${year + 1}-12-31`);
  await form.getByLabel("Test SUV").check();
  await form.getByRole("button", { name: "Save" }).click();
  await expect(office.getByText("Drives: Test SUV")).toBeVisible();
  await sound(office);

  for (const [email, job] of [["chauffeur@example.com", "Chauffeur: Test Chauffeur"], ["partner@example.com", "Partner: Test Partner"]] as const) {
    await office.goto("/staff/people");
    await office.getByLabel("Their email").fill(email);
    await office.getByLabel("What they do").selectOption({ label: job });
    await office.getByRole("button", { name: "Send the invitation" }).click();
    await expect(office.getByText("Saved.")).toBeVisible();
  }
  await sound(office);

  const driver = await accept(browser, "chauffeur@example.com");
  await expect(driver.getByRole("heading", { level: 1 })).toHaveText("No journeys yet");
  const partner = await accept(browser, "partner@example.com");
  await expect(partner.getByRole("heading", { level: 1 })).toHaveText("Test Partner");
  for (const path of ["/staff", "/staff/people", "/staff/vehicles", "/driver"]) { await partner.goto(path); await expect(partner).toHaveURL(/\/partner$/); }
  await driver.goto("/staff/history");
  await expect(driver).toHaveURL(/\/driver$/);

  // A paid booking gets a chauffeur.
  const c = await send(browser, "six@example.com", "06", "Please bring water");
  await office.goto(`/staff/bookings/${c.id}`);
  await offer(office, c.id);
  await expect(office.getByText("Waiting for payment").first()).toBeVisible();
  await c.page.reload();
  await c.page.getByRole("button", { name: /Pay deposit/ }).click();
  await c.page.getByRole("link", { name: "Pay" }).click();
  await expect(c.page.getByRole("heading", { level: 1 })).toHaveText("You are booked");
  await office.reload();
  await office.locator("#driver").selectOption({ label: "Test Chauffeur" });
  await office.getByRole("button", { name: "Assign and tell everyone" }).click();
  await expect(office.getByText("Chauffeur assigned").first()).toBeVisible();
  await sound(office);
  await expect.poll(async () => (await emailsTo("chauffeur@example.com")).some((e) => e.subject.includes(c.reference))).toBe(true);
  await c.page.reload();
  await expect(c.page.getByText("TE57 CAR")).toBeVisible();
  await expect(c.page.getByText("Test Chauffeur will be your chauffeur")).toBeVisible();

  await driver.reload();
  await expect(driver.getByText("Please bring water").first()).toBeVisible();
  await expect(driver.getByText("£")).toHaveCount(0);
  await expect(driver.getByText("six@example.com")).toHaveCount(0);
  await sound(driver);
  await driver.getByRole("button", { name: "Start journey" }).click();
  await expect(driver.getByText("too early")).toBeVisible();
  await sql(`update public.bookings set pickup_at = now() + interval '1 hour' where id = '${c.id}'`);
  await driver.getByRole("button", { name: "Start journey" }).click();
  await expect(driver.getByText("On the road now")).toBeVisible();
  await driver.getByRole("button", { name: "Finish journey" }).click();
  await expect(driver.getByRole("heading", { level: 1 })).toHaveText("No journeys yet");

  await partner.reload();
  await expect(partner.getByText("£290").first()).toBeVisible(); // 72.5% of £400
  await expect(partner.getByText(/Test Person|Test Street|six@example/)).toHaveCount(0);
  await sound(partner);

  await office.goto("/staff/history");
  await expect(office.getByText(`assigned a chauffeur to ${c.reference}`)).toBeVisible();
  await sound(office);

  // Taking away access works at once, not when the sign-in runs out.
  await office.goto("/staff/people");
  await office.getByText("Take away access from partner@example.com").click();
  await office.getByRole("button", { name: "Yes, take away access" }).click();
  await expect(office.getByText("Saved.")).toBeVisible();
  await partner.goto("/partner");
  await expect(partner.getByText("not set up for staff")).toBeVisible();
});

test("the office cancels a paid booking and sends back part of the money", async ({ browser }) => {
  const c = await send(browser, "seven@example.com", "07");
  await offer(office, c.id);
  await expect(office.getByText("Waiting for payment").first()).toBeVisible();
  await c.page.reload();
  await c.page.getByRole("button", { name: /Pay deposit/ }).click();
  await c.page.getByRole("link", { name: "Pay" }).click();
  await expect(c.page.getByRole("heading", { level: 1 })).toHaveText("You are booked");
  await office.reload();
  await office.getByText("Cancel this booking").click();
  const form = office.getByRole("form", { name: "Cancel" });
  await form.getByLabel("Message to the customer").fill("The road is closed.");
  await form.getByLabel("I am sure").check();
  await form.getByLabel("Send back").fill("500");
  await form.getByRole("button", { name: "Cancel the booking" }).click();
  await expect(form.getByText("more than the customer paid")).toBeVisible();
  await form.getByLabel("Send back").fill("60.25");
  await form.getByRole("button", { name: "Cancel the booking" }).click();
  await expect(office.getByText("£60.25 being returned by Stripe")).toBeVisible();
  await expect.poll(async () => (await state()).refunds.length).toBe(2);
  expect((await state()).refunds[1]).toContain("amount=6025");
  await c.page.reload();
  await expect(c.page.getByRole("heading", { level: 1 })).toHaveText("This journey is cancelled");
  await expect(c.page.getByText("In total, £60.25 goes back")).toBeVisible();
  await expect(c.page.getByText("The road is closed.")).toBeVisible();
});

test("a customer sees all their bookings from an emailed link that works once", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, extraHTTPHeaders: { "x-real-ip": "customer" } })).newPage();
  const ask = async (email: string) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a link" }).click();
    await expect(page.getByText("If we have bookings for that address")).toBeVisible();
  };
  await page.goto("/account");
  await expect(page).toHaveURL(/login/);
  await sound(page);
  await ask("never-booked@example.com");
  await ask("ONE@example.com");
  const links = async () => (await state()).emails.filter((e) => e.subject === "See your bookings");
  await expect.poll(async () => (await links()).length).toBe(1); // nothing went to the stranger
  const link = /http\S+/.exec((await links())[0]!.text)![0];
  await page.goto(link);
  await page.getByRole("button", { name: "See my bookings" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your bookings");
  await sound(page);
  await expect(page.locator("li a[href^='/booking/']")).toHaveCount(1);
  await page.locator("li a[href^='/booking/']").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("You are booked");

  const [other] = await sql("select reference from public.bookings where email = 'two@example.com'");
  await page.goto(`/booking/${other!.reference}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Open the link in your email");
  const thief = await (await browser.newContext()).newPage();
  await thief.goto(link);
  await thief.getByRole("button", { name: "See my bookings" }).click();
  await expect(thief.getByText("has been used or has ended")).toBeVisible();
});

test("the timer needs its key", async ({ request }) => {
  expect((await request.get("/api/jobs")).status()).toBe(401);
  expect((await request.get("/api/jobs", { headers: { authorization: "Bearer undefined" } })).status()).toBe(401);
});
