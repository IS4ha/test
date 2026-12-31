import "server-only";
import { db } from "./db";
import { sendWaitingEmails } from "./emails";
import { makeRefunds } from "./payments";

/** The regular tidy-up. Also runs after each action, so customers do not wait for the clock. One failure does not stop the rest. */
export async function runJobs(): Promise<void> {
  for (const job of [db.expireOffers, makeRefunds, sendWaitingEmails]) {
    try {
      await job();
    } catch (e) {
      console.error("Background work failed", e instanceof Error ? e.message : "");
    }
  }
}
