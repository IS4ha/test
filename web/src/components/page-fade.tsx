"use client";

import { usePathname } from "next/navigation";
import { type ReactNode, useState } from "react";

/** Moving to another page fades it in. The first page is shown at once, so it never waits for a script. */
export function PageFade({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [first] = useState(path);
  return <div key={path} className={path === first ? undefined : "page-in"}>{children}</div>;
}
