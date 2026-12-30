import "server-only";
import Stripe from "stripe";
import { config } from "./config";
import { db } from "./db";

const PAGE_MINUTES = 31; // Stripe's shortest is 30

function client() {
  const { stripe, testServices } = config();
  if (!stripe) return null;
  const test = testServices ? new URL(testServices) : null;
  return {
    ...stripe,
    api: new Stripe(stripe.secretKey, test ? { host: test.hostname, port: test.port, protocol: "http" } : {}),
  };
}

/** The address of Stripe's payment page, or null if this booking cannot be paid now. */
export async function paymentPage(bookingId: string): Promise<string | null> {
  const stripe = client();
  const { siteUrl } = config();
  if (!stripe || !siteUrl) return null;
  const due = await db.startPayment(bookingId, PAGE_MINUTES);
  if (!due.ok) return null;
  const back = `${siteUrl}/booking/${due.reference}`;
  const session = await stripe.api.checkout.sessions.create({
    mode: "payment",
    // Cards, Apple Pay and Google Pay: all answer at once, so the car is never held for days.
    allowed_payment_method_types: ["card"],
    line_items: [{ quantity: 1, price_data: { currency: due.currency, unit_amount: due.amount_pence, product_data: { name: `${due.full ? "Payment" : "Deposit"} for journey ${due.reference}` } } }],
    customer_email: due.email,
    metadata: { booking_id: bookingId },
    expires_at: Math.floor(Date.now() / 1000) + PAGE_MINUTES * 60,
    success_url: `${back}?paid=1`,
    cancel_url: back,
  });
  return session.url;
}

/** Anything Stripe has not finished counts as pending. A later message settles it. */
const outcome = (refund: Stripe.Refund) =>
  refund.status === "succeeded" ? "succeeded" : refund.status === "failed" || refund.status === "canceled" ? "failed" : "pending";

/**
 * Asks Stripe for every refund that is owed and not yet asked for. Runs after
 * a cancellation, after a late payment and on the timer, so a failed try is
 * made again. The key stops two tries at once from paying back twice.
 */
export async function makeRefunds(): Promise<void> {
  const stripe = client();
  if (!stripe) return;
  let failed = false;
  for (const due of await db.refundsToMake()) {
    try {
      const refund = await stripe.api.refunds.create(
        { payment_intent: due.payment_intent, amount: due.refund_pence, metadata: { payment_id: due.payment_id } },
        { idempotencyKey: `refund-${due.payment_id}` },
      );
      await db.recordRefund(due.payment_id, refund.id, outcome(refund));
    } catch (e) {
      failed = true;
      console.error("Refund not made yet", e instanceof Error ? e.message : "");
    }
  }
  if (failed) throw new Error("A refund could not be made and will be tried again");
}

/**
 * Handles a message from Stripe. Nothing in it is believed until the signature
 * matches. Throwing makes Stripe send it again later, which is safe: the
 * database records each payment once and each refund carries one key.
 */
export async function receiveStripeEvent(body: string, signature: string): Promise<"done" | "ignored" | "refused"> {
  const stripe = client();
  if (!stripe) return "refused";
  let event: Stripe.Event;
  try {
    event = stripe.api.webhooks.constructEvent(body, signature, stripe.webhookSecret);
  } catch {
    return "refused";
  }
  if (event.livemode !== stripe.live) return "ignored";
  if (event.type === "refund.created" || event.type === "refund.updated" || event.type === "refund.failed") {
    const refund = event.data.object;
    const payment = refund.metadata?.payment_id;
    if (!payment) return "ignored"; // Made by hand in Stripe
    await db.recordRefund(payment, refund.id, outcome(refund));
    return "done";
  }
  if (event.type !== "checkout.session.completed" && event.type !== "checkout.session.async_payment_succeeded") return "ignored";
  const session = event.data.object;
  const booking = session.metadata?.booking_id;
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  if (!booking || session.payment_status !== "paid" || !intent || session.amount_total === null || !session.currency) return "ignored";

  const payment = await db.recordPayment({ booking, session: session.id, intent, amount: session.amount_total, currency: session.currency });
  if (payment.status === "refund_due") await makeRefunds();
  return "done";
}
