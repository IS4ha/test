/** Every state a booking can be in. Mirrors docs/BOOKING_SYSTEM.md. */
export const bookingStatuses = [
  "requested", "awaiting_payment", "confirmed", "assigned", "in_progress", "completed", "declined", "expired", "cancelled",
] as const;
export type BookingStatus = (typeof bookingStatuses)[number];

const nextStates: Record<BookingStatus, readonly BookingStatus[]> = {
  requested: ["awaiting_payment", "declined", "cancelled"],
  awaiting_payment: ["confirmed", "expired", "cancelled"],
  confirmed: ["assigned", "cancelled"],
  assigned: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  completed: [], declined: [], cancelled: [],
  // Paid in time, but Stripe's message arrived after the clean-up. Only possible if the car is still free.
  expired: ["confirmed"],
};
export const canMove = (from: BookingStatus, to: BookingStatus) => nextStates[from].includes(to);

/** Only a paid booking may ever be described as booked. */
export const isBooked = (s: BookingStatus) => ["confirmed", "assigned", "in_progress", "completed"].includes(s);

export type StatusView = {
  tab: string; title: string; text: string;
  /** How many of the four milestones are done. */
  done: number; action?: string; note?: string;
};
export const milestones = ["Request sent", "Checked by a person", "Paid", "Booked"] as const;

/** What the customer reads at each point they will commonly meet. */
export const customerViews: { status: BookingStatus; view: StatusView }[] = [
  { status: "requested", view: { tab: "Request sent", title: "We have your request", done: 1,
    text: "A person is checking the car, the driver and the price. Nothing is booked yet and you have paid nothing.",
    note: "We reply by email within [reply time]." } },
  { status: "awaiting_payment", view: { tab: "Ready to pay", title: "Your car is ready to book", done: 2,
    text: "We can take this journey. The car is held for you until [time], so pay the deposit before then to book it.",
    action: "Pay deposit of [amount]", note: "The rest, [amount], is due before the journey. You pay on a secure page run by Stripe, so we never see your card number." } },
  { status: "confirmed", view: { tab: "Booked", title: "You are booked", done: 4,
    text: "Your deposit has arrived and the car is yours. We will send your chauffeur's name before the journey.",
    action: "Add to calendar", note: "Need to change something? Reply to your confirmation email." } },
  { status: "declined", view: { tab: "Not possible", title: "We cannot take this journey", done: 1,
    text: "We are sorry. We could not find the right car for that time. You have paid nothing.",
    action: "Try another date" } },
  { status: "expired", view: { tab: "Ran out of time", title: "The car is no longer held", done: 2,
    text: "The deposit did not arrive in time, so the car was released. You have paid nothing.",
    action: "Ask for it again" } },
];
