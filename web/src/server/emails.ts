import "server-only";
import { randomUUID } from "node:crypto";
import { site } from "@/config/site";
import { isBooked } from "@/features/booking/status";
import { journeyRows, money, ukTime } from "@/features/booking/words";
import { config } from "./config";
import { type CustomerBooking, db } from "./db";
import { makeToken } from "./links";

type Email = { to: "customer" | "staff" | "driver"; subject: string; lines: string[]; button?: string };

/** What each email says, or null when it is no longer true and should not go out. */
export function writeEmail(kind: string, b: CustomerBooking, refund: number | null): Email | null {
  const ref = b.reference;
  const name = kind.split(":")[0]!; // Some kinds carry an id after a colon
  const own = b.staff_message ? [b.staff_message] : [];
  switch (name) {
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
    case "chauffeur_assigned":
      if (b.status !== "assigned") return null;
      return { to: "customer", subject: `Your chauffeur, ${ref}`, button: "See your booking",
        lines: [`${b.driver_name} will be your chauffeur, driving the ${b.vehicle_name}${b.registration ? `, registration ${b.registration}` : ""}.`] };
    case "cancelled_by_staff":
      return { to: "customer", subject: `Your booking ${ref} is cancelled`,
        lines: ["We have cancelled this journey, so no car will come.", ...(refund ? [`We are sending ${money(refund)} back to your card.`] : []), ...(b.cancel_message ? [b.cancel_message] : [])] };
    case "driver_job":
      if (b.status !== "assigned") return null;
      return { to: "driver", subject: `New journey ${ref}, ${ukTime(b.pickup_at)}`, button: "See your journeys", lines: ["The office has given you a journey. The customer's details are on your page."] };
    case "driver_removed":
      return { to: "driver", subject: `Journey ${ref} is no longer yours`, button: "See your journeys", lines: ["The journey was cancelled or given to someone else. You do not need to do anything."] };
    case "declined":
      return { to: "customer", subject: `About your request ${ref}`, lines: ["We are sorry, we cannot take this journey. You have paid nothing.", ...own] };
    case "expired":
      if (b.status !== "expired") return null;
      return { to: "customer", subject: `The car is no longer held, ${ref}`, button: "See your request", lines: ["The payment did not arrive in time, so the car was released.", "You can send the request again at any time."] };
    case "cancelled":
      return { to: "customer", subject: `Your request ${ref} is cancelled`, lines: ["As you asked, we have cancelled this request."] };
    case "refunded":
      if (!refund) return null;
      return { to: "customer", subject: `We have sent money back to you, ${ref}`, button: "See your booking",
        lines: [`We have returned ${money(refund)} to your card. Banks can take several days to show it.`,
          isBooked(b.status) ? "Your booking itself is safe and has not changed." : "This journey is not booked."] };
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

/** The email as plain text and as a simple page. Everything put in it is made safe first. */
function render(allLines: string[], rows: [string, string][], button?: { label: string; link: string }) {
  const lines = site.preview ? ["This is a test website, so this is not a real booking.", ...allLines] : allLines;
  const link = button ? `<p style="margin:28px 0"><a href="${safe(button.link)}" style="background:#080808;color:#f3f0e9;padding:16px 28px;text-decoration:none;font-weight:600;display:inline-block">${safe(button.label)}</a></p>` : "";
  return {
    text: [...lines, ...(button ? [`${button.label}: ${button.link}`] : []), ...(rows.length ? [rows.map(([k, v]) => `${k}: ${v}`).join("\n")] : []), site.name].join("\n\n"),
    html: `<!doctype html><html lang="en-GB"><body style="margin:0;background:#f3f0e9;color:#080808;font:16px/1.6 Arial,sans-serif"><div style="max-width:560px;margin:auto;padding:40px 24px">
<p style="letter-spacing:.2em;font-size:18px">${safe(site.wordmark)}</p>${lines.map((l) => `<p>${safe(l).replaceAll("\n", "<br>")}</p>`).join("")}${link}
${rows.length ? `<table style="border-top:1px solid #c6a66b;width:100%;margin-top:28px">${rows.map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#55524b;vertical-align:top">${safe(k)}</td><td style="padding:6px 0">${safe(v)}</td></tr>`).join("")}</table>` : ""}</div></body></html>`,
  };
}

/** Hands one email to Resend. Resend drops a repeat with the same key, so a retry cannot send twice. */
async function post(key: string, to: string, subject: string, body: { text: string; html: string }): Promise<string | null> {
  const { email: settings, testServices } = config();
  if (!settings) return "Email is not connected";
  try {
    const res = await fetch(`${testServices ?? "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${settings.key}`, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ from: settings.from, to: [to], subject, ...body }),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? null : `Email service answered ${res.status}`;
  } catch (e) {
    return e instanceof Error ? e.name : "Unknown problem";
  }
}

/** For sign-in links, which are useless late and so never wait in the queue. */
export const sendLink = async (to: string, subject: string, lines: string[], label: string, link: string) =>
  (await post(randomUUID(), to, subject, render(lines, [], { label, link }))) === null;

/** Sends what is waiting. Safe to run at the same time as itself: each email is handed out once. */
export async function sendWaitingEmails(): Promise<void> {
  const { email: settings, siteUrl, linkSecret } = config();
  if (!settings || !siteUrl || !linkSecret) return; // They wait in the queue until email is connected.
  for (const { id, kind, booking: b, refund_pence: refund, driver } of await db.claimEmails(10)) {
    let problem: string | null;
    try {
      const email = writeEmail(kind, b, refund);
      const to = email && { customer: b.email, staff: settings.staff, driver: driver?.email }[email.to];
      const link = email && { customer: `${siteUrl}/booking/open/${makeToken(b.id, b.link_until, linkSecret)}`, staff: `${siteUrl}/staff/bookings/${b.id}`, driver: `${siteUrl}/driver` }[email.to];
      problem = email && to && link ? await post(id, to, email.subject, render(email.lines, journeyRows(b), email.button ? { label: email.button, link } : undefined)) : null;
    } catch (e) {
      problem = e instanceof Error ? e.name : "Unknown problem";
    }
    await db.finishEmail(id, problem);
  }
}
