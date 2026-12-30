import { timingSafeEqual } from "node:crypto";
import { config } from "@/server/config";
import { runJobs } from "@/server/emails";

/** Called on a timer by the hosting service, which sends CRON_SECRET. */
export async function GET(request: Request) {
  const { cronSecret, staffReady } = config();
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const right = Buffer.from(`Bearer ${cronSecret}`);
  if (!cronSecret || given.length !== right.length || !timingSafeEqual(given, right)) return new Response("Refused", { status: 401 });
  if (staffReady) await runJobs();
  return Response.json({ ok: true });
}
