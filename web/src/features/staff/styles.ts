import type { BookingStatus } from "@/features/booking/status";

export const field = "w-full min-w-0 bg-transparent py-1 text-base font-medium text-obsidian outline-none";

export const statusNames: Record<BookingStatus, string> = {
  requested: "Needs an answer", awaiting_payment: "Waiting for payment", confirmed: "Booked and paid", assigned: "Chauffeur assigned",
  in_progress: "On the road", completed: "Completed", declined: "Declined", expired: "Ran out of time", cancelled: "Cancelled",
};
