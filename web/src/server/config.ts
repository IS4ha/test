import "server-only";
import { z } from "zod";
import { site } from "@/config/site";

const text = z.string().trim().min(1).optional().catch(undefined);
const env = z.object({
  BOOKINGS_OPEN: text, SITE_URL: text, LINK_SECRET: text, CRON_SECRET: text,
  SUPABASE_URL: text, SUPABASE_PUBLISHABLE_KEY: text, SUPABASE_SECRET_KEY: text,
  STRIPE_SECRET_KEY: text, STRIPE_WEBHOOK_SECRET: text,
  RESEND_API_KEY: text, EMAIL_FROM: text, STAFF_EMAIL: text, TEST_SERVICES_URL: text,
});

/**
 * Settings come from the hosting service, never from the repository.
 * With none of them set, the site is the preview: nothing is sent or stored.
 * Read on every call, so a test can change them.
 */
export function config() {
  const e = env.parse(process.env);
  const strong = (s?: string) => (s && s.length >= 32 ? s : undefined);
  const siteUrl = e.SITE_URL?.replace(/\/+$/, "");
  const linkSecret = strong(e.LINK_SECRET);
  const supabase = e.SUPABASE_URL && e.SUPABASE_SECRET_KEY && e.SUPABASE_PUBLISHABLE_KEY
    ? { url: e.SUPABASE_URL, secretKey: e.SUPABASE_SECRET_KEY, publishableKey: e.SUPABASE_PUBLISHABLE_KEY } : null;
  // While the site is a preview it can only ever take pretend money.
  const testKey = e.STRIPE_SECRET_KEY?.startsWith("sk_test_") || e.STRIPE_SECRET_KEY?.startsWith("rk_test_");
  const stripe = e.STRIPE_SECRET_KEY && e.STRIPE_WEBHOOK_SECRET && (testKey || !site.preview)
    ? { secretKey: e.STRIPE_SECRET_KEY, webhookSecret: e.STRIPE_WEBHOOK_SECRET, live: !testKey } : null;
  const email = e.RESEND_API_KEY && e.EMAIL_FROM && e.STAFF_EMAIL
    ? { key: e.RESEND_API_KEY, from: e.EMAIL_FROM, staff: e.STAFF_EMAIL } : null;
  const ready = Boolean(siteUrl && linkSecret && supabase);
  return {
    siteUrl, linkSecret, supabase, stripe, email,
    cronSecret: strong(e.CRON_SECRET),
    /** Requests need somewhere to be kept, and the owner's switch. */
    open: ready && e.BOOKINGS_OPEN === "true",
    staffReady: ready,
    /** Stand-ins for Stripe and Resend in the browser tests. Works on this computer only. */
    testServices: siteUrl && new URL(siteUrl).hostname === "localhost" ? e.TEST_SERVICES_URL : undefined,
  };
}
