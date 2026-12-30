import "server-only";
import { site } from "@/config/site";
import { journeyRows, money, ukTime } from "@/features/booking/words";
import { config } from "./config";
import { type CustomerBooking, db } from "./db";
import { makeToken } from "./links";

type Email = { to: "customer" | "staff"; subject: string; lines: string[]; button?: string };

/** What each email says, or null when it is no longer true and should not go out. */
export function writeEmail(kind: string, b: CustomerBooking): Email | null {
  const ref = b.reference;
  const own = b.staff_message ? [b.staff_message] : [];
  switch (kind.split(":")[0]) { // Payment emails carry the payment's id after a colon.
    case "request_received":
      return { to: "customer", subject: `We have your request ${ref}`, button: "See your request",
        lines: ["Thank you. A person will check the car, the driver and the price, then write to you.", "Nothing is booked yet and you have paid nothing."] };
    case "offer_ready":
      if (!b.can_pay) return null;
      return { to: "customer", subject: `Your car is ready to book, ${ref}`, button: "See the price and pay",
        lines: [`We can take this journey for ${money(b.total_pence!)}.`, `Pay ${money(b.deposit_pence!)} by ${ukTime(b.offer_expires_at!)} to book it. The car is held for you until then.`, ...own] };
    case "confirmed":
      if (b.status === "cancelled") return null;
      return { to: "customer", subject: `You are booked, ${ref}`, button: "See your booking",
        lines: [`Your payment of ${money(b.deposit_pence!)} has arrived and the car is yours.`, "We will send your chauffeur's name before the journey."] };
    case "declined":
      return { to: "customer", subject: `About your request ${ref}`, lines: ["We are sorry, we cannot take this journey. You have paid nothing.", ...own] };
    case "expired":
      if (b.status !== "expired") return null;
      return { to: "customer", subject: `The car is no longer held, ${ref}`, button: "See your request", lines: ["The payment did not arrive in time, so the car was released.", "You can send the request again at any time."] };
    case "cancelled":
      return { to: "customer", subject: `Your request ${ref} is cancelled`, lines: ["As you asked, we have cancelled this request."] };
    case "refunded":
      return { to: "customer", subject: `We have returned a payment, ${ref}`, button: "See your booking",
        lines: ["A payment arrived that we could not use, so we have sent all of it back to your card. Banks can take several days to show it.",
          b.status === "confirmed" ? "Your booking itself is safe and has not changed." : "This journey is not booked."] };
    case "staff_new_request":
      return { to: "staff", subject: `New request ${ref}`, button: "Answer it", lines: ["A new journey request is waiting for an answer."] };
    case "staff_refund_due":
      return { to: "staff", subject: `Payment being returned, ${ref}`, button: "Open the booking",
        lines: ["A payment arrived that could not be used: the car had gone, the booking had ended, or it was paid twice.", "The website returns it automatically. You will get another email if the refund fails."] };
    case "staff_refund_failed":
      return { to: "staff", subject: `Refund failed, ${ref}: please act`, button: "Open the booking",
        lines: ["Stripe could not return a payment, so this customer is still owed money.", "Open Stripe, find the payment and arrange to return it another way."] };
    default:
      return null;
  }
}

const safe = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderEmail(email: Email, b: CustomerBooking, link: string) {
  const lines = site.preview ? ["This is a test website, so this is not a real booking.", ...email.lines] : email.lines;
  const rows = journeyRows(b);
  const button = email.button ? `<p style="margin:28px 0"><a href="${safe(link)}" style="background:#080808;color:#f3f0e9;padding:16px 28px;text-decoration:none;font-weight:600;display:inline-block">${safe(email.button)}</a></p>` : "";
  return {
    text: [...lines, ...(email.button ? [`${email.button}: ${link}`] : []), rows.map(([k, v]) => `${k}: ${v}`).join("\n"), site.name].join("\n\n"),
    html: `<!doctype html><html lang="en-GB"><body style="margin:0;background:#f3f0e9;color:#080808;font:16px/1.6 Arial,sans-serif"><div style="max-width:560px;margin:auto;padding:40px 24px">
<p style="letter-spacing:.2em;font-size:18px">${safe(site.wordmark)}</p>${lines.map((l) => `<p>${safe(l).replaceAll("\n", "<br>")}</p>`).join("")}${button}
<table style="border-top:1px solid #c6a66b;width:100%;margin-top:28px">${rows.map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#55524b;vertical-align:top">${safe(k)}</td><td style="padding:6px 0">${safe(v)}</td></tr>`).join("")}</table></div></body></html>`,
  };
}

/** Sends what is waiting. Safe to run at the same time as itself: each email is handed out once. */
export async function sendWaitingEmails(): Promise<void> {
  const { email: settings, siteUrl, linkSecret, testServices } = config();
  if (!settings || !siteUrl || !linkSecret) return; // They wait in the queue until email is connected.
  for (const { id, kind, booking } of await db.claimEmails(10)) {
    let problem: string | null = null;
    try {
      const email = writeEmail(kind, booking);
      if (email) {
        const link = email.to === "staff" ? `${siteUrl}/staff/bookings/${booking.id}` : `${siteUrl}/booking/open/${makeToken(booking.id, booking.link_until, linkSecret)}`;
        const res = await fetch(`${testServices ?? "https://api.resend.com"}/emails`, {
          method: "POST",
          // Resend drops a repeat with the same key, so a retry cannot send twice.
          headers: { Authorization: `Bearer ${settings.key}`, "Content-Type": "application/json", "Idempotency-Key": id },
          body: JSON.stringify({ from: settings.from, to: [email.to === "staff" ? settings.staff : booking.email], subject: email.subject, ...renderEmail(email, booking, link) }),
          signal: AbortSignal.timeout(10_000),
        });
        if (!res.ok) problem = `Email service answered ${res.status}`;
      }
    } catch (e) {
      problem = e instanceof Error ? e.name : "Unknown problem";
    }
    await db.finishEmail(id, problem);
  }
}

/** The regular tidy-up. Also runs after each action, so customers do not wait for the clock. */
export async function runJobs(): Promise<void> {
  try {
    await db.expireOffers();
    await sendWaitingEmails();
  } catch (e) {
    console.error("Background work failed", e instanceof Error ? e.message : "");
  }
}
