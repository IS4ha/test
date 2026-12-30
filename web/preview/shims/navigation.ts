import { useSyncExternalStore } from "react";
import { toHash } from "./link";

const read = () => {
  const h = location.hash.slice(1);
  return !h || h === "home" || h === "main" ? "/" : `/${h.replaceAll("--", "/")}`;
};
const subscribe = (f: () => void) => {
  addEventListener("hashchange", f);
  return () => removeEventListener("hashchange", f);
};
export const usePathname = () => useSyncExternalStore(subscribe, read);
export const useRouter = () => ({ push: (href: string) => { location.hash = toHash(href); } });
export const notFound = (): never => { throw new Error("not found"); };
