"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Asks the server again for two minutes, while Stripe tells us about a payment. */
export function CheckAgain() {
  const router = useRouter();
  useEffect(() => {
    let tries = 0;
    const timer = setInterval(() => {
      if (++tries > 40) clearInterval(timer);
      else router.refresh();
    }, 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
