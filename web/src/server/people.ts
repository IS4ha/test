import "server-only";
import { config } from "./config";
import { serverClient } from "./db";
import { sendLink } from "./emails";

type Kind = "invite" | "recovery";

/** Emails a one-time link that lets someone choose a password. Supabase makes it and lets it work once. */
async function sendPasswordLink(kind: Kind, email: string): Promise<{ user: string; sent: boolean } | null> {
  const { data, error } = await serverClient().auth.admin.generateLink({ type: kind, email });
  if (error) return null;
  const link = `${config().siteUrl}/staff/welcome?type=${kind}&key=${encodeURIComponent(data.properties.hashed_token)}`;
  const sent = await sendLink(email, kind === "invite" ? "Your SuperTaxi work account" : "Choose a new password",
    [kind === "invite" ? "An account has been made for you. Choose a password to start." : "Use this link to choose a new password. If you did not ask for it, ignore this email.", "The link works once and ends within an hour."],
    "Choose a password", link);
  return { user: data.user.id, sent };
}

/** Finds or creates the sign-in for an email address. */
export const invite = async (email: string) => (await sendPasswordLink("invite", email)) ?? sendPasswordLink("recovery", email);
export const recover = (email: string) => sendPasswordLink("recovery", email);
