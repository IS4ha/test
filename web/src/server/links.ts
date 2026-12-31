import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Private links let a customer see one booking without an account.
 * The link holds the booking's id and an end time, signed so neither can be
 * changed. It opens nothing else, and a reference number alone opens nothing.
 */
const sign = (body: string, secret: string) => createHmac("sha256", secret).update(`booking-link:${body}`).digest();

export function makeToken(id: string, until: Date, secret: string): string {
  const body = `${Buffer.from(id.replaceAll("-", ""), "hex").toString("base64url")}.${Math.floor(until.getTime() / 1000).toString(36)}`;
  return `${body}.${sign(body, secret).toString("base64url")}`;
}

/** The booking's id, or null if the link was changed or has ended. */
export function readToken(token: string, secret: string, now = new Date()): string | null {
  const [id, until, signature, ...more] = token.split(".");
  if (!id || !until || !signature || more.length) return null;
  const given = Buffer.from(signature, "base64url");
  const right = sign(`${id}.${until}`, secret);
  if (given.length !== right.length || !timingSafeEqual(given, right)) return null;
  if (parseInt(until, 36) * 1000 <= now.getTime()) return null;
  const hex = Buffer.from(id, "base64url").toString("hex");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

/** A signed note to ourselves, such as "this browser owns this email address". `purpose` stops one being used as another. */
export function seal(purpose: string, value: string, until: Date, secret: string): string {
  const body = `${Buffer.from(value).toString("base64url")}.${Math.floor(until.getTime() / 1000).toString(36)}`;
  return `${body}.${createHmac("sha256", secret).update(`${purpose}:${body}`).digest("base64url")}`;
}

export function unseal(purpose: string, sealed: string, secret: string, now = new Date()): string | null {
  const [value, until, signature, ...more] = sealed.split(".");
  if (!value || !until || !signature || more.length) return null;
  const given = Buffer.from(signature, "base64url");
  const right = createHmac("sha256", secret).update(`${purpose}:${value}.${until}`).digest();
  if (given.length !== right.length || !timingSafeEqual(given, right) || parseInt(until, 36) * 1000 <= now.getTime()) return null;
  return Buffer.from(value, "base64url").toString();
}

/** Keeps addresses out of the database while still counting how often one is used. */
export const fingerprint = (value: string, secret: string) =>
  createHmac("sha256", secret).update(`limit:${value}`).digest("base64url").slice(0, 32);
