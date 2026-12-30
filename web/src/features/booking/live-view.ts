import type { CustomerBooking } from "@/server/db";
import { money, ukTime } from "./words";

type View = { title: string; text: string; note?: string; done: number; stopped: boolean; waiting?: boolean };

/** What a customer reads about a real booking. Never says booked unless the payment is recorded. */
export function liveView(b: CustomerBooking, backFromStripe: boolean): View {
  const returned = "A payment arrived that we could not use, so all of it is being sent back to your card.";
  const rest = b.total_pence && b.deposit_pence ? b.total_pence - b.deposit_pence : 0;
  switch (b.status) {
    case "requested":
      return { title: "We have your request", done: 1, stopped: false, text: "A person is checking the car, the driver and the price. Nothing is booked yet and you have paid nothing.",
        note: `We will write to ${b.email}. You can come back here from the link in that email.` };
    case "awaiting_payment":
      if (backFromStripe && !b.payment_returned) {
        return { title: "Checking your payment", done: 2, stopped: false, waiting: true, text: "We are waiting for the payment to reach us. This usually takes a few seconds and the page changes by itself.",
          note: "Please do not pay again. If this page has not changed after two minutes, contact us and give your reference." };
      }
      return { title: "Your car is ready to book", done: 2, stopped: false,
        text: b.can_pay ? `We can take this journey for ${money(b.total_pence!)}. The car is held for you until ${ukTime(b.offer_expires_at!)}, so pay before then to book it.` : "The time to start a payment has ended. If you have a payment page open, finish it now.",
        note: [b.payment_returned && returned, rest > 0 && `The rest, ${money(rest)}, is paid separately.`, b.can_pay && "You pay on a secure page run by Stripe, so we never see your card number."].filter(Boolean).join(" ") };
    case "declined":
      return { title: "We cannot take this journey", done: 1, stopped: true, text: "We are sorry. We could not find the right car for that time. You have paid nothing." };
    case "expired":
      return b.payment_returned
        ? { title: "Your payment came too late", done: 2, stopped: true, text: "The car was released before your payment arrived, and it has since gone. This journey is not booked. All of your payment is being sent back to your card." }
        : { title: "The car is no longer held", done: 2, stopped: true, text: "The payment did not arrive in time, so the car was released." };
    case "cancelled":
      return { title: b.cancel_message || b.refund_pence ? "This journey is cancelled" : "This request is cancelled", done: 1, stopped: true,
        text: ["No car will come.", b.refund_pence > 0 && `In total, ${money(b.refund_pence)} goes back to your card. Banks can take several days to show it.`].filter(Boolean).join(" ") };
    case "in_progress":
      return { title: "Your journey has started", done: 4, stopped: false, text: `${b.driver_name} is your chauffeur.` };
    case "completed":
      return { title: "Thank you for travelling with us", done: 4, stopped: false, text: "This journey is complete." };
    default:
      return { title: "You are booked", done: 4, stopped: false, text: `Your payment of ${money(b.deposit_pence!)} has arrived and the car is yours. ${b.driver_name ? `${b.driver_name} will be your chauffeur.` : "We will send your chauffeur's name before the journey."}`,
        note: [b.payment_returned && `You are booked once. ${returned.replace("A payment", "A second payment")}`, rest > 0 && `The rest, ${money(rest)}, is paid separately.`, "To change something, reply to your confirmation email."].filter(Boolean).join(" ") };
  }
}
