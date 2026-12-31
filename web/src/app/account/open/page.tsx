import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PageIntro } from "@/components/sections";
import { SubmitButton } from "@/components/submit-button";
import { enterAccount } from "@/features/account/actions";

export const metadata: Metadata = { title: "Your bookings", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function OpenPage({ searchParams }: PageProps<"/account/open">) {
  const { key } = await searchParams;
  if (typeof key !== "string") redirect("/login");
  return (
    <>
      <PageIntro title="Your bookings"><p>Press the button to see them. This link works once, on this device.</p></PageIntro>
      <form action={enterAccount.bind(null, key)} className="wrap pb-32"><SubmitButton waiting="Opening" style="main">See my bookings</SubmitButton></form>
    </>
  );
}
