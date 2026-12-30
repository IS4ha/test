import { after } from "next/server";
import { runJobs } from "@/server/emails";
import { receiveStripeEvent } from "@/server/payments";

/** Called by Stripe. The signature is the proof of who is calling. */
export async function POST(request: Request) {
  try {
    const result = await receiveStripeEvent(await request.text(), request.headers.get("stripe-signature") ?? "");
    if (result === "refused") return new Response("Refused", { status: 400 });
    if (result === "done") after(runJobs);
    return Response.json({ received: true });
  } catch (e) {
    console.error("Payment message failed", e instanceof Error ? e.message : "");
    return new Response("Try again", { status: 500 });
  }
}
