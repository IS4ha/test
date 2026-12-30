/**
 * The whole booking system on this computer, for the browser tests:
 * a real Postgres, Supabase's own sign-in (GoTrue) and data (PostgREST)
 * services in Docker, stand-ins for Stripe and Resend, and the built website.
 * Everything here is made up. No outside account is used.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";
import { freshDatabase } from "./database.ts";
import { ports, staff } from "./stack-info.ts";

const secret = randomBytes(32).toString("hex");
const keys = { publishable: "sb_publishable_test", secret: `sb_secret_${randomUUID()}`, webhook: `whsec_${randomUUID()}` };
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function jwt(role: string) {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ role, aud: "authenticated", iat: 1, exp: 4102444800 })}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
const docker = (...args: string[]) => execFileSync("docker", args, { stdio: ["ignore", "ignore", "inherit"] });
const remove = () => { for (const n of ["supertaxi-test-auth", "supertaxi-test-rest"]) try { execFileSync("docker", ["rm", "-f", n], { stdio: "ignore" }); } catch {} };
async function ready(url: string) {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).status < 500) return; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`${url} did not start`);
}

remove();
const { sql, url } = await freshDatabase("supertaxi_stack", async (db, address) => {
  await db.unsafe(`do $$ begin
    if not exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then create role supabase_auth_admin login createrole noinherit; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticator') then create role authenticator login noinherit; end if; end $$;
    alter role supabase_auth_admin set search_path = auth; alter schema auth owner to supabase_auth_admin;
    grant create on database supertaxi_stack to supabase_auth_admin;
    grant anon, authenticated, service_role to authenticator;`);
  const as = new URL(address); as.username = "supabase_auth_admin";
  const env = {
    GOTRUE_DB_DRIVER: "postgres", GOTRUE_DB_DATABASE_URL: `${as}?sslmode=disable`, GOTRUE_API_HOST: "127.0.0.1", PORT: String(ports.auth), GOTRUE_API_PORT: String(ports.auth),
    API_EXTERNAL_URL: `http://127.0.0.1:${ports.services}/auth/v1`, GOTRUE_SITE_URL: `http://localhost:${ports.site}`, GOTRUE_JWT_SECRET: secret, GOTRUE_JWT_AUD: "authenticated",
    GOTRUE_JWT_ADMIN_ROLES: "service_role", GOTRUE_DISABLE_SIGNUP: "true", GOTRUE_EXTERNAL_EMAIL_ENABLED: "true",
    GOTRUE_MFA_TOTP_ENROLL_ENABLED: "true", GOTRUE_MFA_TOTP_VERIFY_ENABLED: "true",
  };
  docker("run", "-d", "--name", "supertaxi-test-auth", "--network", "host", ...Object.entries(env).flatMap(([k, v]) => ["-e", `${k}=${v}`]), "supabase/gotrue:v2.180.0");
  await ready(`http://127.0.0.1:${ports.auth}/health`);
});
const rest = new URL(url); rest.username = "authenticator";
docker("run", "-d", "--name", "supertaxi-test-rest", "--network", "host", "-e", `PGRST_DB_URI=${rest}`, "-e", "PGRST_DB_SCHEMAS=public", "-e", "PGRST_DB_ANON_ROLE=anon",
  "-e", `PGRST_JWT_SECRET=${secret}`, "-e", "PGRST_SERVER_HOST=127.0.0.1", "-e", `PGRST_SERVER_PORT=${ports.rest}`, "postgrest/postgrest:v13.0.5");
await ready(`http://127.0.0.1:${ports.rest}/`);

for (const [role, person] of Object.entries(staff)) {
  const res = await fetch(`http://127.0.0.1:${ports.auth}/admin/users`, {
    method: "POST", headers: { Authorization: `Bearer ${jwt("service_role")}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email: person.email, password: person.password, email_confirm: true }),
  });
  if (!res.ok) throw new Error(await res.text());
  const { id } = await res.json() as { id: string };
  if (role !== "nobody") await sql`insert into public.user_roles (user_id, role) values (${id}, ${role}::public.app_role)`;
}

/* ---------- Supabase's front door, Stripe and Resend ---------- */

const read = async (req: IncomingMessage) => { const parts: Buffer[] = []; for await (const c of req) parts.push(c as Buffer); return Buffer.concat(parts); };
const emails: Record<string, unknown>[] = [];
const refunds: string[] = [];
const sessions = new Map<string, URLSearchParams>();

/** Sends the message Stripe would send, signed the way Stripe signs. */
async function tellSite(id: string, change: Record<string, unknown> = {}, sign = keys.webhook, type = "checkout.session.completed") {
  const form = sessions.get(id) ?? new URLSearchParams();
  const body = JSON.stringify({
    id: `evt_${randomUUID()}`, object: "event", type, livemode: false,
    data: { object: { id, object: "checkout.session", payment_status: "paid", payment_intent: `pi_${id}`, currency: form.get("line_items[0][price_data][currency]"),
      amount_total: Number(form.get("line_items[0][price_data][unit_amount]")), metadata: { booking_id: form.get("metadata[booking_id]") }, ...change } },
  });
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", sign).update(`${t}.${body}`).digest("hex");
  return (await fetch(`http://localhost:${ports.site}/api/stripe/webhook`, { method: "POST", headers: { "stripe-signature": `t=${t},v1=${v1}` }, body })).status;
}

createServer(async (req, res) => {
  const at = new URL(req.url!, "http://x");
  const body = await read(req);
  const json = (o: unknown, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(o)); };
  const service = at.pathname.startsWith("/auth/v1") ? ports.auth : at.pathname.startsWith("/rest/v1") ? ports.rest : null;
  if (service) {
    // Supabase swaps its short keys for signed ones here, and refuses unknown keys.
    const key = String(req.headers.apikey ?? "");
    if (key !== keys.secret && key !== keys.publishable) return json({ message: "Invalid API key" }, 401);
    const bearer = String(req.headers.authorization ?? "").replace("Bearer ", "");
    const token = bearer && bearer !== key ? bearer : jwt(key === keys.secret ? "service_role" : "anon");
    const headers: Record<string, string> = { Authorization: `Bearer ${token}` };
    for (const h of ["content-type", "accept", "prefer", "x-supabase-api-version"]) if (req.headers[h]) headers[h] = String(req.headers[h]);
    const answer = await fetch(`http://127.0.0.1:${service}${at.pathname.replace(/^\/(auth|rest)\/v1/, "")}${at.search}`, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method!) ? undefined : body });
    res.writeHead(answer.status, { "Content-Type": answer.headers.get("content-type") ?? "application/json" });
    return res.end(Buffer.from(await answer.arrayBuffer()));
  }
  if (at.pathname === "/v1/checkout/sessions") {
    const id = `cs_test_${randomUUID()}`;
    sessions.set(id, new URLSearchParams(body.toString()));
    return json({ id, object: "checkout.session", url: `http://localhost:${ports.services}/pay/${id}` });
  }
  if (at.pathname === "/v1/refunds") {
    const intent = new URLSearchParams(body.toString()).get("payment_intent")!;
    refunds.push(body.toString());
    // Card refunds can wait at Stripe. The tests decide how each one ends.
    return json({ id: `re_${intent}`, object: "refund", status: "pending" });
  }
  if (at.pathname === "/emails") { emails.push({ ...JSON.parse(body.toString()), key: req.headers["idempotency-key"] }); return json({ id: randomUUID() }); }
  const [, , id, action] = at.pathname.split("/");
  if (at.pathname.startsWith("/pay/") && id) {
    const form = sessions.get(id)!;
    if (action !== "done") { res.writeHead(200, { "Content-Type": "text/html" }); return res.end(`<title>Pretend Stripe</title><h1>${form.get("line_items[0][price_data][unit_amount]")}</h1><a href="/pay/${id}/done">Pay</a>`); }
    if (!at.searchParams.has("quiet")) await tellSite(id);
    res.writeHead(303, { Location: form.get("success_url")! });
    return res.end();
  }
  if (at.pathname === "/test/state") return json({ emails, refunds });
  if (at.pathname === "/test/tell") { const i = JSON.parse(body.toString()); return json({ status: await tellSite(i.id, i.change, i.sign, i.type) }); }
  if (at.pathname === "/test/sql") return json(await sql.unsafe(body.toString()));
  json({}, 404);
}).listen(ports.services);

const site = spawn("npx", ["next", "start", "-p", String(ports.site)], {
  stdio: "inherit", detached: true,
  env: {
    ...process.env, BOOKINGS_OPEN: "true", SITE_URL: `http://localhost:${ports.site}`, LINK_SECRET: secret, CRON_SECRET: secret, SUPABASE_URL: `http://127.0.0.1:${ports.services}`,
    SUPABASE_PUBLISHABLE_KEY: keys.publishable, SUPABASE_SECRET_KEY: keys.secret, STRIPE_SECRET_KEY: "sk_test_pretend", STRIPE_WEBHOOK_SECRET: keys.webhook,
    RESEND_API_KEY: "pretend", EMAIL_FROM: "SuperTaxi <test@example.com>", STAFF_EMAIL: "staff@example.com", TEST_SERVICES_URL: `http://127.0.0.1:${ports.services}`,
  },
});
const stop = () => { remove(); try { process.kill(-site.pid!); } catch {} process.exit(); };
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
