import type { AnchorHTMLAttributes } from "react";

/** "/fleet/supercars" becomes "#fleet--supercars", because a private preview page has one address. */
export const toHash = (href: string) => (href === "/" ? "#home" : href.startsWith("/") ? `#${href.slice(1).replaceAll("/", "--")}` : href);

export default function Link({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <a href={toHash(href)} {...rest} />;
}
