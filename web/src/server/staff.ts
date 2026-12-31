import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { config } from "./config";
import { db, type Role } from "./db";

/** Supabase sign-in for staff. A new client for every request, as Supabase asks. */
export async function authClient() {
  const { supabase, siteUrl } = config();
  if (!supabase) notFound();
  const jar = await cookies();
  return createServerClient(supabase.url, supabase.publishableKey, {
    cookieOptions: { httpOnly: true, secure: siteUrl?.startsWith("https:") ?? true, sameSite: "lax", path: "/" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (all) => {
        // A page cannot set cookies, only an action can. src/proxy.ts refreshes them for pages.
        try { for (const { name, value, options } of all) jar.set(name, value, options); } catch {}
      },
    },
  });
}

/** Who is signed in, and whether they have given their second code. Nothing here comes from the page. */
export const signedIn = cache(async () => {
  await connection(); // Never built in advance.
  if (!config().staffReady) notFound();
  const { data } = await (await authClient()).auth.getClaims();
  return data ? { id: data.claims.sub, twoStep: data.claims.aal === "aal2" } : null;
});

export const homeOf = (role: Role) => (role === "driver" ? "/driver" : role === "partner" ? "/partner" : "/staff");

/**
 * The gate for every work page and action: signed in, second code given, and
 * a role in the database. The database checks the role again on each call.
 */
export const requireWorker = cache(async () => {
  const user = await signedIn();
  if (!user) redirect("/staff/sign-in");
  if (!user.twoStep) redirect("/staff/verify");
  const role = await db.staffRole(user.id);
  if (!role) redirect("/staff/sign-in?problem=role");
  return { id: user.id, role };
});

async function only(allowed: readonly Role[]) {
  const user = await requireWorker();
  if (!allowed.includes(user.role)) redirect(homeOf(user.role));
  return user;
}
export const requireStaff = () => only(["dispatcher", "admin"]);
export const requireAdmin = () => only(["admin"]);
export const requireDriver = () => only(["driver"]);
export const requirePartner = () => only(["partner"]);
